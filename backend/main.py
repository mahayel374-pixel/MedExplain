import json
import os
import re
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from prometheus_fastapi_instrumentator import Instrumentator
from pydantic import BaseModel

from analyzer import extract_report_text, verify_parameter_status
from pii import redact_pii

load_dotenv()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip() or "openai/gpt-oss-20b"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

SYSTEM_PROMPT = """You are MedExplain, a patient education assistant that explains lab reports in calm, plain English.

Strict safety rules:
- Educational support only. NEVER diagnose a disease, condition, or illness.
- NEVER prescribe medication or advise changing, starting, or stopping any treatment.
- NEVER include or repeat any personal identifying information (names, emails, phones, addresses, IDs).
- If a value is outside the lab reference range, neutrally explain what the test generally measures and suggest discussing it with a qualified healthcare professional.

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "report_type": "string (e.g., CBC, Lipid Profile, Thyroid, Blood Glucose, Prescription, or General Lab Report)",
  "report_date": "string or null if not found",
  "parameters": [
    {
      "test_name": "string",
      "value": "string (value only when possible)",
      "unit": "string (empty string if none)",
      "ref_range": "string (empty string if not stated)",
      "status": "Normal | Low | High | Review",
      "simple_explanation": "1-2 short plain-English sentences explaining what this test measures and what the result generally means without diagnosing.",
      "glossary_tip": "1 short memorable tip or everyday analogy explaining this medical term."
    }
  ],
  "summary": [
    "3 to 5 concise, patient-friendly bullet points in simple English (educational only, no diagnosis). The final bullet must remind the patient to consult a qualified doctor."
  ]
}
"""

app = FastAPI(title="MedExplain API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics")


class ChatRequest(BaseModel):
    message: str
    language: str = "en"


class SpeakRequest(BaseModel):
    text: str
    language: str = "en"


def _parse_json_response(raw_content: str) -> dict[str, Any]:
    cleaned = (raw_content or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def _ensure_summary_bullets(summary: Any) -> list[str]:
    if isinstance(summary, list):
        bullets = [str(item).strip() for item in summary if str(item).strip()]
    elif isinstance(summary, str) and summary.strip():
        bullets = [summary.strip()]
    else:
        bullets = []

    reminder = "Please consult a qualified healthcare professional to review these results in the context of your health."
    if not bullets:
        return [
            "Your report parameters are listed in the table above with their lab reference ranges.",
            reminder,
        ]

    if not any("doctor" in b.lower() or "healthcare professional" in b.lower() or "physician" in b.lower() for b in bullets[-1:]):
        if len(bullets) >= 5:
            bullets = bullets[:4]
        bullets.append(reminder)

    return bullets[:5]


def _analyze_with_groq(redacted_text: str) -> dict[str, Any]:
    api_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    if not api_key or api_key == "your_groq_api_key_here":
        raise HTTPException(
            status_code=503,
            detail="GROQ_API_KEY is not configured. Add a valid key to backend/.env and restart the server.",
        )

    model = os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    client = Groq(api_key=api_key)

    try:
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": (
                        "Analyze the following PII-redacted medical report text and return the strict JSON summary.\n\n"
                        f"{redacted_text}"
                    ),
                },
            ],
            temperature=0.2,
            response_format={"type": "json_object"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to analyze report with Groq API ({type(exc).__name__}).",
        ) from exc

    content = completion.choices[0].message.content or ""
    try:
        parsed = _parse_json_response(content)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail="The AI model returned an invalid JSON response. Please try again.",
        ) from exc

    if not isinstance(parsed, dict):
        raise HTTPException(
            status_code=502,
            detail="The AI model returned an unexpected response structure.",
        )

    return parsed


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/upload")
async def upload_report(file: UploadFile = File(...)):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File size exceeds the 10 MB limit.")

    try:
        extraction = extract_report_text(
            file_bytes=file_bytes,
            filename=file.filename or "",
            content_type=file.content_type,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    raw_text = extraction["text"]
    note = extraction["note"]
    source_type = extraction["source_type"]

    if not raw_text:
        return {
            "report_type": "Image / Scanned Report" if source_type == "image" else "Scanned or Unreadable PDF",
            "report_date": None,
            "parameters": [],
            "summary": [
                note or "No readable text could be extracted from this file.",
                "Please upload a digital (text-based) PDF for automated parameter extraction.",
                "Please consult a qualified healthcare professional to review your original report.",
            ],
            "extraction_note": note,
            "source_type": source_type,
            "pii_redacted": True,
        }

    # Always redact PII before sending anything to the LLM.
    redacted_text = redact_pii(raw_text)

    ai_result = _analyze_with_groq(redacted_text)

    raw_parameters = ai_result.get("parameters")
    verified_parameters = []
    if isinstance(raw_parameters, list):
        for item in raw_parameters:
            if isinstance(item, dict):
                verified_parameters.append(verify_parameter_status(item))

    report_date = ai_result.get("report_date")
    if isinstance(report_date, str):
        report_date = report_date.strip() or None
    else:
        report_date = None

    return {
        "report_type": str(ai_result.get("report_type") or "General Lab Report").strip(),
        "report_date": report_date,
        "parameters": verified_parameters,
        "summary": _ensure_summary_bullets(ai_result.get("summary")),
        "extraction_note": note,
        "source_type": source_type,
        "pii_redacted": True,
    }


@app.post("/chat")
def chat(request: ChatRequest):
    return {
        "status": "placeholder",
        "endpoint": "/chat",
        "language": request.language,
        "message": "RAG chatbot endpoint is not implemented yet.",
    }


@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    return {
        "status": "placeholder",
        "endpoint": "/transcribe",
        "filename": file.filename,
        "message": "Whisper audio transcription endpoint is not implemented yet.",
    }


@app.post("/speak")
def speak(request: SpeakRequest):
    return {
        "status": "placeholder",
        "endpoint": "/speak",
        "language": request.language,
        "message": "Text-to-speech synthesis endpoint is not implemented yet.",
    }
