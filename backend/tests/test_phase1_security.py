import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

import numpy as np
import pymupdf
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import analyzer
import db
import main
import pii
import rag


class _DummyEmbedder:
    def encode(self, texts, show_progress_bar=False):
        return np.ones((len(texts), 4), dtype=np.float32)


@pytest.fixture(autouse=True)
def reset_state(monkeypatch):
    db.reset_store(force_memory=True)
    rag.reset_stores()
    monkeypatch.setattr(rag, "_get_embedding_model", lambda: _DummyEmbedder())
    yield
    db.reset_store(force_memory=True)
    rag.reset_stores()


def test_expanded_pii_redaction_preserves_clinical_values():
    raw = "\n".join(
        [
            "Patient: Sita Devi    Age: 58 Yrs    Sex: Female",
            "DOB: 14/05/1968    Report Date: 23/12/2026",
            "Referred By: Dr. Anand Rao",
            "Address: Flat 201, Sunrise Apartments",
            "  Madhapur Road, Hyderabad 500081",
            "Hemoglobin: 12.1 g/dL (12.0 - 15.5)",
            "Aadhaar: 1234 5678 9012",
            "Barcode: BC-882910",
            "Mob: +91 98765 43210",
            "Email: sita@example.com",
        ]
    )

    masked = pii.redact_pii(raw)
    assert "Sita Devi" not in masked
    assert "[PATIENT_NAME]" in masked
    assert "Age: 58 Yrs" in masked
    assert "Sex: Female" in masked
    assert "14/05/1968" not in masked
    assert "[DOB]" in masked
    assert "Report Date: 23/12/2026" in masked
    assert "Anand Rao" not in masked
    assert "[DOCTOR_NAME]" in masked
    assert "Sunrise Apartments" not in masked
    assert "Madhapur Road" not in masked
    assert "500081" not in masked
    assert "1234 5678 9012" not in masked
    assert "[ID_NUMBER]" in masked
    assert "BC-882910" not in masked
    assert "[LAB_ID]" in masked
    assert "98765 43210" not in masked
    assert "[PHONE]" in masked
    assert "sita@example.com" not in masked
    assert "[EMAIL]" in masked
    # Lab line directly after multiline address MUST be preserved
    assert "Hemoglobin: 12.1 g/dL (12.0 - 15.5)" in masked


def test_legacy_review_status_normalized_to_needs_verification():
    param = analyzer.verify_parameter_status(
        {
            "test_name": "ANA Screen",
            "value": "Borderline",
            "unit": "",
            "ref_range": "",
            "status": "Review",
        }
    )
    assert param["status"] == "Needs Verification"


def test_chat_redacts_pii_for_groq_and_langfuse(monkeypatch):
    captured_langfuse: list[dict] = []

    monkeypatch.setattr(
        main,
        "_log_langfuse_generation",
        lambda **kwargs: captured_langfuse.append(kwargs),
    )

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content="Contact note test@example.com or 9876543210 is masked. Consult your doctor."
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
            "question": "My email is private@example.com and phone is +91 98765 43210. What is Hemoglobin?",
            "language": "en",
            "history": [
                {"role": "user", "content": "Patient Name: Secret Person"}
            ],
        },
    )

    assert resp.status_code == 200
    data = resp.json()
    assert "test@example.com" not in data["answer"]
    assert "9876543210" not in data["answer"]

    sent_messages = mock_groq.chat.completions.create.call_args.kwargs["messages"]
    combined_sent = json.dumps(sent_messages)
    assert "private@example.com" not in combined_sent
    assert "98765 43210" not in combined_sent
    assert "Secret Person" not in combined_sent

    assert len(captured_langfuse) == 1
    lf_dump = json.dumps(captured_langfuse[0])
    assert "private@example.com" not in lf_dump
    assert "98765 43210" not in lf_dump
    assert "test@example.com" not in lf_dump


def test_chat_ownership_enforcement_and_faiss_eviction_on_delete(monkeypatch):
    client = TestClient(main.app)
    user_a = client.post(
        "/auth/register",
        json={"email": "a@example.com", "password": "password123", "name": "Alice"},
    ).json()
    user_b = client.post(
        "/auth/register",
        json={"email": "b@example.com", "password": "password123", "name": "Bob"},
    ).json()

    headers_a = {"Authorization": f"Bearer {user_a['token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['token']}"}
    profile_a = user_a["profiles"][0]["id"]

    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Hemoglobin: 13.8 g/dL (13.0 - 17.0)")
    pdf_bytes = doc.tobytes()
    doc.close()

    mock_upload = MagicMock()
    mock_upload.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "report_type": "CBC",
                        "report_date": "2026-12-23",
                        "parameters": [],
                        "summary": ["Summary.", "Consult a doctor."],
                    }
                )
            )
        )
    ]
    mock_chat = MagicMock()
    mock_chat.choices = [MagicMock(message=MagicMock(content="Educational reply."))]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.side_effect = [mock_upload, mock_chat]

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    up = client.post(
        "/upload",
        data={"profile_id": profile_a},
        files={"file": ("a.pdf", pdf_bytes, "application/pdf")},
        headers=headers_a,
    )
    assert up.status_code == 200
    report_id = up.json()["report_id"]
    assert rag.get_report_index_owner(report_id) == user_a["user"]["id"]

    # Unauthenticated caller blocked
    anon_chat = client.post(
        "/chat", json={"report_id": report_id, "question": "What is Hb?"}
    )
    assert anon_chat.status_code == 403

    # Different authenticated user blocked
    bob_chat = client.post(
        "/chat",
        json={"report_id": report_id, "question": "What is Hb?"},
        headers=headers_b,
    )
    assert bob_chat.status_code == 403

    # Owner allowed
    alice_chat = client.post(
        "/chat",
        json={"report_id": report_id, "question": "What is Hb?"},
        headers=headers_a,
    )
    assert alice_chat.status_code == 200

    # Deleting report evicts its FAISS index
    deleted = client.delete(f"/reports/{report_id}", headers=headers_a)
    assert deleted.status_code == 200
    assert rag.get_report_index_owner(report_id) is None


