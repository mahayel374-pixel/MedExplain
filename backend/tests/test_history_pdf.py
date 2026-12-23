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

import db
import main


@pytest.fixture(autouse=True)
def clean_memory_db():
    db.reset_store(force_memory=True)
    yield
    db.reset_store(force_memory=True)


def test_register_login_and_subprofiles():
    client = TestClient(main.app)

    reg = client.post(
        "/auth/register",
        json={"email": "patient@example.com", "password": "securepassword", "name": "Priya"},
    )
    assert reg.status_code == 200
    reg_data = reg.json()
    assert reg_data["token"]
    assert reg_data["user"]["email"] == "patient@example.com"
    assert [p["name"] for p in reg_data["profiles"]] == ["Self"]

    # Duplicate registration returns 409
    dup = client.post(
        "/auth/register",
        json={"email": "patient@example.com", "password": "securepassword", "name": "Priya"},
    )
    assert dup.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/auth/login",
        json={"email": "patient@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/auth/login",
        json={"email": "patient@example.com", "password": "securepassword"},
    )
    assert login.status_code == 200
    token = login.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = client.post(
        "/profiles",
        json={"name": "Amma", "relation": "Mother"},
        headers=headers,
    )
    assert created.status_code == 201
    assert created.json()["profile"]["name"] == "Amma"

    profiles = client.get("/profiles", headers=headers)
    assert profiles.status_code == 200
    assert [p["name"] for p in profiles.json()["profiles"]] == ["Self", "Amma"]


def test_report_save_list_compare_and_delete(monkeypatch):
    client = TestClient(main.app)
    reg = client.post(
        "/auth/register",
        json={"email": "family@example.com", "password": "password123", "name": "Ravi"},
    ).json()
    headers = {"Authorization": f"Bearer {reg['token']}"}
    self_profile_id = reg["profiles"][0]["id"]

    # Prepare two synthetic PDFs
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Hemoglobin: 11.4 g/dL (13.0 - 17.0)")
    pdf_bytes = doc.tobytes()
    doc.close()

    responses = [
        {
            "report_type": "CBC",
            "report_date": "2026-06-10",
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "value": "11.4",
                    "unit": "g/dL",
                    "ref_range": "13.0 - 17.0",
                    "status": "Low",
                    "simple_explanation": "Carries oxygen.",
                    "glossary_tip": "Oxygen carrier.",
                }
            ],
            "summary": ["Earlier report.", "Consult a doctor."],
        },
        {
            "report_type": "CBC",
            "report_date": "2026-12-10",
            "parameters": [
                {
                    "test_name": "Hemoglobin",
                    "value": "13.5",
                    "unit": "g/dL",
                    "ref_range": "13.0 - 17.5",
                    "status": "Normal",
                    "simple_explanation": "Carries oxygen.",
                    "glossary_tip": "Oxygen carrier.",
                }
            ],
            "summary": ["Recent report.", "Consult a doctor."],
        },
    ]

    mock_groq = MagicMock()
    mock_groq.chat.completions.create.side_effect = [
        MagicMock(choices=[MagicMock(message=MagicMock(content=json.dumps(r)))])
        for r in responses
    ]

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(main, "Groq", lambda api_key: mock_groq)
    monkeypatch.setattr(main, "index_report", lambda report_id, text, owner_id=None: 0)

    up1 = client.post(
        "/upload",
        data={"profile_id": self_profile_id},
        files={"file": ("jun.pdf", pdf_bytes, "application/pdf")},
        headers=headers,
    )
    up2 = client.post(
        "/upload",
        data={"profile_id": self_profile_id},
        files={"file": ("dec.pdf", pdf_bytes, "application/pdf")},
        headers=headers,
    )
    assert up1.status_code == 200 and up1.json()["saved"] is True
    assert up2.status_code == 200 and up2.json()["saved"] is True

    listed = client.get(f"/reports?profile_id={self_profile_id}", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()["reports"]) == 2

    compared = client.get(
        f"/reports/compare?profile_id={self_profile_id}&test_name=hemoglobin",
        headers=headers,
    )
    assert compared.status_code == 200
    comp_data = compared.json()
    assert [p["date"] for p in comp_data["points"]] == ["2026-06-10", "2026-12-10"]
    assert [p["value"] for p in comp_data["points"]] == [11.4, 13.5]
    assert comp_data["units_differ"] is False
    assert comp_data["ranges_differ"] is True
    assert comp_data["comparison_note"]

    del_id = up1.json()["report_id"]
    deleted = client.delete(f"/reports/{del_id}", headers=headers)
    assert deleted.status_code == 200 and deleted.json()["deleted"] is True

    after_delete = client.get(f"/reports?profile_id={self_profile_id}", headers=headers)
    assert len(after_delete.json()["reports"]) == 1


def test_export_pdf_returns_valid_pdf_bytes():
    client = TestClient(main.app)
    resp = client.post(
        "/export-pdf",
        json={
            "report": {
                "report_type": "Lipid Profile",
                "report_date": "2026-12-23",
                "parameters": [
                    {
                        "test_name": "LDL Cholesterol",
                        "value": "148",
                        "unit": "mg/dL",
                        "ref_range": "< 100",
                        "status": "High",
                    },
                    {
                        "test_name": "HDL Cholesterol",
                        "value": "52",
                        "unit": "mg/dL",
                        "ref_range": "> 40",
                        "status": "Normal",
                    },
                ],
                "summary": [
                    "LDL is above the listed lab threshold.",
                    "HDL is within the listed lab range.",
                    "Please consult a qualified healthcare professional.",
                ],
            },
            "trend_note": "LDL increased from 132 to 148 mg/dL since June 2026.",
            "doctor_questions": [
                "How should I interpret this LDL trend alongside my overall risk?",
            ],
        },
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("application/pdf")
    assert resp.content.startswith(b"%PDF")
