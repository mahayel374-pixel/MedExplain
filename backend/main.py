import base64
from collections import deque
from datetime import datetime
import io
import json
import logging
import os
import re
import secrets
import threading
import time
import uuid
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from groq import Groq
from gtts import gTTS
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from pydantic import BaseModel, Field

from analyzer import (
    DEFAULT_GROQ_VISION_MODEL,
    _to_float,
    extract_report_text,
    verify_parameter_status,
)
import db
from pdf_export import build_summary_pdf
from pii import redact_pii
from prescription import decode_prescription_shorthand
from rag import (
    get_report_index_owner,
    index_report,
    remove_report_index,
    retrieve_context,
    retrieve_glossary_fallback,
)

load_dotenv()

logger = logging.getLogger("medexplain.api")


def _parse_allowed_origins(raw_value: str) -> list[str]:
    origins: list[str] = []
    for item in (raw_value or "").split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in origins:
            origins.append(cleaned)
    for local_origin in (
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ):
        if local_origin not in origins:
            origins.append(local_origin)
    return origins


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


AUTH_RATE_LIMIT_PER_MIN = _env_int("AUTH_RATE_LIMIT_PER_MIN", 200)
CHAT_RATE_LIMIT_PER_MIN = _env_int("CHAT_RATE_LIMIT_PER_MIN", 200)
TRANSCRIBE_RATE_LIMIT_PER_MIN = _env_int("TRANSCRIBE_RATE_LIMIT_PER_MIN", 120)

_rate_lock = threading.Lock()
_rate_buckets: dict[tuple[str, str], deque[float]] = {}


def _get_client_ip(http_request: Optional[Request]) -> str:
    if http_request is None:
        return "local"
    forwarded = http_request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    if http_request.client and http_request.client.host:
        return http_request.client.host
    return "unknown"


def _check_rate_limit(scope: str, http_request: Optional[Request], limit_per_min: int) -> None:
    if limit_per_min <= 0:
        return
    ip = _get_client_ip(http_request)
    key = (scope, ip)
    now = time.monotonic()
    window_start = now - 60.0

    with _rate_lock:
        bucket = _rate_buckets.get(key)
        if bucket is None:
            bucket = deque()
            _rate_buckets[key] = bucket
        while bucket and bucket[0] <= window_start:
            bucket.popleft()
        if len(bucket) >= limit_per_min:
            retry_after = max(1, int(60.0 - (now - bucket[0])))
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please wait a moment and try again.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)


def reset_rate_limits() -> None:
    """Clear in-memory rate-limit buckets (useful for unit tests)."""
    with _rate_lock:
        _rate_buckets.clear()


FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
ALLOWED_ORIGINS = _parse_allowed_origins(FRONTEND_URL)
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip() or "openai/gpt-oss-20b"
GROQ_VISION_MODEL = (
    os.getenv("GROQ_VISION_MODEL", DEFAULT_GROQ_VISION_MODEL).strip()
    or DEFAULT_GROQ_VISION_MODEL
)
GROQ_WHISPER_MODEL = (
    os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3-turbo").strip()
    or "whisper-large-v3-turbo"
)
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

SUPPORTED_AUDIO_EXTENSIONS = {".webm", ".wav", ".mp3", ".m4a", ".ogg", ".mp4"}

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
      "status": "Normal | Low | High | Needs Verification",
      "simple_explanation": "1-2 short plain-English sentences explaining what this test measures and what the result generally means without diagnosing.",
      "glossary_tip": "1 short memorable tip or everyday analogy explaining this medical term."
    }
  ],
  "summary": [
    "3 to 5 concise, patient-friendly bullet points in simple English (educational only, no diagnosis). The final bullet must remind the patient to consult a qualified doctor."
  ]
}
"""

CHAT_SYSTEM_PROMPT_EN = """You are MedExplain, a helpful, calm, patient-education AI assistant.

Reply naturally and conversationally — no forced headings or rigid templates:
- Answer the user's exact question directly in simple, clear language. Be forgiving of typos, grammar mistakes, and casual phrasing without mentioning their spelling.
- Ground your answer strictly in the provided retrieved report parameters and MedlinePlus/NIH/WHO glossary context. If the needed details are not in the context, say so clearly and helpfully.
- Keep everything educational only: NEVER diagnose any disease or condition, and NEVER prescribe medicines or recommend starting, stopping, or changing any treatment or dose.
- Include a brief reminder to consult a qualified doctor only when relevant to the user's question.
- Always reply in English."""

CHAT_SYSTEM_PROMPT_TE = """You are MedExplain, a helpful, calm, patient-education AI assistant.

