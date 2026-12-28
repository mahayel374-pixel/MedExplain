import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main
import rag


def test_metrics_endpoint_exposes_prometheus_format_and_bypasses_rate_limit():
    client = TestClient(main.app)
    for _ in range(5):
        resp = client.get("/metrics")
        assert resp.status_code == 200
        assert "text/plain" in resp.headers.get("content-type", "")

    body = resp.text
    assert "http_requests_total" in body
    assert "http_request_duration_seconds" in body
    assert "medexplain_questions_total" in body
    assert "medexplain_rag_retrieval_seconds" in body
    assert "medexplain_rag_chunks_retrieved" in body
    assert "medexplain_llm_tokens_total" in body


def test_chat_updates_question_rag_and_llm_token_metrics(monkeypatch):
    main.reset_rate_limits()
    rag.reset_stores()

    before_q = main.MEDEXPLAIN_QUESTIONS_TOTAL._value.get()
    before_prompt = main.MEDEXPLAIN_LLM_TOKENS_TOTAL.labels(type="prompt")._value.get()
    before_comp = main.MEDEXPLAIN_LLM_TOKENS_TOTAL.labels(type="completion")._value.get()
    before_rag_cnt = main.MEDEXPLAIN_RAG_CHUNKS_RETRIEVED._sum.get()

    mock_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="Hemoglobin carries oxygen."))],
        usage=SimpleNamespace(prompt_tokens=120, completion_tokens=35),
    )
    mock_groq = MagicMock()
    mock_groq.chat.completions.create.return_value = mock_completion

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)
    monkeypatch.setattr(
        main,
        "retrieve_context",
        lambda q, report_id=None, top_k=3: [
            {
                "text": "Hemoglobin carries oxygen.",
                "source": "MedlinePlus: Hemoglobin Test",
                "publisher": "MedlinePlus",
                "title": "Hemoglobin Test",
                "url": "https://medlineplus.gov/lab-tests/hemoglobin-test/",
                "score": 0.9,
            }
        ],
    )

    client = TestClient(main.app)
    resp = client.post("/chat", json={"question": "What is hemoglobin?", "language": "en"})
    assert resp.status_code == 200

    assert main.MEDEXPLAIN_QUESTIONS_TOTAL._value.get() == before_q + 1
    assert main.MEDEXPLAIN_LLM_TOKENS_TOTAL.labels(type="prompt")._value.get() == before_prompt + 120
    assert main.MEDEXPLAIN_LLM_TOKENS_TOTAL.labels(type="completion")._value.get() == before_comp + 35
    assert main.MEDEXPLAIN_RAG_CHUNKS_RETRIEVED._sum.get() == before_rag_cnt + 1

    metrics_text = client.get("/metrics").text
    assert 'medexplain_llm_tokens_total{type="prompt"}' in metrics_text
    assert 'medexplain_llm_tokens_total{type="completion"}' in metrics_text
    assert 'path="/chat"' in metrics_text


def test_metrics_endpoint_enforces_basic_auth_when_configured(monkeypatch):
    import base64

    monkeypatch.setenv("METRICS_USER", "grafana")
    monkeypatch.setenv("METRICS_PASSWORD", "super-secret-pass")

    client = TestClient(main.app)

    # 1. Missing credentials -> 401 with WWW-Authenticate: Basic header
    unauth = client.get("/metrics")
    assert unauth.status_code == 401
    assert unauth.headers.get("www-authenticate", "").startswith("Basic")

    # 2. Wrong credentials -> 401
    bad_token = base64.b64encode(b"grafana:wrong").decode("ascii")
    wrong = client.get("/metrics", headers={"Authorization": f"Basic {bad_token}"})
    assert wrong.status_code == 401
    assert wrong.headers.get("www-authenticate", "").startswith("Basic")

    # 3. Valid credentials -> 200 with Prometheus metrics
    good_token = base64.b64encode(b"grafana:super-secret-pass").decode("ascii")
    ok = client.get("/metrics", headers={"Authorization": f"Basic {good_token}"})
    assert ok.status_code == 200
    assert "http_requests_total" in ok.text
    assert "medexplain_llm_tokens_total" in ok.text
