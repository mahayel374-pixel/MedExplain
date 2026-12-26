import base64
import logging
from pathlib import Path
import re
from typing import Any, Optional

import pymupdf

logger = logging.getLogger("medexplain.analyzer")

DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b"
FALLBACK_GROQ_VISION_MODELS = (
    "qwen/qwen3.8-27b",
    "qwen/qwen3.6-27b",
    "qwen/qwen3.2-27b",
    "meta-llama/llama-4-scout-17b-16e-instruct",
)

OCR_SYSTEM_PROMPT = (
    "You are a careful medical document transcription assistant. "
    "Transcribe ALL visible lab test names, numeric values, units, reference ranges, "
    "report date, report title, and prescription timing codes (OD, BD, TID, QID, AC, PC, HS, SOS) "
    "as clean plain text preserving line structure. "
    "Do NOT diagnose, interpret, or invent missing values. "
    "Do NOT transcribe patient names, doctor names, phone numbers, email addresses, "
    "home addresses, dates of birth, Aadhaar numbers, or lab/patient IDs."
)

SUPPORTED_PDF_EXTENSIONS = {".pdf"}
SUPPORTED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
SUPPORTED_EXTENSIONS = SUPPORTED_PDF_EXTENSIONS | SUPPORTED_IMAGE_EXTENSIONS

_VALID_STATUSES = {"Normal", "Low", "High", "Needs Verification"}

_NUMBER_RE = re.compile(r"^[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?")
_RANGE_RE = re.compile(
    r"(?P<low>[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)\s*(?:-|–|—|\bto\b)\s*(?P<high>[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)",
    re.IGNORECASE,
)
_UPPER_BOUND_RE = re.compile(
    r"(?:<=|≤|<|up\s*to|less\s*than|below|under)\s*(?P<high>[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)",
    re.IGNORECASE,
)
_LOWER_BOUND_RE = re.compile(
    r"(?:>=|≥|>|greater\s*than|above|over|at\s*least)\s*(?P<low>[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)",
    re.IGNORECASE,
)


def _image_mime_type(ext: str, content_type: Optional[str]) -> str:
    ctype = (content_type or "").lower()
    if ctype in {"image/jpeg", "image/jpg"} or ext in {".jpg", ".jpeg"}:
        return "image/jpeg"
    return "image/png"


def render_pdf_pages_as_png(
    file_bytes: bytes,
    max_pages: int = 3,
    dpi: int = 150,
) -> list[bytes]:
    """Render up to max_pages of a PDF to PNG bytes using PyMuPDF (lightweight, no Tesseract)."""
    rendered: list[bytes] = []
    with pymupdf.open(stream=file_bytes, filetype="pdf") as doc:
        page_limit = min(doc.page_count, max_pages)
        for idx in range(page_limit):
            pix = doc[idx].get_pixmap(dpi=dpi)
            rendered.append(pix.tobytes("png"))
    return rendered


def _is_model_unavailable_error(exc: Exception) -> bool:
    name = type(exc).__name__.lower()
    msg = str(exc).lower()
    return (
        "notfound" in name
        or "model_not_found" in msg
        or "model_decommissioned" in msg
        or "decommissioned" in msg
        or "does not exist" in msg
        or "not found" in msg
    )


def _discover_vision_models(client: Any, exclude: set[str]) -> list[str]:
    """Query Groq's /models endpoint to find active multimodal/vision model IDs."""
    try:
        listing = client.models.list()
        items = getattr(listing, "data", []) or []
    except Exception:
        return []

    hints = ("qwen3.8", "qwen3.6", "qwen", "vision", "-vl", "llama-4", "scout", "maverick")
    discovered: list[str] = []
    for item in items:
        model_id = str(getattr(item, "id", "") or "").strip()
        lower_id = model_id.lower()
        if not model_id or model_id in exclude:
            continue
        if any(hint in lower_id for hint in hints):
            discovered.append(model_id)
    return discovered