Reply naturally and conversationally — no forced headings or rigid templates:
- Answer the user's exact question directly in simple, everyday Telugu script (తెలుగు). Be forgiving of typos, mixed English/Telugu words, and casual phrasing without mentioning their spelling. Short test acronyms like Hemoglobin, LDL, or TSH may stay in English where helpful.
- Ground your answer strictly in the provided retrieved report parameters and MedlinePlus/NIH/WHO glossary context. If the needed details are not in the context, say so clearly in Telugu.
- Keep everything educational only: NEVER diagnose any disease or condition, and NEVER prescribe medicines or recommend starting, stopping, or changing any treatment or dose.
- Include a brief reminder to consult a qualified doctor only when relevant to the user's question.
- Always reply in Telugu script (తెలుగు)."""

app = FastAPI(title="MedExplain API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Prometheus / Grafana Monitoring Metrics (all 7 faculty-requested parameters)
# ---------------------------------------------------------------------------

HTTP_REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total HTTP requests handled by MedExplain API",
    ["method", "path", "status"],
)
HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "http_request_duration_seconds",
    "HTTP request processing duration in seconds",
    ["method", "path"],
    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0, 30.0, 60.0),
)
MEDEXPLAIN_QUESTIONS_TOTAL = Counter(
    "medexplain_questions_total",
    "Total student/patient questions submitted to /chat",
)
MEDEXPLAIN_RAG_RETRIEVAL_SECONDS = Histogram(
    "medexplain_rag_retrieval_seconds",
    "Time spent retrieving RAG context chunks in seconds",
    buckets=(0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
)
MEDEXPLAIN_RAG_CHUNKS_RETRIEVED = Histogram(
    "medexplain_rag_chunks_retrieved",
    "Number of RAG context chunks retrieved per /chat query",
    buckets=(0, 1, 2, 3, 5, 10),
)
MEDEXPLAIN_LLM_TOKENS_TOTAL = Counter(
    "medexplain_llm_tokens_total",
    "Total LLM tokens consumed from Groq API responses",
    ["type"],
)


def _record_llm_usage(completion: Any) -> None:
    """Safely record prompt and completion token counts returned by Groq."""
    usage = getattr(completion, "usage", None)
    if usage is None and isinstance(completion, dict):
        usage = completion.get("usage")
    if usage is None:
        return
    for field, label in (("prompt_tokens", "prompt"), ("completion_tokens", "completion")):
        val = getattr(usage, field, None)
        if val is None and isinstance(usage, dict):
            val = usage.get(field)
        if isinstance(val, (int, float)) and not isinstance(val, bool) and val >= 0:
            MEDEXPLAIN_LLM_TOKENS_TOTAL.labels(type=label).inc(val)


@app.middleware("http")
async def prometheus_metrics_middleware(request: Request, call_next):
    if request.url.path == "/metrics":
        return await call_next(request)

    start = time.perf_counter()
    status_code = 500
    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    finally:
        elapsed = time.perf_counter() - start
        route = request.scope.get("route")
        path_template = getattr(route, "path", None) or request.url.path
        HTTP_REQUESTS_TOTAL.labels(
            method=request.method,
            path=path_template,
            status=str(status_code),
        ).inc()
        HTTP_REQUEST_DURATION_SECONDS.labels(
            method=request.method,
            path=path_template,
        ).observe(elapsed)


def _verify_metrics_auth(authorization: Optional[str]) -> None:
    expected_user = os.getenv("METRICS_USER", "")
    expected_pass = os.getenv("METRICS_PASSWORD", "")
    if not expected_user and not expected_pass:
        return

    unauthorized = HTTPException(
        status_code=401,
        detail="Invalid or missing metrics credentials.",
        headers={"WWW-Authenticate": 'Basic realm="metrics"'},
    )

    if not authorization or not authorization.lower().startswith("basic "):
        raise unauthorized

    try:
        encoded = authorization.split(" ", 1)[1].strip()
        decoded = base64.b64decode(encoded).decode("utf-8")
        username, password = decoded.split(":", 1)
    except Exception as exc:
        raise unauthorized from exc

    user_ok = secrets.compare_digest(username.encode("utf-8"), expected_user.encode("utf-8"))
    pass_ok = secrets.compare_digest(password.encode("utf-8"), expected_pass.encode("utf-8"))
    if not (user_ok and pass_ok):
        raise unauthorized


@app.get("/metrics", include_in_schema=False)
def metrics(authorization: Optional[str] = Header(default=None)):
    """Expose Prometheus metrics (CPU, RAM, HTTP, RAG, LLM tokens) for Grafana."""
    _verify_metrics_auth(authorization)
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


SUPPORTED_LANGUAGES: dict[str, str] = {
    "en": "English",
    "te": "Telugu script (తెలుగు)",
}


def _normalize_lang(raw: Optional[str]) -> str:
    code = (raw or "en").strip().lower()
    return code if code in SUPPORTED_LANGUAGES else "en"


def _chat_system_prompt(language_code: str) -> str:
    return CHAT_SYSTEM_PROMPT_TE if _normalize_lang(language_code) == "te" else CHAT_SYSTEM_PROMPT_EN


class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str
    preferred_language: str = "en"


class UpdateAccountRequest(BaseModel):
    name: Optional[str] = None
    preferred_language: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[str] = None
    settings: Optional[dict[str, Any]] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class CreateProfileRequest(BaseModel):
    name: str
    relation: str = "Family"


class ChatRequest(BaseModel):
    report_id: Optional[str] = None
    question: str
    language: str = "en"
    history: list[dict[str, str]] = Field(default_factory=list)
    report_context: Optional[str] = None


class VerifyParametersRequest(BaseModel):
    parameters: list[dict[str, Any]]
    report_type: Optional[str] = None
    report_date: Optional[str] = None


class TranslateRequest(BaseModel):
    target_language: str = "te"
    report_type: Optional[str] = None
    summary: list[str] = Field(default_factory=list)
    parameters: list[dict[str, Any]] = Field(default_factory=list)
    doctor_questions: list[str] = Field(default_factory=list)
    trend_note: Optional[str] = None
    extraction_note: Optional[str] = None


class TranslateMessagesRequest(BaseModel):
    messages: list[str]
    target_language: str = "te"


class SpeakRequest(BaseModel):
    text: str
    language: str = "en"


class ExportPdfRequest(BaseModel):
    report: Optional[dict[str, Any]] = None
    doctor_questions: Optional[list[str]] = None
    trend_note: Optional[str] = None
    # Allow sending flat report JSON fields directly as a convenience
    report_type: Optional[str] = None
    report_date: Optional[str] = None
    parameters: Optional[list[dict[str, Any]]] = None
    prescription_codes: Optional[list[dict[str, Any]]] = None
    summary: Optional[list[str]] = None


def _extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


def _get_optional_user(authorization: Optional[str]) -> Optional[dict[str, Any]]:
    token = _extract_bearer_token(authorization)
    if not token:
        return None
    payload = db.decode_access_token(token)
    if not payload:
        return None
    return db.get_user_by_id(str(payload["sub"]))


def _require_user(authorization: Optional[str]) -> dict[str, Any]:
    user = _get_optional_user(authorization)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please log in to continue.",
        )
    return user


def _get_groq_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    if not api_key or api_key == "your_groq_api_key_here":
        raise HTTPException(
            status_code=503,
            detail="GROQ_API_KEY is not configured. Add a valid key to backend/.env and restart the server.",
        )
    return Groq(api_key=api_key)


def _get_langfuse_client() -> Any:
    """Return a Langfuse client if configured with real keys, else None."""
    public_key = os.getenv("LANGFUSE_PUBLIC_KEY", "").strip()
    secret_key = os.getenv("LANGFUSE_SECRET_KEY", "").strip()
    host = os.getenv("LANGFUSE_HOST", "https://cloud.langfuse.com").strip()
    if (
        not public_key
        or not secret_key
        or "your_langfuse" in public_key.lower()
        or "your_langfuse" in secret_key.lower()
    ):
        return None
    try:
        from langfuse import Langfuse

        return Langfuse(public_key=public_key, secret_key=secret_key, host=host)
    except Exception as exc:
        logger.warning("Failed to initialize Langfuse client: %s", type(exc).__name__)
        return None


def _log_langfuse_generation(
    *,
    name: str,
    model: str,
    input_payload: dict[str, Any],
    output_payload: Any,
    metadata: Optional[dict[str, Any]] = None,
) -> None:
    """Best-effort Langfuse tracing with already PII-redacted payloads."""
    client = _get_langfuse_client()
    if client is None:
        return
    try:
        with client.start_as_current_observation(
            name=name,
            as_type="generation",
            model=model,
            input=input_payload,
            metadata=metadata or {},
        ) as observation:
            observation.update(output=output_payload)
        client.flush()
    except Exception as exc:
        logger.warning("Langfuse trace skipped (%s): %s", name, type(exc).__name__)


def _log_langfuse_chat(
    *,
    model: str,
    question: str,
    answer: str,
    language: str,
    sources: list[str],
    report_id: Optional[str],
) -> None:
    """Best-effort Langfuse tracing for chat; always expects PII-redacted text."""
    _log_langfuse_generation(
        name="medexplain-chat",
        model=model,
        input_payload={
            "question": redact_pii(question),
            "language": language,
            "report_id": report_id,
        },
        output_payload=redact_pii(answer),
        metadata={"sources": sources},
    )


def _parse_date_sort_key(raw_date: Any, fallback_iso: Any) -> str:
    """Normalize common lab report date strings into sortable YYYY-MM-DD keys."""
    for candidate in (raw_date, fallback_iso):
        text = str(candidate or "").strip()
        if not text:
            continue
        # Handle ISO strings (including timestamps)
        if re.match(r"^\d{4}-\d{2}-\d{2}", text):
            return text[:10]
        for fmt in (
            "%d/%m/%Y",
            "%d-%m-%Y",
            "%d.%m.%Y",
            "%d %b %Y",
            "%d %B %Y",
            "%b %d, %Y",
            "%B %d, %Y",
            "%b %Y",
            "%B %Y",
            "%m/%Y",
            "%Y/%m/%d",
        ):
            try:
                return datetime.strptime(text, fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
        return text
    return ""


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

    if not any(
        term in bullets[-1].lower()
        for term in ("doctor", "healthcare professional", "physician")
    ):
        if len(bullets) >= 5:
            bullets = bullets[:4]
        bullets.append(reminder)

    return bullets[:5]


def _analyze_with_groq(redacted_text: str) -> dict[str, Any]:
    model = os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    client = _get_groq_client()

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

    _record_llm_usage(completion)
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


# ---------------------------------------------------------------------------
# Auth & Family Sub-Profiles
# ---------------------------------------------------------------------------


@app.post("/auth/register")
def register(request: RegisterRequest, http_request: Request):
    _check_rate_limit(
        "auth",
        http_request,
        _env_int("AUTH_RATE_LIMIT_PER_MIN", AUTH_RATE_LIMIT_PER_MIN),
    )
    email = (request.email or "").strip().lower()
    password = request.password or ""
    name = (request.name or "").strip()

    if not name:
        raise HTTPException(status_code=400, detail="Please enter your name.")
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(password) < 6:
        raise HTTPException(
            status_code=400, detail="Password must be at least 6 characters long."
        )

    try:
        user, default_profile = db.create_user(
            email=email,
            password=password,
            name=name,
            preferred_language=_normalize_lang(request.preferred_language),
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    token = db.create_access_token(user_id=user["id"], email=user["email"])
    return {"token": token, "user": user, "profiles": [default_profile]}


@app.get("/auth/me")
def get_me(authorization: Optional[str] = Header(default=None)):
    user = _require_user(authorization)
    return {"user": user, "profiles": db.list_profiles(user["id"])}


@app.patch("/auth/me")
def update_me(
    request: UpdateAccountRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    updates: dict[str, Any] = {}
    if request.name is not None:
        clean_name = request.name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="Full name cannot be empty.")
        updates["name"] = clean_name
    if request.preferred_language is not None:
        updates["preferred_language"] = _normalize_lang(request.preferred_language)
    if request.city is not None:
        updates["city"] = request.city.strip()
    if request.country is not None:
        updates["country"] = request.country.strip()
    if request.gender is not None:
        updates["gender"] = request.gender.strip()
    if request.dob is not None:
        updates["dob"] = request.dob.strip()
    if isinstance(request.settings, dict):
        # Never accept arbitrary phone fields into user settings
        sanitized_settings = {
            k: v
            for k, v in request.settings.items()
            if "phone" not in str(k).lower() and "mobile" not in str(k).lower()
        }
        updates["settings"] = sanitized_settings

    updated = db.update_user(user["id"], updates)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"user": updated}


@app.post("/auth/login")
def login(request: LoginRequest, http_request: Request):
    _check_rate_limit(
        "auth",
        http_request,
        _env_int("AUTH_RATE_LIMIT_PER_MIN", AUTH_RATE_LIMIT_PER_MIN),
    )
    email = (request.email or "").strip().lower()
    password = request.password or ""

    user = db.authenticate_user(email=email, password=password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = db.create_access_token(user_id=user["id"], email=user["email"])
    profiles = db.list_profiles(user["id"])
    return {"token": token, "user": user, "profiles": profiles}


@app.get("/profiles")
def get_profiles(authorization: Optional[str] = Header(default=None)):
    user = _require_user(authorization)
    return {"profiles": db.list_profiles(user["id"])}


@app.post("/profiles", status_code=201)
def add_profile(
    request: CreateProfileRequest,
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    name = (request.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Profile name is required.")
    profile = db.create_profile(user_id=user["id"], name=name, relation=request.relation)
    return {"profile": profile}


@app.delete("/profiles/{profile_id}")
def remove_profile(
    profile_id: str,
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    if not db.get_profile_for_user(user["id"], profile_id):
        raise HTTPException(status_code=404, detail="Profile not found.")
    try:
        deleted_report_ids = db.delete_profile(user["id"], profile_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    for rid in deleted_report_ids:
        remove_report_index(rid)
    return {
        "deleted": True,
        "profile_id": profile_id,
        "deleted_reports": len(deleted_report_ids),
    }


# ---------------------------------------------------------------------------
# Upload, History & Historical Comparison
# ---------------------------------------------------------------------------


@app.post("/upload")
async def upload_report(
    file: UploadFile = File(...),
    profile_id: Optional[str] = Form(default=None),
    authorization: Optional[str] = Header(default=None),
):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File size exceeds the 10 MB limit.")

    current_user = _get_optional_user(authorization)
    resolved_profile_id: Optional[str] = None
    if current_user:
        if profile_id:
            profile = db.get_profile_for_user(current_user["id"], profile_id)
            if not profile:
                raise HTTPException(status_code=404, detail="Selected profile not found.")
            resolved_profile_id = profile["id"]
        else:
            profiles = db.list_profiles(current_user["id"])
            if profiles:
                resolved_profile_id = profiles[0]["id"]

    groq_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    vision_model = (
        os.getenv("GROQ_VISION_MODEL", GROQ_VISION_MODEL).strip()
        or DEFAULT_GROQ_VISION_MODEL
    )

    try:
        extraction = extract_report_text(
            file_bytes=file_bytes,
            filename=file.filename or "",
            content_type=file.content_type,
            groq_api_key=groq_key,
            vision_model=vision_model,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    raw_text = extraction["text"]
    note = extraction["note"]
    source_type = extraction["source_type"]
    ocr_used = bool(extraction.get("ocr_used"))

    if not raw_text:
        return {
            "report_id": None,
            "profile_id": resolved_profile_id,
            "report_type": "Image / Scanned Report" if source_type == "image" else "Scanned or Unreadable PDF",
            "report_date": None,
            "parameters": [],
            "prescription_codes": [],
            "summary": [
                note or "No readable text could be extracted from this file.",
                "You can still ask general medical questions in the chatbot below (in English or Telugu) or add parameters manually.",
                "Please consult a qualified healthcare professional to review your original report.",
            ],
            "extraction_note": note,
            "source_type": source_type,
            "ocr_used": ocr_used,
            "pii_redacted": True,
            "rag_indexed": False,
            "saved": False,
        }

    # Always redact PII before indexing, decoding, saving, or sending anything to the LLM.
    redacted_text = redact_pii(raw_text)
    report_id = str(uuid.uuid4())
    prescription_codes = decode_prescription_shorthand(redacted_text)

    rag_indexed = False
    try:
        owner_id = current_user["id"] if current_user else None
        rag_indexed = index_report(report_id, redacted_text, owner_id=owner_id) > 0
    except Exception as exc:
        logger.warning("FAISS indexing skipped for report %s: %s", report_id, type(exc).__name__)
        rag_indexed = False

    ai_result = _analyze_with_groq(redacted_text)
    _log_langfuse_generation(
        name="medexplain-upload-analysis",
        model=os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b",
        input_payload={"report_id": report_id, "source_type": source_type, "redacted_chars": len(redacted_text)},
        output_payload={"report_type": ai_result.get("report_type"), "param_count": len(ai_result.get("parameters") or [])},
        metadata={"pii_redacted": True},
    )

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

    response_payload = {
        "report_id": report_id,
        "profile_id": resolved_profile_id,
        "report_type": str(ai_result.get("report_type") or "General Lab Report").strip(),
        "report_date": report_date,
        "parameters": verified_parameters,
        "prescription_codes": prescription_codes,
        "summary": _ensure_summary_bullets(ai_result.get("summary")),
        "extraction_note": note,
        "source_type": source_type,
        "ocr_used": ocr_used,
        "pii_redacted": True,
        "rag_indexed": rag_indexed,
        "saved": False,
    }

    if current_user and resolved_profile_id:
        db.save_report(
            user_id=current_user["id"],
            profile_id=resolved_profile_id,
            report_data=response_payload,
        )
        response_payload["saved"] = True

    return response_payload


@app.get("/reports/compare")
def compare_reports(
    profile_id: str = Query(...),
    test_name: str = Query(...),
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    profile = db.get_profile_for_user(user["id"], profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Selected profile not found.")

    target_name = re.sub(r"\s+", " ", test_name.strip().lower())
    if not target_name:
        raise HTTPException(status_code=400, detail="test_name is required.")

    reports = db.list_reports(user_id=user["id"], profile_id=profile_id)
    points: list[dict[str, Any]] = []
    distinct_units: set[str] = set()
    distinct_ranges: set[str] = set()

    for report in reports:
        date_label = report.get("report_date") or str(report.get("created_at", ""))[:10]
        sort_key = _parse_date_sort_key(report.get("report_date"), report.get("created_at"))
        for param in report.get("parameters") or []:
            pname = re.sub(r"\s+", " ", str(param.get("test_name", "")).strip().lower())
            if pname != target_name:
                continue
            raw_val = str(param.get("value") or "").strip()
            numeric_val = _to_float(raw_val)
            unit = str(param.get("unit") or "").strip()
            ref_range = str(param.get("ref_range") or "").strip()
            status = str(param.get("status") or "Needs Verification").strip()
            if status == "Review":
                status = "Needs Verification"
            if unit:
                distinct_units.add(unit.lower())
            if ref_range:
                distinct_ranges.add(re.sub(r"\s+", "", ref_range.lower()))
            points.append(
                {
                    "date": date_label,
                    "value": numeric_val,
                    "raw_value": raw_val,
                    "unit": unit,
                    "ref_range": ref_range,
                    "status": status,
                    "report_id": report.get("report_id"),
                    "_sort": sort_key,
                }
            )

    points.sort(key=lambda item: item["_sort"])
    for item in points:
        item.pop("_sort", None)

    units_differ = len(distinct_units) > 1
    ranges_differ = len(distinct_ranges) > 1
    notes: list[str] = []
    if units_differ:
        notes.append("Units differ across reports — compare values carefully.")
    if ranges_differ:
        notes.append("Lab reference ranges changed across reports.")

    return {
        "test_name": test_name.strip(),
        "profile_id": profile_id,
        "points": points,
        "units_differ": units_differ,
        "ranges_differ": ranges_differ,
        "comparison_note": " ".join(notes) if notes else None,
    }


@app.get("/reports")
def get_reports(
    profile_id: Optional[str] = Query(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    if profile_id and not db.get_profile_for_user(user["id"], profile_id):
        raise HTTPException(status_code=404, detail="Selected profile not found.")
    return {"reports": db.list_reports(user_id=user["id"], profile_id=profile_id)}


@app.post("/verify-parameters")
def verify_parameters_guest(request: VerifyParametersRequest):
    """Deterministically re-verify manually edited parameters (works for guest session views too)."""
    verified = [
        verify_parameter_status(item)
        for item in (request.parameters or [])
        if isinstance(item, dict)
    ]
    return {
        "parameters": verified,
        "report_type": request.report_type,
        "report_date": request.report_date,
        "manually_verified": True,
    }


@app.patch("/reports/{report_id}")
def update_saved_report(
    report_id: str,
    request: VerifyParametersRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Update and deterministically re-verify parameters on a saved report owned by caller."""
    user = _require_user(authorization)
    verified = [
        verify_parameter_status(item)
        for item in (request.parameters or [])
        if isinstance(item, dict)
    ]
    updates: dict[str, Any] = {
        "parameters": verified,
        "manually_verified": True,
    }
    if request.report_type is not None:
        updates["report_type"] = request.report_type.strip() or "General Lab Report"
    if request.report_date is not None:
        updates["report_date"] = request.report_date.strip() or None

    updated = db.update_report(user_id=user["id"], report_id=report_id, updates=updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Report not found.")

    # Refresh in-memory RAG context with redacted verified parameters
    param_lines = "\n".join(
        f"{p['test_name']}: {p['value']} {p['unit']} (Ref: {p['ref_range']}) [{p['status']}]"
        for p in verified
    )
    if param_lines:
        try:
            index_report(report_id, redact_pii(param_lines), owner_id=user["id"])
        except Exception as exc:
            logger.warning("FAISS re-index skipped for report %s: %s", report_id, type(exc).__name__)

    return updated


@app.delete("/reports/{report_id}")
def remove_report(
    report_id: str,
    authorization: Optional[str] = Header(default=None),
):
    user = _require_user(authorization)
    deleted = db.delete_report(user_id=user["id"], report_id=report_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Report not found.")
    remove_report_index(report_id)
    return {"deleted": True, "report_id": report_id}


# ---------------------------------------------------------------------------
# PDF Summary Export
# ---------------------------------------------------------------------------


@app.post("/export-pdf")
def export_pdf(request: ExportPdfRequest):
    report_data = request.report
    if report_data is None:
        report_data = {
            "report_type": request.report_type or "General Lab Report",
            "report_date": request.report_date,
            "parameters": request.parameters or [],
            "prescription_codes": request.prescription_codes or [],
            "summary": request.summary or [],
        }

    pdf_buffer = build_summary_pdf(
        report=report_data,
        doctor_questions=request.doctor_questions,
        trend_note=request.trend_note,
    )
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="MedExplain_Summary.pdf"'
        },
    )


