import re

EMAIL_PATTERN = re.compile(
    r"(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![A-Za-z0-9._%+-])"
)

# Match Indian phone numbers with country code (+91 / 91), leading 0, or 10-digit formats.
# Boundary guards avoid masking decimals, lab reference values, dates, or longer IDs.
PHONE_WITH_CC_PATTERN = re.compile(
    r"(?<![\d.\w])(?:\+91[\s\-]?|91[\s\-])[6-9]\d{4}[\s\-]?\d{5}(?![\d.\w])"
)
PHONE_10_DIGIT_PATTERN = re.compile(
    r"(?<![\d.\w])(?:0[6-9]\d{4}[\s\-]?\d{5}|[6-9]\d{4}[\s\-]?\d{5}|(?:\(\d{3}\)|\d{3})[\s\-]\d{3}[\s\-]\d{4}|\d{10})(?![\d.\w])"
)

# Lines (or multi-space-separated columns) starting with Patient Name / Name
# Stop before Age / Sex / Gender / DOB / Date on the same line to preserve clinical context.
PATIENT_NAME_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Patient[ \t]+Name|Pt\.?[ \t]*Name|Name)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Report[ \t]+Date|Sample[ \t]+Date|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|[ \t]+(?:Age|Sex|Gender|DOB)[ \t]*[:\-]|$)"
)

# Lines starting with Address
ADDRESS_PATTERN = re.compile(
    r"(?im)(^[ \t]*((?:Patient[ \t]+)?Address|Addr\.?)[ \t]*[:\-][ \t]*)(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Phone|Mob(?:ile)?|Tel|Email|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|$)"
)

# Lines (or multi-space-separated columns) starting with Lab ID / Patient ID / Reg No
LAB_ID_PATTERN = re.compile(
    r"(?im)(^|[ \t]{2,})((?:Lab[ \t]+ID|Patient[ \t]+ID|Pt\.?[ \t]*ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID)|UHID|MRN|Sample[ \t]+ID|Report[ \t]+ID)[ \t]*(?:[:\-][ \t]*|[ \t]+))(?=\S)([^\r\n]*?)(?=[ \t]{2,}(?:Age|Sex|Gender|DOB|Date|Report[ \t]+Date|Sample[ \t]+Date|Collected|Reported|Lab[ \t]+ID|Patient[ \t]+ID|Reg(?:istration)?\.?[ \t]*(?:No\.?|Number|ID))\b|[ \t]+(?:Age|Sex|Gender|Date)[ \t]*[:\-]|$)"
)


def redact_pii(text: str) -> str:
    """Mask personal identifying information while preserving medical values, ranges, and Age/Sex."""
    if not text:
        return ""

    redacted = EMAIL_PATTERN.sub("[EMAIL]", text)
    redacted = PATIENT_NAME_PATTERN.sub(r"\1\2[PATIENT_NAME]", redacted)
    redacted = ADDRESS_PATTERN.sub(r"\1[ADDRESS]", redacted)
    redacted = LAB_ID_PATTERN.sub(r"\1\2[LAB_ID]", redacted)
    redacted = PHONE_WITH_CC_PATTERN.sub("[PHONE]", redacted)
    redacted = PHONE_10_DIGIT_PATTERN.sub("[PHONE]", redacted)
    return redacted
