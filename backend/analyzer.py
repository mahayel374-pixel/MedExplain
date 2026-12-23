from pathlib import Path
import re
from typing import Any, Optional

import pymupdf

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


def extract_report_text(
    file_bytes: bytes,
    filename: str,
    content_type: Optional[str] = None,
) -> dict[str, Any]:
    """Extract text from a digital PDF, or return a graceful fallback note for images/scanned PDFs."""
    ext = Path(filename or "").suffix.lower()
    ctype = (content_type or "").lower()

    is_pdf = ext in SUPPORTED_PDF_EXTENSIONS or ctype == "application/pdf"
    is_image = ext in SUPPORTED_IMAGE_EXTENSIONS or ctype in {"image/jpeg", "image/png"}

    if not is_pdf and not is_image:
        raise ValueError(
            "Unsupported file type. Please upload a PDF, JPG, JPEG, or PNG medical report."
        )

    if is_image:
        return {
            "text": "",
            "source_type": "image",
            "page_count": 1,
            "note": (
                "Image uploaded (JPG/PNG). Automated OCR for image files is not enabled yet — "
                "please upload a digital (text-based) PDF to extract and analyze lab parameters."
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
            "note": (
                "Could not read text from this PDF. It may be corrupted, password-protected, "
                "or formatted in an unsupported way."
            ),
        }

    combined = "\n".join(part.strip() for part in pages_text if part.strip()).strip()
    if not combined:
        return {
            "text": "",
            "source_type": "pdf",
            "page_count": page_count,
            "note": (
                "No embedded text was found in this PDF — it appears to be a scanned/image-based report. "
                "Please upload a digital (text-based) PDF or consult your lab portal for an electronic copy."
            ),
        }

    return {
        "text": combined,
        "source_type": "pdf",
        "page_count": page_count,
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