# ---------------------------------------------------------------------------
# RAG Chatbot, Whisper Voice Q&A, TTS
# ---------------------------------------------------------------------------


TRANSLATE_SYSTEM_PROMPT = """You are MedExplain's medical education translator.
Translate ALL provided patient-education JSON fields into natural, simple, respectful Telugu script (తెలుగు).

Rules:
- Educational support only. NEVER diagnose a disease, prescribe medicines, or recommend changing treatment.
- Translate EVERY item in 'report_type', 'summary', 'doctor_questions', 'trend_note', 'extraction_note', and every parameter's 'simple_explanation' and 'glossary_tip'. Do NOT leave any bullet or question in English.
- Keep common medical test acronyms understandable in Telugu, e.g. "హీమోగ్లోబిన్ (Hemoglobin)", "ఎల్‌డిఎల్ కొలెస్ట్రాల్ (LDL)".
- Keep numeric values, units, and reference ranges accurate and unchanged.
- Do NOT include any personal identifying information.
- Return ONLY valid JSON with these exact keys:
{
  "report_type": "string in Telugu",
  "summary": ["array of translated Telugu bullet points, same count and order"],
  "parameters": [
    {
      "test_name": "string (original test_name unchanged for matching)",
      "display_name": "Telugu name with English acronym in parentheses",
      "simple_explanation": "plain Telugu explanation",
      "glossary_tip": "short Telugu tip/analogy"
    }
  ],
  "doctor_questions": ["array of translated Telugu questions, same count and order"],
  "trend_note": "translated Telugu string or null",
  "extraction_note": "translated Telugu string or null"
}"""


