import sys
from pathlib import Path

import pymupdf
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from analyzer import compare_to_range, extract_report_text, parse_reference_range, verify_parameter_status
from pii import redact_pii


def test_redact_pii_masks_sensitive_fields_and_preserves_clinical_data():
    sample = "\n".join(
        [
            "Patient Name: Rajesh Kumar    Age: 42 Yrs    Sex: Male",
            "Address: 12-3-45 MG Road, Hyderabad 500001",
            "Lab ID: LAB-2026-9981   Date: 23/12/2026",
            "Patient ID: PT-44321",
            "Reg No: REG-778899",
            "Email: rajesh.kumar@example.com",
            "Phone: +91 98765 43210",
            "Alt Phone: 9123456789",
            "Hemoglobin: 13.8 g/dL (Ref: 13.0 - 17.0)",
            "Platelets: 1,85,000 /uL (Ref: 1,50,000 - 4,50,000)",
        ]
    )

    result = redact_pii(sample)

    assert "Rajesh Kumar" not in result
    assert "[PATIENT_NAME]" in result
    assert "Age: 42 Yrs" in result
    assert "Sex: Male" in result
    assert "MG Road" not in result
    assert "[ADDRESS]" in result
    assert "LAB-2026-9981" not in result
    assert "PT-44321" not in result
    assert "REG-778899" not in result
    assert result.count("[LAB_ID]") == 3
    assert "rajesh.kumar@example.com" not in result
    assert "[EMAIL]" in result
    assert "98765 43210" not in result
    assert "9123456789" not in result
    assert result.count("[PHONE]") == 2
    assert "Hemoglobin: 13.8 g/dL (Ref: 13.0 - 17.0)" in result
    assert "Platelets: 1,85,000 /uL (Ref: 1,50,000 - 4,50,000)" in result


def test_redact_pii_handles_name_line_without_trailing_fields():
    text = "Name: Anita Sharma\nWBC: 7200 /uL  4000 - 11000"
    result = redact_pii(text)
    assert "Anita Sharma" not in result
    assert "Name: [PATIENT_NAME]" in result
    assert "WBC: 7200 /uL  4000 - 11000" in result


@pytest.mark.parametrize(
    ("value", "low", "high", "expected"),
    [
        (14.5, 13.0, 17.0, "Normal"),
        (12.1, 13.0, 17.0, "Low"),
        (18.4, 13.0, 17.0, "High"),
        ("13.0", "13.0", "17.0", "Normal"),
        (None, 13.0, 17.0, "Needs Verification"),
        ("Negative", 0, 1, "Needs Verification"),
        (10, None, None, "Needs Verification"),
        (180, None, 200, "Normal"),
        (240, None, 200, "High"),
        (35, 40, None, "Low"),
        (55, 40, None, "Normal"),
        (10, 20, 10, "Needs Verification"),
    ],
)
def test_compare_to_range(value, low, high, expected):
    assert compare_to_range(value, low, high) == expected


def test_parse_reference_range_and_verify_parameter_status():
    assert parse_reference_range("13.0 - 17.0 g/dL") == (13.0, 17.0)
    assert parse_reference_range("4,000 - 11,000") == (4000.0, 11000.0)
    assert parse_reference_range("< 200 mg/dL") == (None, 200.0)
    assert parse_reference_range("> 40 mg/dL") == (40.0, None)
    assert parse_reference_range("Negative") == (None, None)

    corrected = verify_parameter_status(
        {
            "test_name": "Hemoglobin",
            "value": "11.5",
            "unit": "g/dL",
            "ref_range": "13.0 - 17.0",
            "status": "Normal",  # Intentionally wrong to verify deterministic override
            "simple_explanation": "Carries oxygen in blood.",
            "glossary_tip": "Think of oxygen delivery trucks.",
        }
    )
    assert corrected["status"] == "Low"


def test_extract_report_text_digital_pdf():
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Hemoglobin: 14.2 g/dL  Ref: 13.0 - 17.0")
    pdf_bytes = doc.tobytes()
    doc.close()

    extracted = extract_report_text(pdf_bytes, "lab.pdf", "application/pdf")
    assert extracted["source_type"] == "pdf"
    assert extracted["note"] is None
    assert "Hemoglobin: 14.2 g/dL" in extracted["text"]


def test_extract_report_text_blank_pdf_returns_fallback_note():
    doc = pymupdf.open()
    doc.new_page()
    pdf_bytes = doc.tobytes()
    doc.close()

    extracted = extract_report_text(pdf_bytes, "scan.pdf", "application/pdf")
    assert extracted["source_type"] == "pdf"
    assert extracted["text"] == ""
    assert extracted["note"] is not None


def test_extract_report_text_image_returns_fallback_note():
    extracted = extract_report_text(b"fake-image-bytes", "report.png", "image/png")
    assert extracted["source_type"] == "image"
    assert extracted["text"] == ""
    assert extracted["note"] is not None


def test_extract_report_text_rejects_unsupported_file():
    with pytest.raises(ValueError):
        extract_report_text(b"hello", "notes.txt", "text/plain")


def test_upload_endpoint_image_fallback_and_pdf_redaction(monkeypatch):
    import json
    from unittest.mock import MagicMock

    from fastapi.testclient import TestClient
    import main

    client = TestClient(main.app)

    assert client.get("/health").json() == {"status": "ok"}
    assert "http_requests_total" in client.get("/metrics").text

    img_resp = client.post(
        "/upload", files={"file": ("scan.png", b"fake-png", "image/png")}
    )
    assert img_resp.status_code == 200
    img_data = img_resp.json()
    assert img_data["parameters"] == []
    assert img_data["extraction_note"]

    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Patient Name: John Doe  Age: 30  Sex: M\n"
        "Email: john@example.com\n"
        "Hemoglobin: 11.2 g/dL  13.0 - 17.0",
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    mock_payload = {
        "report_type": "CBC",
        "report_date": "2026-12-23",
        "parameters": [
            {
                "test_name": "Hemoglobin",
                "value": "11.2",
                "unit": "g/dL",
                "ref_range": "13.0 - 17.0",
                "status": "Normal",  # Should be overridden to Low
                "simple_explanation": "Carries oxygen in your blood.",
                "glossary_tip": "Think of tiny oxygen delivery trucks.",
            }
        ],
        "summary": ["Hemoglobin is listed slightly below the lab range."],
    }

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(message=MagicMock(content=json.dumps(mock_payload)))
    ]
    mock_groq_client = MagicMock()
    mock_groq_client.chat.completions.create.return_value = mock_completion

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq_client)

    pdf_resp = client.post(
        "/upload", files={"file": ("cbc.pdf", pdf_bytes, "application/pdf")}
    )
    assert pdf_resp.status_code == 200
    pdf_data = pdf_resp.json()
    assert pdf_data["report_type"] == "CBC"
    assert pdf_data["parameters"][0]["status"] == "Low"
    assert pdf_data["pii_redacted"] is True
    assert any("healthcare professional" in b.lower() for b in pdf_data["summary"])

    sent_prompt = mock_groq_client.chat.completions.create.call_args.kwargs["messages"][1]["content"]
    assert "John Doe" not in sent_prompt
    assert "john@example.com" not in sent_prompt
    assert "Age: 30" in sent_prompt
    assert "Hemoglobin: 11.2 g/dL" in sent_prompt

