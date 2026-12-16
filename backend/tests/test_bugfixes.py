"""Regression tests for the bugs found in end-to-end testing (briefing severity, company
file cleanup, unreadable dates, benchmark labelling, services inventory, input validation,
upload error messages, password change, report sections)."""
import io
from datetime import date, timedelta
from pathlib import Path

import pandas as pd
import pdfplumber
import pytest

from app.core.config import settings
from app.ml.preprocessing import clean_dataframe
from app.services.data_processing_service import _friendly_error
from tests.test_decision_features import HEALTHY, seed  # noqa: F401 - seed is a fixture
from tests.test_missing_data import upload_csv

FUTURE = (date.today() + timedelta(days=180)).isoformat()
COMPANY = {"name": "Bug Co", "industry": "Retail", "country": "India", "financial_year": "2026", "business_size": "small"}


def _company(client, headers, **overrides) -> str:
    return client.post("/api/company", json={**COMPANY, **overrides}, headers=headers).json()["id"]


# #1 — briefing severity and wording

def test_all_healthy_briefing_names_no_pressing_issue(client, auth_headers, seed):
    briefing = client.get(f"/api/briefing/{seed(HEALTHY)}", headers=auth_headers).json()
    assert briefing["overall_verdict"] == "Healthy"
    assert "No agent flagged" in briefing["executive_summary"]
    assert "most pressing" not in briefing["executive_summary"]


def test_one_off_track_goal_is_watch_not_urgent(client, auth_headers, seed):
    cid = seed(HEALTHY)
    client.post(f"/api/goals/{cid}", headers=auth_headers,
                json={"label": "10x revenue", "metric": "revenue", "target_value": 10_000_000, "target_date": FUTURE})
    briefing = client.get(f"/api/briefing/{cid}", headers=auth_headers).json()
    goals_agent = next(f for f in briefing["findings"] if f["agent"] == "Goals Agent")
    assert goals_agent["severity"] == "medium"
    assert briefing["overall_verdict"] == "Watch"


# #2 — deleting a company removes its files

def test_deleting_a_company_removes_its_uploaded_files(client, auth_headers):
    cid = _company(client, auth_headers)
    folder = Path(settings.UPLOAD_DIR) / cid  # where upload_service stores this company's files
    folder.mkdir(parents=True)
    (folder / "upload.csv").write_text("date,revenue\n2026-01-01,100\n")
    assert client.delete(f"/api/company/{cid}", headers=auth_headers).status_code == 204
    assert not folder.exists()


# #3 — no readable dates means a failed upload, not an empty "processed" one

def test_file_with_no_readable_dates_fails():
    with pytest.raises(ValueError, match="No rows with a readable date"):
        clean_dataframe(pd.DataFrame({"period": ["soon", "later"], "revenue": [1, 2]}))


# #4 — the benchmark says which industry it used

def test_benchmark_names_the_industry_it_compared_with(client, auth_headers, tmp_path):
    csv = "date,revenue,net_profit\n2026-01-01,100,10\n2026-02-01,110,12\n"
    known, unknown = _company(client, auth_headers), _company(client, auth_headers, industry="Events & Entertainment")
    for cid in (known, unknown):
        upload_csv(cid, csv, tmp_path)
    assert client.get(f"/api/dashboard/{known}/benchmark", headers=auth_headers).json()["compared_with"] == "Retail"
    assert client.get(f"/api/dashboard/{unknown}/benchmark", headers=auth_headers).json()["compared_with"] is None


# #5 — inventory isn't scored or advised on for a services company

def test_services_company_gets_no_inventory_flags(client, auth_headers, tmp_path):
    csv = ("date,revenue,net_profit,operating_expenses,inventory_value,inventory_sold\n"
           "2026-01-01,1000,200,500,5000,100\n2026-02-01,1050,210,520,5000,100\n")
    flagged = {}
    for industry in ("Retail", "Services"):
        cid = _company(client, auth_headers, industry=industry)
        upload_csv(cid, csv, tmp_path)
        prediction = client.post(f"/api/predict/{cid}", headers=auth_headers).json()
        recs = client.post(f"/api/recommendations/{cid}", headers=auth_headers).json()
        flagged[industry] = (any(r["type"] == "Inventory Problems" for r in prediction["risks"]),
                             any(r["category"] == "inventory" for r in recs),
                             prediction["health_score_breakdown"]["points"]["inventory"])
    assert flagged["Retail"][:2] == (True, True)
    assert flagged["Services"] == (False, False, None)


# #6 — validation, friendly errors, password change, report sections