@app.post("/translate")
def translate_report(request: TranslateRequest):
    target_lang = _normalize_lang(request.target_language)
    if target_lang == "en":
        return {
            "target_language": "en",
            "report_type": request.report_type,
            "summary": request.summary,
            "parameters": [
                {
                    "test_name": str(p.get("test_name") or ""),
                    "display_name": str(p.get("test_name") or ""),
                    "simple_explanation": str(p.get("simple_explanation") or ""),
                    "glossary_tip": str(p.get("glossary_tip") or ""),
                }
                for p in (request.parameters or [])
                if isinstance(p, dict)
            ],
            "doctor_questions": request.doctor_questions,
            "trend_note": request.trend_note,
            "extraction_note": request.extraction_note,
        }

    lang_desc = SUPPORTED_LANGUAGES[target_lang]
    system_prompt = TRANSLATE_SYSTEM_PROMPT if target_lang == "te" else (
        TRANSLATE_SYSTEM_PROMPT.replace("Telugu script (తెలుగు)", lang_desc).replace("Telugu", lang_desc)
    )

    payload_to_translate = {
        "report_type": redact_pii(str(request.report_type or "General Lab Report")),
        "summary": [redact_pii(str(b)) for b in (request.summary or []) if str(b).strip()],
        "parameters": [
            {
                "test_name": str(p.get("test_name") or ""),
                "simple_explanation": redact_pii(str(p.get("simple_explanation") or "")),
                "glossary_tip": redact_pii(str(p.get("glossary_tip") or "")),
            }
            for p in (request.parameters or [])
            if isinstance(p, dict)
        ],
        "doctor_questions": [
            redact_pii(str(q)) for q in (request.doctor_questions or []) if str(q).strip()
        ],
        "trend_note": redact_pii(request.trend_note) if request.trend_note else None,
        "extraction_note": (
            redact_pii(request.extraction_note) if request.extraction_note else None
        ),
    }

    model = os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    client = _get_groq_client()

    try:
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {
                    "role": "user",
                    "content": json.dumps(payload_to_translate, ensure_ascii=False),
                },
            ],
            temperature=0.2,
            response_format={"type": "json_object"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to translate report into {lang_desc} ({type(exc).__name__}).",
        ) from exc

    _record_llm_usage(completion)
    raw_content = completion.choices[0].message.content or ""
    try:
        parsed = _parse_json_response(raw_content)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail="Translation model returned invalid JSON. Please try again.",
        ) from exc

    _log_langfuse_generation(
        name=f"medexplain-translate-{target_lang}",
        model=model,
        input_payload={
            "summary_count": len(payload_to_translate["summary"]),
            "param_count": len(payload_to_translate["parameters"]),
        },
        output_payload={"target_language": target_lang},
        metadata={"pii_redacted": True},
    )

    return {
        "target_language": target_lang,
        "report_type": redact_pii(str(parsed.get("report_type") or request.report_type or "")),
        "summary": [
            redact_pii(str(b).strip())
            for b in (parsed.get("summary") or [])
            if str(b).strip()
        ],
        "parameters": [
            {
                "test_name": str(p.get("test_name") or ""),
                "display_name": redact_pii(str(p.get("display_name") or p.get("test_name") or "")),
                "simple_explanation": redact_pii(str(p.get("simple_explanation") or "")),
                "glossary_tip": redact_pii(str(p.get("glossary_tip") or "")),
            }
            for p in (parsed.get("parameters") or [])
            if isinstance(p, dict)
        ],
        "doctor_questions": [
            redact_pii(str(q).strip())
            for q in (parsed.get("doctor_questions") or [])
            if str(q).strip()
        ],
        "trend_note": (
            redact_pii(str(parsed.get("trend_note")).strip())
            if parsed.get("trend_note")
            else None
        ),
        "extraction_note": (
            redact_pii(str(parsed.get("extraction_note")).strip())
            if parsed.get("extraction_note")
            else None
        ),
    }


