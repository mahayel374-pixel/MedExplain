import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pymupdf
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import analyzer
import db
import main
import rag


@pytest.fixture(autouse=True)
def clean_state():
    db.reset_store(force_memory=True)
    rag.reset_stores()
    yield
    db.reset_store(force_memory=True)
    rag.reset_stores()


def test_upload_image_uses_groq_vision_ocr_and_redacts_pii(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(
        analyzer,
        "extract_text_with_groq_vision",
        lambda image_bytes, mime_type="image/png", api_key=None, model=None: (
            "Patient Name: Test Secret\nHemoglobin: 11.1 g/dL  13.0 - 17.0"
        ),
    )

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "report_type": "CBC",
                        "report_date": "2026-12-23",
                        "parameters": [
                            {
                                "test_name": "Hemoglobin",
                                "value": "11.1",
                                "unit": "g/dL",
                                "ref_range": "13.0 - 17.0",
                                "status": "Normal",  # Overridden deterministically to Low
                                "simple_explanation": "Carries oxygen.",
                                "glossary_tip": "Oxygen carrier.",
                            }
                        ],
                        "summary": ["Hemoglobin is below the listed range.", "Consult a doctor."],
                    }
                )
            )
        )
    ]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)
    monkeypatch.setattr(main, "index_report", lambda report_id, text, owner_id=None: 0)

    client = TestClient(main.app)
    resp = client.post(
        "/upload",
        files={"file": ("report.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["ocr_used"] is True
    assert data["source_type"] == "image"
    assert data["parameters"][0]["status"] == "Low"
    sent_prompt = mock_groq.chat.completions.create.call_args.kwargs["messages"][1]["content"]
    assert "Test Secret" not in sent_prompt


def test_scanned_pdf_renders_png_and_runs_groq_vision_ocr(monkeypatch):
    doc = pymupdf.open()
    doc.new_page()  # Blank page (no embedded text)
    pdf_bytes = doc.tobytes()
    doc.close()

    called = {"count": 0}

    def fake_vision(image_bytes, mime_type="image/png", api_key=None, model=None):
        called["count"] += 1
        assert image_bytes.startswith(b"\x89PNG")
        return "TSH: 6.8 uIU/mL  Ref: 0.4 - 4.0"

    monkeypatch.setattr(analyzer, "extract_text_with_groq_vision", fake_vision)
    extracted = analyzer.extract_report_text(
        pdf_bytes,
        "scan.pdf",
        "application/pdf",
        groq_api_key="test-key",
    )
    assert called["count"] == 1
    assert extracted["ocr_used"] is True
    assert "TSH: 6.8" in extracted["text"]


def test_verify_parameters_guest_and_patch_saved_report():
    client = TestClient(main.app)

    guest_resp = client.post(
        "/verify-parameters",
        json={
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "value": "11.5",
                    "unit": "g/dL",
                    "ref_range": "13.0 - 17.0",
                    "status": "Normal",
                },
                {
                    "test_name": "ANA Screen",
                    "value": "Borderline",
                    "unit": "",
                    "ref_range": "",
                    "status": "Review",
                },
            ]
        },
    )
    assert guest_resp.status_code == 200
    params = guest_resp.json()["parameters"]
    assert params[0]["status"] == "Low"
    assert params[1]["status"] == "Needs Verification"

    reg = client.post(
        "/auth/register",
        json={"email": "edit@example.com", "password": "password123", "name": "Priya"},
    ).json()
    other = client.post(
        "/auth/register",
        json={"email": "other@example.com", "password": "password123", "name": "Other"},
    ).json()
    saved = db.save_report(
        reg["user"]["id"],
        reg["profiles"][0]["id"],
        {"report_type": "CBC", "parameters": []},
    )

    # Other user cannot edit
    denied = client.patch(
        f"/reports/{saved['report_id']}",
        json={"parameters": [{"test_name": "WBC", "value": "12500", "unit": "/uL", "ref_range": "4000 - 11000"}]},
        headers={"Authorization": f"Bearer {other['token']}"},
    )
    assert denied.status_code == 404

    # Owner can edit and server re-verifies deterministically
    updated = client.patch(
        f"/reports/{saved['report_id']}",
        json={"parameters": [{"test_name": "WBC", "value": "12500", "unit": "/uL", "ref_range": "4000 - 11000"}]},
        headers={"Authorization": f"Bearer {reg['token']}"},
    )
    assert updated.status_code == 200
    assert updated.json()["manually_verified"] is True
    assert updated.json()["parameters"][0]["status"] == "High"


def test_translate_endpoint_returns_telugu_and_redacts_pii(monkeypatch):
    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "report_type": "సీబీసీ (CBC)",
                        "summary": ["హీమోగ్లోబిన్ రక్తంలో ఆక్సిజన్‌ను తీసుకువెళ్తుంది.", "వైద్యుడిని సంప్రదించండి."],
                        "parameters": [
                            {
                                "test_name": "Hemoglobin",
                                "display_name": "హీమోగ్లోబిన్ (Hemoglobin)",
                                "simple_explanation": "ఇది ఆక్సిజన్‌ను తీసుకువెళ్ళే ప్రోటీన్.",
                                "glossary_tip": "ఆక్సిజన్ డెలివరీ ట్రక్కులాంటిది.",
                            }
                        ],
                        "doctor_questions": ["ఈ ఫలితాన్ని నా ఆరోగ్య పరిస్థితితో ఎలా అర్థం చేసుకోవాలి?"],
                        "trend_note": None,
                    }
                )
            )
        )
    ]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    client = TestClient(main.app)
    resp = client.post(
        "/translate",
        json={
            "target_language": "te",
            "report_type": "CBC",
            "summary": ["Call 9876543210. Hemoglobin carries oxygen."],
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "simple_explanation": "Carries oxygen.",
                    "glossary_tip": "Delivery truck.",
                }
            ],
            "doctor_questions": ["What does this mean?"],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["target_language"] == "te"
    assert "హీమోగ్లోబిన్" in data["parameters"][0]["display_name"]
    sent_payload = mock_groq.chat.completions.create.call_args.kwargs["messages"][1]["content"]
    assert "9876543210" not in sent_payload


def test_chat_uses_glossary_keyword_fallback_and_report_context(monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("offline embeddings")

    monkeypatch.setattr(main, "retrieve_context", boom)
    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content="Hemoglobin carries oxygen in your blood. Consult your doctor."
            )
        )
    ]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    client = TestClient(main.app)
    resp = client.post(
        "/chat",
        json={
            "question": "Explain hemoglobin and creatinine",
            "language": "en",
            "report_context": "Hemoglobin: 11.2 g/dL (Range: 13.0 - 17.0, Status: Low)",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert any("Hemoglobin" in s for s in data["sources"])
    assert "Current Report Context" in data["sources"]
