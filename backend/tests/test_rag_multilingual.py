import io
import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pymupdf
import numpy as np
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main
import rag
from prescription import decode_prescription_shorthand


class FakeEmbeddingModel:
    """Deterministic lightweight bag-of-keywords embedder for offline FAISS tests."""

    KEYWORDS = [
        "hemoglobin",
        "oxygen",
        "wbc",
        "platelets",
        "glucose",
        "hba1c",
        "cholesterol",
        "ldl",
        "hdl",
        "triglycerides",
        "tsh",
        "thyroid",
        "creatinine",
        "kidney",
        "vitamin",
        "prescription",
        "twice",
        "meals",
        "bedtime",
        "11.2",
        "13.0",
    ]

    def encode(self, texts, show_progress_bar=False):
        vectors = []
        for text in texts:
            lower = text.lower()
            vec = np.zeros(len(self.KEYWORDS) + 1, dtype=np.float32)
            for idx, kw in enumerate(self.KEYWORDS):
                if kw in lower:
                    vec[idx] = 1.0
            if np.linalg.norm(vec) == 0:
                vec[-1] = 1.0
            vectors.append(vec)
        return np.vstack(vectors)


@pytest.fixture(autouse=True)
def clean_rag(monkeypatch):
    rag.reset_stores()
    monkeypatch.setattr(rag, "_get_embedding_model", lambda: FakeEmbeddingModel())
    yield
    rag.reset_stores()


def test_decode_prescription_shorthand_extracts_codes_en_and_te():
    text = "Tab Paracetamol 500mg BD PC\nCap Vitamin D3 OD\nTab Cetirizine HS SOS\nRepeated BD again\nnormal word acid"
    decoded = decode_prescription_shorthand(text)
    codes = [item["code"] for item in decoded]

    assert codes == ["BD", "PC", "OD", "HS", "SOS"]
    by_code = {item["code"]: item for item in decoded}
    assert "Twice daily" in by_code["BD"]["meaning_en"]
    assert "రోజుకు రెండుసార్లు" in by_code["BD"]["meaning_te"]
    assert "After meals" in by_code["PC"]["meaning_en"]
    assert "never change your dose" in by_code["OD"]["note"].lower()


def test_decode_prescription_shorthand_supports_dotted_codes():
    decoded = decode_prescription_shorthand("Take syrup 5ml T.I.D. A.C. and Q.I.D.")
    assert [item["code"] for item in decoded] == ["TID", "AC", "QID"]


def test_rag_knowledge_base_contains_required_terms():
    sources = " ".join(item["source"] for item in rag.MEDICAL_KNOWLEDGE_BASE)
    for term in [
        "Hemoglobin",
        "WBC",
        "Platelets",
        "RBC",
        "Fasting Glucose",
        "HbA1c",
        "Total Cholesterol",
        "LDL",
        "HDL",
        "Triglycerides",
        "TSH",
        "T3",
        "T4",
        "Creatinine",
        "Urea",
        "SGPT/ALT",
        "SGOT/AST",
        "Vitamin D",
        "Vitamin B12",
        "OD",
        "BD",
        "TID",
        "QID",
        "AC",
        "PC",
        "HS",
        "SOS",
    ]:
        assert term in sources


def test_rag_indexes_report_and_retrieves_glossary_and_report_chunks():
    chunk_count = rag.index_report(
        "rep-1",
        "Lab Result: Hemoglobin 11.2 g/dL, Reference Range 13.0 - 17.0 g/dL",
    )
    assert chunk_count == 1

    results = rag.retrieve_context("hemoglobin 11.2 oxygen", report_id="rep-1", top_k=3)
    assert len(results) == 3
    returned_sources = [r["source"] for r in results]
    assert any("Uploaded Report" in s for s in returned_sources)
    assert any("Hemoglobin" in s for s in returned_sources)


def test_chat_endpoint_returns_answer_sources_and_language(monkeypatch):
    rag.index_report("rep-chat", "Hemoglobin 11.2 g/dL (Ref 13.0 - 17.0)")

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content="హీమోగ్లోబిన్ రక్తంలో ఆక్సిజన్‌ను తీసుకువెళ్తుంది. దయచేసి మీ వైద్యుడిని సంప్రదించండి."
            )
        )
    ]
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.delenv("LANGFUSE_PUBLIC_KEY", raising=False)
    monkeypatch.delenv("LANGFUSE_SECRET_KEY", raising=False)
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)

    client = TestClient(main.app)
    resp = client.post(
        "/chat",
        json={
            "report_id": "rep-chat",
            "question": "What does hemoglobin 11.2 mean?",
            "language": "te",
            "history": [{"role": "user", "content": "Hello"}],
        },
    )

    assert resp.status_code == 200
    data = resp.json()
    assert data["language"] == "te"
    assert "హీమోగ్లోబిన్" in data["answer"]
    assert isinstance(data["sources"], list)
    assert len(data["sources"]) > 0


def test_upload_returns_report_id_and_prescription_codes(monkeypatch):
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Hemoglobin: 14.0 g/dL (13.0 - 17.0)\nAdvice: Tab Iron OD PC",
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "report_type": "CBC",
                        "report_date": "2026-12-23",
                        "parameters": [],
                        "summary": ["Summary point.", "Consult a doctor."],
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
        "/upload", files={"file": ("rx.pdf", pdf_bytes, "application/pdf")}
    )

    assert resp.status_code == 200
    data = resp.json()
    assert data["report_id"]
    assert data["rag_indexed"] is True
    assert [c["code"] for c in data["prescription_codes"]] == ["OD", "PC"]


def test_speak_endpoint_streams_audio_mpeg(monkeypatch):
    class FakeTTS:
        def __init__(self, text, lang):
            assert text == "Hello patient"
            assert lang == "en"

        def write_to_fp(self, fp: io.BytesIO):
            fp.write(b"ID3FAKE-MP3-DATA")

    monkeypatch.setattr(main, "gTTS", FakeTTS)

    client = TestClient(main.app)
    resp = client.post("/speak", json={"text": "Hello patient", "language": "en"})
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("audio/mpeg")
    assert resp.content.startswith(b"ID3")


def test_speak_endpoint_handles_empty_text():
    client = TestClient(main.app)
    resp = client.post("/speak", json={"text": "   ", "language": "en"})
    assert resp.status_code == 400