@app.post("/translate-messages")
def translate_messages(request: TranslateMessagesRequest):
    """Translate an array of chat replies into the selected supported language with PII redaction."""
    target = _normalize_lang(request.target_language)
    clean_msgs = [redact_pii(str(m)) for m in (request.messages or [])]
    if not clean_msgs:
        return {"target_language": target, "messages": []}

    lang_instruction = (
        f"natural, simple {SUPPORTED_LANGUAGES[target]} using everyday words (keeping short medical acronyms like Hemoglobin, LDL, TSH recognizable)"
        if target != "en"
        else "clear, simple, calm patient-friendly English"
    )

    model = os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    client = _get_groq_client()

    try:
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        f"Translate each item in the JSON array 'messages' into {lang_instruction}. "
                        "Educational support only — never diagnose or change doses. "
                        "Preserve numbers, units, and source citations. Do not include PII. "
                        'Return ONLY valid JSON: {"messages": ["..."]}.'
                    ),
                },
                {
                    "role": "user",
                    "content": json.dumps({"messages": clean_msgs}, ensure_ascii=False),
                },
            ],
            temperature=0.2,
            response_format={"type": "json_object"},
        )
        _record_llm_usage(completion)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to translate chat messages ({type(exc).__name__}).",
        ) from exc

    raw = completion.choices[0].message.content or ""
    try:
        parsed = _parse_json_response(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=502,
            detail="Translation model returned invalid JSON.",
        ) from exc

    translated = [redact_pii(str(m).strip()) for m in (parsed.get("messages") or [])]
    if len(translated) != len(clean_msgs):
        # Preserve original order if model count drifts
        translated = [
            translated[i] if i < len(translated) and translated[i] else clean_msgs[i]
            for i in range(len(clean_msgs))
        ]
    return {"target_language": target, "messages": translated}