def test_compare_sorts_non_iso_dates_chronologically():
    client = TestClient(main.app)
    reg = client.post(
        "/auth/register",
        json={"email": "dates@example.com", "password": "password123", "name": "Ravi"},
    ).json()
    headers = {"Authorization": f"Bearer {reg['token']}"}
    pid = reg["profiles"][0]["id"]
    uid = reg["user"]["id"]

    for rdate, val in [
        ("23/12/2026", "14.1"),
        ("Dec 2025", "11.8"),
        ("05/01/2026", "12.6"),
    ]:
        db.save_report(
            uid,
            pid,
            {
                "report_type": "CBC",
                "report_date": rdate,
                "parameters": [
                    {
                        "test_name": "Hemoglobin",
                        "value": val,
                        "unit": "g/dL",
                        "ref_range": "13.0 - 17.0",
                        "status": "Normal",
                    }
                ],
            },
        )

    resp = client.get(
        f"/reports/compare?profile_id={pid}&test_name=Hemoglobin", headers=headers
    )
    assert resp.status_code == 200
    dates = [p["date"] for p in resp.json()["points"]]
    assert dates == ["Dec 2025", "05/01/2026", "23/12/2026"]


def test_transcribe_endpoint_redacts_pii(monkeypatch):
    mock_tx = MagicMock()
    mock_tx.text = "My phone is 9876543210, explain TSH please"
    mock_groq = MagicMock()
    mock_groq.audio.transcriptions.create.return_value = mock_tx

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    client = TestClient(main.app)
    resp = client.post(
        "/transcribe",
        files={"file": ("voice.webm", b"fake-audio-bytes", "audio/webm")},
    )
    assert resp.status_code == 200
    text = resp.json()["text"]
    assert "9876543210" not in text
    assert "[PHONE]" in text
    assert "explain TSH" in text


def test_production_env_fails_closed_for_jwt_and_mongo(monkeypatch):
    monkeypatch.setenv("ENV", "production")
    monkeypatch.delenv("JWT_SECRET", raising=False)
    monkeypatch.delenv("MONGODB_URI", raising=False)
    db.reset_store(force_memory=False)

    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        db._get_jwt_secret()

    with pytest.raises(RuntimeError, match="MONGODB_URI"):
        db._get_db()


def test_parse_allowed_origins_supports_multiple_urls_and_strips_slashes():
    origins = main._parse_allowed_origins(
        "https://medexplain.vercel.app/, https://preview.vercel.app , http://localhost:5173/"
    )
    assert origins == [
        "https://medexplain.vercel.app",
        "https://preview.vercel.app",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]


def test_classroom_rate_limiter_allows_shared_ip_and_blocks_abuse(monkeypatch):
    main.reset_rate_limits()
    assert main.AUTH_RATE_LIMIT_PER_MIN >= 200
    assert main.CHAT_RATE_LIMIT_PER_MIN >= 200
    assert main.TRANSCRIBE_RATE_LIMIT_PER_MIN >= 120

    client = TestClient(main.app)
    headers = {"X-Forwarded-For": "203.0.113.10"}

    # Simulate 55 students on shared college Wi-Fi hitting /health and /auth/login
    for _ in range(55):
        r = client.get("/health", headers=headers)
        assert r.status_code == 200
        assert r.json() == {"status": "ok"}

    monkeypatch.setenv("AUTH_RATE_LIMIT_PER_MIN", "3")
    main.reset_rate_limits()
    for _ in range(3):
        resp = client.post(
            "/auth/login",
            json={"email": "nobody@example.com", "password": "wrong"},
            headers=headers,
        )
        assert resp.status_code == 401
    blocked = client.post(
        "/auth/login",
        json={"email": "nobody@example.com", "password": "wrong"},
        headers=headers,
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
    main.reset_rate_limits()


def test_rag_low_memory_mode_skips_embeddings_and_uses_keyword_retrieval(monkeypatch):
    import rag

    rag.reset_stores()
    monkeypatch.setenv("RENDER", "true")

    def _boom():
        raise AssertionError("Embeddings must not load on Render Free 512 MB tier")

    monkeypatch.setattr(rag, "_get_embedding_model", _boom)
    monkeypatch.setattr(rag, "_get_faiss", _boom)

    count = rag.index_report(
        "render-mem-test",
        "Hemoglobin 11.4 g/dL (Ref 13.0 - 17.0)",
        owner_id="user-1",
    )
    assert count == 1
    assert rag.get_report_index_owner("render-mem-test") == "user-1"

    hits = rag.retrieve_context("Hemoglobin", report_id="render-mem-test", top_k=3)
    assert any("Uploaded Report" in h["source"] for h in hits)
    assert any("MedlinePlus" in h["source"] for h in hits)
    rag.remove_report_index("render-mem-test")
