import re

EMAIL_PATTERN = re.compile(
    r"(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![A-Za-z0-9._%+-])"
)

# Match Indian phone numbers with country code (+91 / 91), leading 0, or 10-digit formats.
# Boundary guards avoid masking decimals (e.g. 123.45), lab reference values, dates, or longer IDs,
# while still masking phone numbers followed by sentence-ending punctuation (e.g. "9876543210.").
PHONE_WITH_CC_PATTERN = re.compile(
    r"(?<![\d\w])(?<!\d\.)(?:\+91[\s\-]?|91[\s\-])[6-9]\d{4}[\s\-]?\d{5}(?![\d\w]|\.\d)"
)
PHONE_10_DIGIT_PATTERN = re.compile(
    r"(?<![\d\w])(?<!\d\.)(?:0[6-9]\d{4}[\s\-]?\d{5}|[6-9]\d{4}[\s\-]?\d{5}|(?:\(\d{3}\)|\d{3})[\s\-]\d{3}[\s\-]\d{4}|\d{10})(?![\d\w]|\.\d)"
)

# Match 12-digit Aadhaar-style numbers (grouped 4-4-4 or labeled)
AADHAAR_LABELED_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Aadhaar|Aadhar|UID(?:AI)?)(?:[ \t]+(?:No\.?|Number|ID))?[ \t]*[:\-]?[ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}|$)"
)
AADHAAR_GROUPED_PATTERN = re.compile(
    r"(?<![\d\w])(?<!\d\.)\d{4}[\s\-]\d{4}[\s\-]\d{4}(?![\d\w]|\.\d)"
)

# Lines (or multi-space-separated columns) starting with Patient Name / Name / Patient:
# Stop before Age / Sex / Gender / DOB / Date on the same line to preserve clinical context.
PATIENT_NAME_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Patient[ \t]+Name|Pt\.?[ \t]*Name|Guardian[ \t]+Name|Relative[ \t]+Name|Name|Patient)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date(?:[ \t]+of[ \t]+Birth)?|Report[ \t]+Date|Sample[ \t]+Date|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID)|Ref(?:erred)?\.?[ \t]*By|Doctor|Dr\.?)\b|[ \t]+(?:Age|Sex|Gender|DOB)[ \t]*[:\-]|$)"
)

# Referring doctor / consultant labels
DOCTOR_NAME_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Doctor(?:[ \t]+Name)?|Ref(?:erred)?\.?[ \t]*By|Consultant|Physician)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Report[ \t]+Date|Sample[ \t]+Date|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|[ \t]+(?:Age|Sex|Gender|Date)[ \t]*[:\-]|$)"
)

# Date of birth labels (distinct from Report Date)
DOB_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:DOB|Date[ \t]+of[ \t]+Birth|Birth[ \t]+Date)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|Date|Report[ \t]+Date|Lab[ \t]+ID|Patient[ \t]+ID|Phone|Mob|Email)\b|[ \t]+(?:Age|Sex|Gender)[ \t]*[:\-]|$)"
)

# Lines starting with Address (continuation lines handled separately below)
ADDRESS_PATTERN = re.compile(
    r"(?im)(^[ \t]*((?:Patient[ \t]+)?Address|Addr\.?)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Phone|Mob(?:ile)?|Tel|Email|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|$)"
)

# Lines (or multi-space-separated columns) starting with Lab ID / Patient ID / Reg No
LAB_ID_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Lab[ \t]+ID|Patient[ \t]+ID|Pt\.?[ \t]*ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID)|UHID|MRN|Sample[ \t]+ID|Report[ \t]+ID|Barcode)[ \t]*(?:[:\-][ \t]*|[ \t]+))(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Report[ \t]+Date|Sample[ \t]+Date|Collected|Reported|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|[ \t]+(?:Age|Sex|Gender|Date)[ \t]*[:\-]|$)"
)

_ADDRESS_CONT_HINT = re.compile(
    r"(?i)\b(?:pin(?:code)?|road|rd\.?|street|st\.?|lane|ln\.?|nagar|colony|sector|flat|apt|plot|floor|district|dist\.?|city|state|india|\d{6})\b"
)
_CLINICAL_LINE_GUARD = re.compile(
    r"(?i)(?:g/dL|mg/dL|mmol/L|IU/L|U/L|ng/mL|pg/mL|/uL|%|Ref(?:erence)?\s*[:\(]|\d+(?:\.\d+)?\s*(?:-|–)\s*\d+(?:\.\d+)?|:\s*[\d<>])"
)


def _redact_multiline_addresses(text: str) -> str:
    """Mask Address: lines and safe immediate address continuation lines without touching labs."""
    lines = text.splitlines(keepends=True)
    out: list[str] = []
    in_address = False

    for line in lines:
        stripped = line.strip()
        if ADDRESS_PATTERN.search(line):
            out.append(ADDRESS_PATTERN.sub(r"\1[ADDRESS]", line))
            in_address = True
            continue

        if in_address and stripped:
            if not _CLINICAL_LINE_GUARD.search(stripped) and (
                line[:1] in {" ", "\t"} or _ADDRESS_CONT_HINT.search(stripped)
            ) and ":" not in stripped:
                newline = "\r\n" if line.endswith("\r\n") else ("\n" if line.endswith("\n") else "")
                out.append(f"[ADDRESS]{newline}")
                continue
        in_address = False
        out.append(line)

    return "".join(out)


def redact_pii(text: str) -> str:
    """Mask personal identifying information while preserving medical values, ranges, and Age/Sex."""
    if not text:
        return ""

    redacted = EMAIL_PATTERN.sub("[EMAIL]", text)
    redacted = PATIENT_NAME_PATTERN.sub(r"\1\2[PATIENT_NAME]", redacted)
    redacted = DOCTOR_NAME_PATTERN.sub(r"\1\2[DOCTOR_NAME]", redacted)
    redacted = DOB_PATTERN.sub(r"\1\2[DOB]", redacted)
    redacted = _redact_multiline_addresses(redacted)
    redacted = LAB_ID_PATTERN.sub(r"\1\2[LAB_ID]", redacted)
    redacted = AADHAAR_LABELED_PATTERN.sub(r"\1\2[ID_NUMBER]", redacted)
    redacted = AADHAAR_GROUPED_PATTERN.sub("[ID_NUMBER]", redacted)
    redacted = PHONE_WITH_CC_PATTERN.sub("[PHONE]", redacted)
    redacted = PHONE_10_DIGIT_PATTERN.sub("[PHONE]", redacted)
    return redacted