@app.post("/reports/demo", status_code=201)
def seed_demo_reports(
    profile_id: str = Query(...),
    authorization: Optional[str] = Header(default=None),
):
    """Seed two realistic sample lab reports across two dates for faculty/reviewer demos."""
    user = _require_user(authorization)
    profile = db.get_profile_for_user(user["id"], profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Selected profile not found.")

    demo_reports = [
        {
            "report_id": f"demo-{uuid.uuid4().hex[:10]}",
            "report_type": "CBC & Metabolic Panel (Demo)",
            "report_date": "2026-06-15",
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "value": "11.4",
                    "unit": "g/dL",
                    "ref_range": "13.0 - 17.0",
                    "status": "Low",
                    "simple_explanation": "Hemoglobin carries oxygen in red blood cells. This reading is below the lab range printed on the report.",
                    "glossary_tip": "Think of hemoglobin like tiny delivery trucks carrying oxygen to your organs.",
                },
                {
                    "test_name": "Fasting Glucose",
                    "value": "108",
                    "unit": "mg/dL",
                    "ref_range": "70 - 99",
                    "status": "High",
                    "simple_explanation": "Fasting glucose measures blood sugar after 8–12 hours without food.",
                    "glossary_tip": "It captures your baseline fuel gauge before breakfast.",
                },
                {
                    "test_name": "LDL Cholesterol",
                    "value": "142",
                    "unit": "mg/dL",
                    "ref_range": "< 100",
                    "status": "High",
                    "simple_explanation": "LDL is commonly called 'bad cholesterol' because high amounts over time can build up in blood vessels.",
                    "glossary_tip": "Remember L for 'Low is better'.",
                },
                {
                    "test_name": "TSH",
                    "value": "2.6",
                    "unit": "uIU/mL",
                    "ref_range": "0.4 - 4.0",
                    "status": "Normal",
                    "simple_explanation": "TSH signals your thyroid gland how much hormone to release.",
                    "glossary_tip": "Think of TSH as the thermostat for your thyroid.",
                },
                {
                    "test_name": "Vitamin D",
                    "value": "21",
                    "unit": "ng/mL",
                    "ref_range": "30 - 100",
                    "status": "Low",
                    "simple_explanation": "Vitamin D helps absorb calcium and supports bone, muscle, and immune health.",
                    "glossary_tip": "Often called the sunshine vitamin.",
                },
            ],
            "prescription_codes": decode_prescription_shorthand("Tab Iron OD PC  Cap Vit D3 HS"),
            "summary": [
                "Hemoglobin (11.4 g/dL) and Vitamin D (21 ng/mL) are listed below their lab reference ranges.",
                "Fasting Glucose (108 mg/dL) and LDL Cholesterol (142 mg/dL) are above the printed reference ranges.",
                "TSH (2.6 uIU/mL) is within the listed lab range.",
                "Please consult a qualified healthcare professional to discuss these demo values.",
            ],
            "source_type": "pdf",
            "pii_redacted": True,
            "rag_indexed": False,
        },
        {
            "report_id": f"demo-{uuid.uuid4().hex[:10]}",
            "report_type": "CBC & Metabolic Panel (Demo)",
            "report_date": "2026-12-20",
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "value": "13.6",
                    "unit": "g/dL",
                    "ref_range": "13.0 - 17.0",
                    "status": "Normal",
                    "simple_explanation": "Hemoglobin carries oxygen in red blood cells and is within the printed reference range.",
                    "glossary_tip": "Think of hemoglobin like tiny delivery trucks carrying oxygen to your organs.",
                },
                {
                    "test_name": "Fasting Glucose",
                    "value": "94",
                    "unit": "mg/dL",
                    "ref_range": "70 - 99",
                    "status": "Normal",
                    "simple_explanation": "Fasting glucose measures blood sugar after 8–12 hours without food.",
                    "glossary_tip": "It captures your baseline fuel gauge before breakfast.",
                },
                {
                    "test_name": "LDL Cholesterol",
                    "value": "118",
                    "unit": "mg/dL",
                    "ref_range": "< 100",
                    "status": "High",
                    "simple_explanation": "LDL is lower than June but still slightly above the printed target (< 100 mg/dL).",
                    "glossary_tip": "Remember L for 'Low is better'.",
                },
                {
                    "test_name": "TSH",
                    "value": "2.4",
                    "unit": "uIU/mL",
                    "ref_range": "0.4 - 4.0",
                    "status": "Normal",
                    "simple_explanation": "TSH signals your thyroid gland how much hormone to release.",
                    "glossary_tip": "Think of TSH as the thermostat for your thyroid.",
                },
                {
                    "test_name": "Vitamin D",
                    "value": "34",
                    "unit": "ng/mL",
                    "ref_range": "30 - 100",
                    "status": "Normal",
                    "simple_explanation": "Vitamin D helps absorb calcium and supports bone, muscle, and immune health.",
                    "glossary_tip": "Often called the sunshine vitamin.",
                },
            ],
            "prescription_codes": decode_prescription_shorthand("Tab Multivitamin OD PC"),
            "summary": [
                "Hemoglobin (13.6 g/dL), Fasting Glucose (94 mg/dL), TSH (2.4 uIU/mL), and Vitamin D (34 ng/mL) are within their printed lab ranges.",
                "LDL Cholesterol (118 mg/dL) improved from June (142 mg/dL) but remains above the printed lab target (< 100 mg/dL).",
                "Please consult a qualified healthcare professional to review your progress.",
            ],
            "source_type": "pdf",
            "pii_redacted": True,
            "rag_indexed": False,
        },
    ]

    saved = [
        db.save_report(user["id"], profile_id, r) for r in demo_reports
    ]
    return {"reports": saved}