def extract_text_with_groq_vision(
    image_bytes: bytes,
    mime_type: str = "image/png",
    *,
    api_key: str,
    model: Optional[str] = None,
) -> str:
    """Transcribe text from a medical report image using Groq Vision API with automatic fallback."""
    from groq import Groq

    preferred = (model or "").strip() or DEFAULT_GROQ_VISION_MODEL
    candidates: list[str] = []
    for candidate in (preferred, *FALLBACK_GROQ_VISION_MODELS):
        if candidate and candidate not in candidates:
            candidates.append(candidate)

    b64_data = base64.b64encode(image_bytes).decode("ascii")
    data_url = f"data:{mime_type};base64,{b64_data}"

    client = Groq(api_key=api_key)
    messages = [
        {"role": "system", "content": OCR_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": (
                        "Extract the medical report text and lab parameters from this image "
                        "faithfully in plain text. Omit personal identifiers."
                    ),
                },
                {"type": "image_url", "image_url": {"url": data_url}},
            ],
        },
    ]

    tried: list[str] = []
    last_error: Optional[Exception] = None

    def _try_model(model_id: str) -> Optional[str]:
        nonlocal last_error
        tried.append(model_id)
        try:
            completion = client.chat.completions.create(
                model=model_id,
                messages=messages,
                temperature=0.0,
            )
            return (completion.choices[0].message.content or "").strip()
        except Exception as exc:
            last_error = exc
            if _is_model_unavailable_error(exc):
                logger.warning(
                    "Groq Vision model '%s' unavailable (%s); trying fallback.",
                    model_id,
                    type(exc).__name__,
                )
                return None
            raise

    for candidate in candidates:
        result = _try_model(candidate)
        if result is not None:
            return result

    # Last resort: auto-discover any active vision-capable model from Groq's /models endpoint
    for discovered in _discover_vision_models(client, set(tried)):
        try:
            result = _try_model(discovered)
            if result is not None:
                return result
        except Exception as exc:
            last_error = exc
            logger.warning(
                "Discovered Groq model '%s' failed OCR (%s).",
                discovered,
                type(exc).__name__,
            )

    if last_error is not None:
        raise RuntimeError(
            f"No working Groq Vision model found (tried: {', '.join(tried)}). "
            f"Last error: {type(last_error).__name__}."
        ) from last_error
    return ""


def extract_report_text(
    file_bytes: bytes,
    filename: str,
    content_type: Optional[str] = None,
    *,
    groq_api_key: Optional[str] = None,
    vision_model: Optional[str] = None,
) -> dict[str, Any]:
    """Extract text from digital PDFs via PyMuPDF, or from images/scanned PDFs via Groq Vision OCR."""
    ext = Path(filename or "").suffix.lower()
    ctype = (content_type or "").lower()

    is_pdf = ext in SUPPORTED_PDF_EXTENSIONS or ctype == "application/pdf"
    is_image = ext in SUPPORTED_IMAGE_EXTENSIONS or ctype in {"image/jpeg", "image/jpg", "image/png"}

    if not is_pdf and not is_image:
        raise ValueError(
            "Unsupported file type. Please upload a PDF, JPG, JPEG, or PNG medical report."
        )

    valid_key = (groq_api_key or "").strip()
    has_groq_key = bool(valid_key and valid_key != "your_groq_api_key_here")

    if is_image:
        if has_groq_key:
            mime = _image_mime_type(ext, ctype)
            try:
                ocr_text = extract_text_with_groq_vision(
                    file_bytes,
                    mime_type=mime,
                    api_key=valid_key,
                    model=vision_model,
                )
            except Exception as exc:
                logger.warning("Groq Vision OCR failed for image: %s", exc)
                return {
                    "text": "",
                    "source_type": "image",
                    "page_count": 1,
                    "ocr_used": True,
                    "note": (
                        f"Could not extract text from this image using Groq Vision OCR ({exc}). "
                        "Please try a clearer photo, upload a digital PDF, or verify parameters manually."
                    ),
                }

            if ocr_text:
                return {
                    "text": ocr_text,
                    "source_type": "image",
                    "page_count": 1,
                    "ocr_used": True,
                    "note": (
                        "Text was extracted using Groq Vision OCR. Please double-check "
                        "numbers, units, and reference ranges against your original report."
                    ),
                }
            return {
                "text": "",
                "source_type": "image",
                "page_count": 1,
                "ocr_used": True,
                "note": (
                    "No readable lab text was detected in this image. Please upload a clearer, "
                    "well-lit photo or a digital PDF — you can still ask general medical questions below."
                ),
            }

        return {
            "text": "",
            "source_type": "image",
            "page_count": 1,
            "ocr_used": False,
            "note": (
                "Image uploaded (JPG/PNG). Configure GROQ_API_KEY to enable Groq Vision OCR, "
                "or upload a digital (text-based) PDF to extract and analyze lab parameters."
            ),
        }

    try:
        with pymupdf.open(stream=file_bytes, filetype="pdf") as doc:
            page_count = doc.page_count
            pages_text = [page.get_text("text") or "" for page in doc]
    except Exception:
        return {
            "text": "",
            "source_type": "pdf",
            "page_count": 0,
            "ocr_used": False,
            "note": (
                "Could not read text from this PDF. It may be corrupted, password-protected, "
                "or formatted in an unsupported way."
            ),
        }

    combined = "\n".join(part.strip() for part in pages_text if part.strip()).strip()
    if not combined:
        if has_groq_key and page_count > 0:
            try:
                page_images = render_pdf_pages_as_png(file_bytes, max_pages=3, dpi=150)
                ocr_parts: list[str] = []
                for png_bytes in page_images:
                    text_part = extract_text_with_groq_vision(
                        png_bytes,
                        mime_type="image/png",
                        api_key=valid_key,
                        model=vision_model,
                    )
                    if text_part:
                        ocr_parts.append(text_part)
                ocr_combined = "\n".join(ocr_parts).strip()
            except Exception as exc:
                logger.warning("Groq Vision OCR failed for scanned PDF: %s", type(exc).__name__)
                return {
                    "text": "",
                    "source_type": "pdf",
                    "page_count": page_count,
                    "ocr_used": True,
                    "note": (
                        f"This PDF appears scanned and Groq Vision OCR failed ({type(exc).__name__}). "
                        "Please upload a clearer scan or digital PDF."
                    ),
                }

            if ocr_combined:
                page_note = (
                    " (first 3 pages transcribed)" if page_count > 3 else ""
                )
                return {
                    "text": ocr_combined,
                    "source_type": "pdf",
                    "page_count": page_count,
                    "ocr_used": True,
                    "note": (
                        f"Scanned PDF text was extracted using Groq Vision OCR{page_note}. "
                        "Please verify numbers, units, and reference ranges against your original report."
                    ),
                }

        return {
            "text": "",
            "source_type": "pdf",
            "page_count": page_count,
            "ocr_used": False,
            "note": (
                "No embedded text was found in this PDF — it appears to be a scanned/image-based report. "
                "Please upload a digital (text-based) PDF or consult your lab portal for an electronic copy."
            ),
        }

    return {
        "text": combined,
        "source_type": "pdf",
        "page_count": page_count,
        "ocr_used": False,
        "note": None,
    }