def test_bad_company_and_goal_input_is_rejected(client, auth_headers, seed):
    assert client.post("/api/company", json={**COMPANY, "employees": -5}, headers=auth_headers).status_code == 422
    assert client.post("/api/company", json={**COMPANY, "business_size": "gigantic"}, headers=auth_headers).status_code == 422
    cid = seed(HEALTHY)
    goal = {"label": "g", "metric": "revenue", "target_value": 20000, "target_date": FUTURE}
    assert client.post(f"/api/goals/{cid}", json={**goal, "target_date": "2020-01-01"}, headers=auth_headers).status_code == 422
    assert client.post(f"/api/goals/{cid}", json={**goal, "target_value": -100}, headers=auth_headers).status_code == 422
    # cutting a loss is a legitimate profit goal
    assert client.post(f"/api/goals/{cid}", json={**goal, "metric": "profit", "target_value": -100}, headers=auth_headers).status_code == 200


def test_chat_rejects_empty_and_huge_messages(client, auth_headers, seed):
    cid = seed(HEALTHY)
    assert client.post("/api/chat", json={"company_id": cid, "message": "   "}, headers=auth_headers).status_code == 422
    assert client.post("/api/chat", json={"company_id": cid, "message": "x" * 2001}, headers=auth_headers).status_code == 422


def test_upload_errors_are_plain_english():
    assert "CSV (UTF-8)" in _friendly_error(UnicodeDecodeError("utf-8", b"\x80", 0, 1, "invalid start byte"), "csv")
    assert _friendly_error(ValueError("Uploaded file contains no rows"), "csv") == "Uploaded file contains no rows"
    assert "text-based" in _friendly_error(Exception("No /Root object! - Is this really a PDF?"), "pdf")


def test_change_password(client, auth_headers):
    url = "/api/auth/change-password"
    assert client.post(url, json={"current_password": "wrong-one", "new_password": "newsecret1"}, headers=auth_headers).status_code == 400
    assert client.post(url, json={"current_password": "supersecret1", "new_password": "short"}, headers=auth_headers).status_code == 422
    assert client.post(url, json={"current_password": "supersecret1", "new_password": "newsecret1"}, headers=auth_headers).status_code == 204
    assert client.post("/api/auth/login", json={"email": "jane@example.com", "password": "newsecret1"}).status_code == 200


def test_report_covers_runway_goals_and_briefing(client, auth_headers, seed):
    cid = seed(HEALTHY)
    client.post(f"/api/goals/{cid}", headers=auth_headers,
                json={"label": "R&D budget <review>", "metric": "revenue", "target_value": 20000, "target_date": FUTURE})
    rid = client.post(f"/api/report/{cid}", headers=auth_headers).json()["report_id"]
    resp = client.get(f"/api/report/{cid}/{rid}/download", headers=auth_headers)
    with pdfplumber.open(io.BytesIO(resp.content)) as doc:
        text = "\n".join(page.extract_text() or "" for page in doc.pages)
        title = doc.metadata["Title"]
    for shown in (text, title, resp.headers["content-disposition"]):  # the product's current name everywhere
        assert "BizPulse" in shown and "AIBHA" not in shown
    for section in ("Cash Runway", "Goals", "AI Briefing", "R&D budget <review>"):
        assert section in text, section


def test_one_financial_row_per_company_month(client, auth_headers):
    # Two uploads processed at once used to create each month twice; the database now refuses that.
    import uuid as _uuid
    from datetime import date as _date
    from sqlalchemy.exc import IntegrityError
    from app.models.financial_data import FinancialData
    from tests.conftest import TestingSessionLocal

    cid = _uuid.UUID(_company(client, auth_headers))
    db = TestingSessionLocal()
    try:
        db.add_all([FinancialData(company_id=cid, period=_date(2026, 1, 1), revenue=100),
                    FinancialData(company_id=cid, period=_date(2026, 1, 1), cash_balance=50)])
        with pytest.raises(IntegrityError):
            db.commit()
    finally:
        db.close()


def test_verdict_follows_the_validated_health_score(client, auth_headers, seed):
    from tests.test_decision_features import STRUGGLING
    for profile, expected in ((HEALTHY, "Healthy"), (STRUGGLING, "Critical")):
        prediction = client.post(f"/api/predict/{seed(profile)}", headers=auth_headers).json()
        assert prediction["health_class"] == expected
        assert prediction["model_used"] == "health_score"


def test_chat_history_limit_returns_the_latest_messages_oldest_first(client, auth_headers):
    import uuid as _uuid
    from app.models.chat_message import ChatMessage
    import datetime as _dt
    from app.services.chat_service import get_history
    from tests.conftest import TestingSessionLocal

    cid = _uuid.UUID(_company(client, auth_headers))
    db = TestingSessionLocal()
    try:
        for i in range(5):
            # explicit times: SQLite's now() has one-second resolution, so these would tie
            db.add(ChatMessage(company_id=cid, role="user", content=f"m{i}", created_at=_dt.datetime(2026, 1, 1, 0, 0, i)))
            db.commit()
        assert [m.content for m in get_history(db, cid, limit=2)] == ["m3", "m4"]
        assert [m.content for m in get_history(db, cid)] == [f"m{i}" for i in range(5)]
    finally:
        db.close()