@app.post("/chat")
def chat(
    request: ChatRequest,
    http_request: Request,
    authorization: Optional[str] = Header(default=None),
):
    _check_rate_limit(
        "chat",
        http_request,
        _env_int("CHAT_RATE_LIMIT_PER_MIN", CHAT_RATE_LIMIT_PER_MIN),
    )
    question = (request.question or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    caller = _get_optional_user(authorization)

    # Enforce report ownership whenever report_id is associated with a user account.
    if request.report_id:
        report_owner = db.get_report_owner(request.report_id) or get_report_index_owner(
            request.report_id
        )
        if report_owner and (not caller or caller["id"] != report_owner):
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to query this report.",
            )

    language = _normalize_lang(request.language)
    redacted_question = redact_pii(question)
    MEDEXPLAIN_QUESTIONS_TOTAL.inc()

    rag_start = time.perf_counter()
    try:
        contexts = retrieve_context(
            redacted_question, report_id=request.report_id, top_k=3
        )
    except Exception as exc:
        logger.warning("RAG embedding retrieval skipped (%s); using glossary fallback.", type(exc).__name__)
        contexts = []

    if not contexts:
        contexts = retrieve_glossary_fallback(
            redacted_question, report_id=request.report_id, top_k=3
        )
    MEDEXPLAIN_RAG_RETRIEVAL_SECONDS.observe(time.perf_counter() - rag_start)
    MEDEXPLAIN_RAG_CHUNKS_RETRIEVED.observe(len(contexts))

    sources: list[str] = []
    source_details: list[dict[str, str]] = []
    context_blocks: list[str] = []
    for item in contexts:
        label = item.get("source", "Medical Glossary")
        if label not in sources:
            sources.append(label)
            source_details.append(
                {
                    "label": label,
                    "publisher": str(item.get("publisher") or ("Uploaded Report" if "Uploaded Report" in label else "Medical Glossary")),
                    "title": str(item.get("title") or label),
                    "url": str(item.get("url") or ""),
                }
            )
        context_blocks.append(f"[Source: {label}]\n{item.get('text', '')}")

    # Ground the answer in the saved report parameters even if FAISS was cleared on restart.
    saved_report = None
    if request.report_id and caller:
        saved_report = db.get_report(caller["id"], request.report_id)
    if saved_report and saved_report.get("parameters"):
        param_lines = "\n".join(
            f"- {p.get('test_name')}: {p.get('value')} {p.get('unit')} (Lab range: {p.get('ref_range') or 'N/A'}, Status: {p.get('status')})"
            for p in saved_report["parameters"][:25]
        )
        if "Saved Report Parameters" not in sources:
            sources.append("Saved Report Parameters")
            source_details.append(
                {
                    "label": "Saved Report Parameters",
                    "publisher": "Your Report",
                    "title": "Saved Report Parameters",
                    "url": "",
                }
            )
        context_blocks.append(f"[Source: Saved Report Parameters]\n{redact_pii(param_lines)}")
    elif request.report_context and request.report_context.strip():
        if "Current Report Context" not in sources:
            sources.append("Current Report Context")
            source_details.append(
                {
                    "label": "Current Report Context",
                    "publisher": "Your Report",
                    "title": "Current Report Context",
                    "url": "",
                }
            )
        context_blocks.append(
            f"[Source: Current Report Context]\n{redact_pii(request.report_context.strip()[:2500])}"
        )

    context_text = (
        "\n\n".join(context_blocks)
        if context_blocks
        else (
            "No specific report parameters were extracted for this file yet. "
            "Provide a helpful, calm general medical-education answer based on established "
            "health knowledge, clearly note that no values from the uploaded file were available, "
            "and remind the user they can upload a clearer image/PDF or add parameters manually."
        )
    )

    system_prompt = _chat_system_prompt(language)
    messages: list[dict[str, str]] = [
        {"role": "system", "content": f"{system_prompt}\n\nContext:\n{context_text}"}
    ]

    for turn in (request.history or [])[-6:]:
        if not isinstance(turn, dict):
            continue
        role = str(turn.get("role", "")).strip().lower()
        content = redact_pii(str(turn.get("content", "")).strip())
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content})

    messages.append({"role": "user", "content": redacted_question})

    model = os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    client = _get_groq_client()

    try:
        completion = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.3,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to generate answer with Groq API ({type(exc).__name__}).",
        ) from exc

    _record_llm_usage(completion)
    answer = redact_pii((completion.choices[0].message.content or "").strip())
    if not answer:
        answer = (
            "దయచేసి మీ ప్రశ్నను మళ్లీ అడగండి లేదా మీ వైద్యుడిని సంప్రదించండి."
            if language == "te"
            else "I could not generate a response right now. Please try again or consult a qualified doctor."
        )

    _log_langfuse_chat(
        model=model,
        question=redacted_question,
        answer=answer,
        language=language,
        sources=sources,
        report_id=request.report_id,
    )

    return {
        "answer": answer,
        "sources": sources,
        "source_details": source_details,
        "language": language,
    }


