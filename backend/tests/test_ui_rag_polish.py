import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db
import main
import rag


@pytest.fixture(autouse=True)
def reset_state():
    db.reset_store(force_memory=True)
    rag.reset_stores()
    yield
    db.reset_store(force_memory=True)
    rag.reset_stores()


def test_rag_knowledge_base_has_trusted_publishers_and_urls():
    publishers = {entry.get("publisher") for entry in rag.MEDICAL_KNOWLEDGE_BASE}
    assert {"MedlinePlus", "NIH", "WHO"}.issubset(publishers)
    for entry in rag.MEDICAL_KNOWLEDGE_BASE:
        assert entry["url"].startswith("https://")
        assert entry["title"]


def test_chat_returns_source_details_with_urls(monkeypatch):
    monkeypatch.setattr(main, "retrieve_context", lambda *args, **kwargs: [])
    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content="Hemoglobin carries oxygen in your red blood cells. Consult your doctor."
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
        json={"question": "What is hemoglobin and anaemia?", "language": "en"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["sources"]
    assert data["source_details"]
    assert any(
        d["publisher"] in {"MedlinePlus", "WHO"} and d["url"].startswith("https://")
        for d in data["source_details"]
    )


def test_translate_messages_endpoint_redacts_pii(monkeypatch):
    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps({"messages": ["హీమోగ్లోబిన్ ఆక్సిజన్‌ను తీసుకువెళ్తుంది."]})
            )
        )
    ]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    client = TestClient(main.app)
    resp = client.post(
        "/translate-messages",
        json={
            "messages": ["Call 9876543210. Hemoglobin carries oxygen."],
            "target_language": "te",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["target_language"] == "te"
    assert "హీమోగ్లోబిన్" in resp.json()["messages"][0]
    sent = mock_groq.chat.completions.create.call_args.kwargs["messages"][1]["content"]
    assert "9876543210" not in sent


def test_seed_demo_reports_creates_comparable_reports():
    client = TestClient(main.app)
    reg = client.post(
        "/auth/register",
        json={"email": "demo@example.com", "password": "password123", "name": "Reviewer"},
    ).json()
    headers = {"Authorization": f"Bearer {reg['token']}"}
    pid = reg["profiles"][0]["id"]

    seeded = client.post(f"/reports/demo?profile_id={pid}", headers=headers)
    assert seeded.status_code == 201
    reports = seeded.json()["reports"]
    assert len(reports) == 2

    compared = client.get(
        f"/reports/compare?profile_id={pid}&test_name=Hemoglobin",
        headers=headers,
    )
    assert compared.status_code == 200
    pts = compared.json()["points"]
    assert [p["date"] for p in pts] == ["2026-06-15", "2026-12-20"]
    assert [p["value"] for p in pts] == [11.4, 13.6]