def _to_float(raw: Any) -> Optional[float]:
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    if not isinstance(raw, str):
        return None

    cleaned = raw.strip()
    if not cleaned:
        return None

    # Do not treat ranges or inequality expressions as single scalar values.
    if cleaned.startswith(("<", ">", "≤", "≥")):
        return None
    if _RANGE_RE.search(cleaned):
        return None

    match = _NUMBER_RE.match(cleaned)
    if not match:
        return None
    try:
        return float(match.group(0).replace(",", ""))
    except ValueError:
        return None


def parse_reference_range(ref_range: Any) -> tuple[Optional[float], Optional[float]]:
    """Parse common lab reference range strings into (low, high) numeric bounds."""
    if not isinstance(ref_range, str):
        return (None, None)

    text = ref_range.strip()
    if not text:
        return (None, None)

    range_match = _RANGE_RE.search(text)
    if range_match:
        low = float(range_match.group("low").replace(",", ""))
        high = float(range_match.group("high").replace(",", ""))
        return (low, high)

    upper_match = _UPPER_BOUND_RE.search(text)
    if upper_match:
        return (None, float(upper_match.group("high").replace(",", "")))

    lower_match = _LOWER_BOUND_RE.search(text)
    if lower_match:
        return (float(lower_match.group("low").replace(",", "")), None)

    return (None, None)


def compare_to_range(
    value: Any,
    ref_low: Any = None,
    ref_high: Any = None,
) -> str:
    """Deterministically compare a numeric value against reference bounds.

    Returns "Normal", "Low", "High", or "Needs Verification" if missing/unclear.
    """
    val = _to_float(value)
    low = _to_float(ref_low)
    high = _to_float(ref_high)

    if val is None or (low is None and high is None):
        return "Needs Verification"

    if low is not None and high is not None and low > high:
        return "Needs Verification"

    if low is not None and val < low:
        return "Low"

    if high is not None and val > high:
        return "High"

    return "Normal"


def verify_parameter_status(parameter: dict[str, Any]) -> dict[str, Any]:
    """Double-check and normalize a parameter dict's status against its ref_range."""
    raw_status = str(parameter.get("status") or "Needs Verification").strip().title()
    if raw_status == "Review":
        raw_status = "Needs Verification"

    result = {
        "test_name": str(parameter.get("test_name") or "Unknown Parameter").strip(),
        "value": "" if parameter.get("value") is None else str(parameter.get("value")).strip(),
        "unit": "" if parameter.get("unit") is None else str(parameter.get("unit")).strip(),
        "ref_range": "" if parameter.get("ref_range") is None else str(parameter.get("ref_range")).strip(),
        "status": raw_status,
        "simple_explanation": str(
            parameter.get("simple_explanation")
            or "This measurement helps your doctor evaluate part of your health."
        ).strip(),
        "glossary_tip": str(
            parameter.get("glossary_tip")
            or "Ask your healthcare provider how this parameter relates to your overall health."
        ).strip(),
    }

    low, high = parse_reference_range(result["ref_range"])
    numeric_val = _to_float(result["value"])

    if numeric_val is not None and (low is not None or high is not None):
        result["status"] = compare_to_range(numeric_val, low, high)
    elif result["status"] not in _VALID_STATUSES:
        result["status"] = "Needs Verification"

    return result