@app.post("/transcribe")
async def transcribe_audio(
    http_request: Request,
    file: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
):
    _check_rate_limit(
        "transcribe",
        http_request,
        _env_int("TRANSCRIBE_RATE_LIMIT_PER_MIN", TRANSCRIBE_RATE_LIMIT_PER_MIN),
    )
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="The uploaded audio file is empty.")
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds the 10 MB limit.")

    filename = file.filename or "recording.webm"
    ext = os.path.splitext(filename)[1].lower()
    if ext and ext not in SUPPORTED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format. Please upload WebM, WAV, MP3, M4A, OGG, or MP4 audio.",
        )

    resolved_lang = _normalize_lang(language)
    whisper_model = (
        os.getenv("GROQ_WHISPER_MODEL", GROQ_WHISPER_MODEL).strip()
        or "whisper-large-v3-turbo"
    )
    client = _get_groq_client()

    try:
        transcription = client.audio.transcriptions.create(
            file=(filename, file_bytes),
            model=whisper_model,
            language=resolved_lang,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to transcribe audio with Groq Whisper ({type(exc).__name__}).",
        ) from exc

    text = getattr(transcription, "text", None)
    if text is None and isinstance(transcription, dict):
        text = transcription.get("text", "")
    return {
        "text": redact_pii((text or "").strip()),
        "language": resolved_lang,
    }


@app.post("/speak")
def speak(request: SpeakRequest):
    text = (request.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required for speech synthesis.")

    lang = _normalize_lang(request.language)

    try:
        audio_buffer = io.BytesIO()
        tts = gTTS(text=text, lang=lang)
        tts.write_to_fp(audio_buffer)
        audio_buffer.seek(0)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to synthesize speech ({type(exc).__name__}).",
        ) from exc

    return StreamingResponse(
        audio_buffer,
        media_type="audio/mpeg",
        headers={"Content-Disposition": 'inline; filename="medexplain.mp3"'},
    )
