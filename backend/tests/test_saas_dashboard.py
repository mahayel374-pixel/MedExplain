import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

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


def test_register_with_preferred_language_and_update_me_strips_phone():
    client = TestClient(main.app)
    reg = client.post(
        "/auth/register",
        json={
            "email": "saas@example.com",
            "password": "password123",
            "name": "Ananya",
            "preferred_language": "hi",
        },
    )
    assert reg.status_code == 200
    data = reg.json()
    assert data["user"]["preferred_language"] == "hi"
    assert "phone" not in data["user"]

    headers = {"Authorization": f"Bearer {data['token']}"}
    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "saas@example.com"

    upd = client.patch(
        "/auth/me",
        json={
            "city": "Hyderabad",
            "country": "India",
            "gender": "Female",
            "dob": "1995-04-12",
            "preferred_language": "te",
            "settings": {
                "medicine_reminders": True,
                "phone": "9999999999",
                "mobile_number": "8888888888",
            },
        },
        headers=headers,
    )
    assert upd.status_code == 200
    updated_user = upd.json()["user"]
    assert updated_user["city"] == "Hyderabad"
    assert updated_user["preferred_language"] == "te"
    assert updated_user["settings"]["medicine_reminders"] is True
    assert "phone" not in updated_user["settings"]
    assert "mobile_number" not in updated_user["settings"]


def test_delete_profile_cascades_and_blocks_last_profile():
    client = TestClient(main.app)
    reg = client.post(
        "/auth/register",
        json={"email": "fam@example.com", "password": "password123", "name": "Kiran"},
    ).json()
    headers = {"Authorization": f"Bearer {reg['token']}"}
    self_id = reg["profiles"][0]["id"]

    # Cannot delete the only profile
    only_del = client.delete(f"/profiles/{self_id}", headers=headers)
    assert only_del.status_code == 400

    # Create a second profile and save a report under it
    amma = client.post(
        "/profiles",
        json={"name": "Amma", "relation": "Mother"},
        headers=headers,
    ).json()["profile"]
    db.save_report(
        reg["user"]["id"],
        amma["id"],
        {"report_id": "amma-rep-1", "report_type": "CBC", "parameters": []},
    )

    deleted = client.delete(f"/profiles/{amma['id']}", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted_reports"] == 1
    assert [p["id"] for p in client.get("/profiles", headers=headers).json()["profiles"]] == [self_id]


def test_supported_languages_include_all_eight():
    expected = {"en", "te", "hi", "ta", "kn", "ml", "mr", "ur"}
    assert expected.issubset(set(main.SUPPORTED_LANGUAGES.keys()))
    for code in expected:
        assert main._normalize_lang(code) == code
        assert main._chat_system_prompt(code)
