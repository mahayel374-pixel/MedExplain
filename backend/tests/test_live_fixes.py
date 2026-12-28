import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import analyzer
import main


class _NotFoundError(Exception):
    pass


def test_groq_vision_falls_back_on_not_found_and_uses_qwen_default(monkeypatch):
    assert analyzer.DEFAULT_GROQ_VISION_MODEL == "qwen/qwen3.8-27b"

    tried_models: list[str] = []

    def fake_create(model, messages, temperature=0.0):
        tried_models.append(model)
        if model == "dead/old-model":
            raise _NotFoundError("model_not_found: dead/old-model")
        return MagicMock(
            choices=[MagicMock(message=MagicMock(content="Hemoglobin: 13.2 g/dL"))]
        )

    fake_client = MagicMock()
    fake_client.chat.completions.create.side_effect = fake_create

    monkeypatch.setattr("groq.Groq", lambda api_key: fake_client)

    text = analyzer.extract_text_with_groq_vision(
        b"img-bytes",
        "image/jpeg",
        api_key="test-key",
        model="dead/old-model",
    )
    assert "Hemoglobin: 13.2 g/dL" in text
    assert tried_models == ["dead/old-model", "qwen/qwen3.8-27b"]


def test_groq_vision_auto_discovers_model_from_list(monkeypatch):
    fake_client = MagicMock()

    def fake_create(model, messages, temperature=0.0):
        if model == "future/qwen-vision-preview":
            return MagicMock(
                choices=[MagicMock(message=MagicMock(content="TSH: 2.1 uIU/mL"))]
            )
        raise _NotFoundError(f"model_not_found: {model}")

    fake_client.chat.completions.create.side_effect = fake_create
    fake_client.models.list.return_value = MagicMock(
        data=[MagicMock(id="future/qwen-vision-preview")]
    )
    monkeypatch.setattr("groq.Groq", lambda api_key: fake_client)

    text = analyzer.extract_text_with_groq_vision(
        b"img-bytes",
        "image/png",
        api_key="test-key",
        model="stale/model",
    )
    assert text == "TSH: 2.1 uIU/mL"


def test_translate_includes_extraction_note(monkeypatch):
    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "report_type": "సీబీసీ (CBC)",
                        "summary": ["సారాంశం బుల్లెట్"],
                        "parameters": [],
                        "doctor_questions": ["డాక్టర్‌ను అడిగే ప్రశ్న"],
                        "trend_note": None,
                        "extraction_note": "ఈ టెక్స్ట్ Groq Vision OCR ద్వారా తీయబడింది.",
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
            "summary": ["Summary bullet"],
            "doctor_questions": ["Question for doctor"],
            "extraction_note": "Text was extracted using Groq Vision OCR.",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["extraction_note"] == "ఈ టెక్స్ట్ Groq Vision OCR ద్వారా తీయబడింది."
    assert data["doctor_questions"] == ["డాక్టర్‌ను అడిగే ప్రశ్న"]


def test_landing_page_has_no_chatgpt_mentions():
    landing = (REPO_ROOT / "frontend" / "src" / "pages" / "LandingPage.jsx").read_text(
        encoding="utf-8"
    )
    i18n = (REPO_ROOT / "frontend" / "src" / "utils" / "i18n.js").read_text(
        encoding="utf-8"
    )
    assert "chatgpt" not in landing.lower()
    assert "chatgpt" not in i18n.lower()
    assert "Why MedExplain?" in i18n
    assert "Generic AI Tools" in i18n


def test_chat_prompts_are_natural_and_spelling_tolerant():
    for prompt in (main.CHAT_SYSTEM_PROMPT_EN, main.CHAT_SYSTEM_PROMPT_TE):
        lower = prompt.lower()
        assert "typos" in lower
        assert "naturally and conversationally" in lower
        assert "no forced headings" in lower
        assert "medlineplus/nih/who" in lower
        assert "never diagnose" in lower
        assert "only when relevant" in lower
    assert "What is happening overall" not in main.CHAT_SYSTEM_PROMPT_EN
    assert "మొత్తం సారాంశం" not in main.CHAT_SYSTEM_PROMPT_TE
    assert "తెలుగు" in main.CHAT_SYSTEM_PROMPT_TE
