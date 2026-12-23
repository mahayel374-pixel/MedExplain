import re
from typing import Any

PRESCRIPTION_SHORTHAND: dict[str, dict[str, str]] = {
    "OD": {
        "meaning_en": "Once daily (every 24 hours)",
        "meaning_te": "రోజుకు ఒకసారి",
    },
    "BD": {
        "meaning_en": "Twice daily (two times a day)",
        "meaning_te": "రోజుకు రెండుసార్లు",
    },
    "TID": {
        "meaning_en": "Three times daily",
        "meaning_te": "రోజుకు మూడుసార్లు",
    },
    "QID": {
        "meaning_en": "Four times daily",
        "meaning_te": "రోజుకు నాలుగుసార్లు",
    },
    "AC": {
        "meaning_en": "Before meals (food)",
        "meaning_te": "భోజనానికి ముందు",
    },
    "PC": {
        "meaning_en": "After meals (food)",
        "meaning_te": "భోజనం తర్వాత",
    },
    "HS": {
        "meaning_en": "At bedtime (before sleep)",
        "meaning_te": "నిద్రించే ముందు",
    },
    "SOS": {
        "meaning_en": "As needed (only if required)",
        "meaning_te": "అవసరమైనప్పుడు మాత్రమే",
    },
}

# Match uppercase standalone prescription abbreviations with optional dots (e.g., BD, B.D., S.O.S.).
_CODE_PATTERN = re.compile(
    r"(?<![A-Za-z])(?:"
    r"O\.?D\.?|"
    r"B\.?D\.?|"
    r"T\.?I\.?D\.?|"
    r"Q\.?I\.?D\.?|"
    r"A\.?C\.?|"
    r"P\.?C\.?|"
    r"H\.?S\.?|"
    r"S\.?O\.?S\.?"
    r")(?![A-Za-z])"
)

_SAFETY_NOTE = (
    "Educational reference only — never change your dose or timing without "
    "consulting your doctor or pharmacist."
)


def decode_prescription_shorthand(text: str) -> list[dict[str, Any]]:
    """Detect common prescription timing codes and return plain English & Telugu meanings."""
    if not text:
        return []

    seen: set[str] = set()
    decoded: list[dict[str, Any]] = []

    for match in _CODE_PATTERN.finditer(text):
        normalized = match.group(0).replace(".", "").upper()
        if normalized in seen or normalized not in PRESCRIPTION_SHORTHAND:
            continue
        seen.add(normalized)
        info = PRESCRIPTION_SHORTHAND[normalized]
        decoded.append(
            {
                "code": normalized,
                "meaning_en": info["meaning_en"],
                "meaning_te": info["meaning_te"],
                "note": _SAFETY_NOTE,
            }
        )

    return decoded
