"""A figure the user never uploaded must be treated as unknown, not as 0.

Regression tests for the bug where an income-statement-only upload (the default upload
category) produced "Cash Runway Critical: 0 months", a high "Cash Flow Issues" risk and an
"Urgent" briefing for a healthy, growing business, because the missing balance-sheet
fields were stored and scored as zero.
"""
import uuid
from datetime import date, timedelta

import pandas as pd
import pytest

from app.ml.feature_engineering import engineer_features, summarize_features
from app.ml.health_score import calculate_health_score
from app.models.upload import Upload
from app.services.data_processing_service import process_upload
from tests.conftest import TestingSessionLocal

FUTURE = (date.today() + timedelta(days=180)).isoformat()  # goal dates must be in the future

# Profitable and growing ~5%/month, but no cash, balance-sheet, inventory or customer columns.
INCOME_ONLY = (
    "date,revenue,cogs,operating_expenses,net_profit\n"
    "2026-01-01,10000,4000,3000,3000\n2026-02-01,10500,4100,3050,3350\n2026-03-01,11000,4200,3100,3700\n"
    "2026-04-01,11500,4300,3150,4050\n2026-05-01,12000,4400,3200,4400\n2026-06-01,12500,4500,3250,4750\n"
)


@pytest.fixture
def income_only_company(client, auth_headers, tmp_path):
    payload = {"name": "Income Only Co", "industry": "Services", "country": "India",
               "financial_year": "2026", "business_size": "small", "employees": 5}
    company_id = client.post("/api/company", json=payload, headers=auth_headers).json()["id"]
    upload_csv(company_id, INCOME_ONLY, tmp_path)
    return company_id


def upload_csv(company_id: str, csv_text: str, tmp_path) -> None:
    """Run a CSV through the real upload pipeline, as the background task does."""
    path = tmp_path / f"{uuid.uuid4().hex}.csv"
    path.write_text(csv_text)
    db = TestingSessionLocal()
    try:
        upload = Upload(company_id=uuid.UUID(company_id), filename="data.csv", file_path=str(path),
                        file_type="csv", data_category="income_statement")
        db.add(upload)
        db.commit()
        process_upload(db, upload)
        assert upload.status == "processed", upload.error_message
    finally:
        db.close()


# --- Units --------------------------------------------------------------------------

def test_summarize_features_reports_missing_fields_as_none():
    df = pd.DataFrame({"period": pd.date_range("2026-01-01", periods=3, freq="MS"),
                       "revenue": [100.0, 110.0, 121.0], "net_profit": [10.0, 12.0, 15.0]})
    features = summarize_features(engineer_features(df))
    assert features["revenue"] == 121.0
    assert features["revenue_growth_pct"] == pytest.approx(10.0)
    for missing in ("cash_balance", "cash_ratio", "debt_ratio", "inventory_turnover", "customer_growth_rate"):
        assert features[missing] is None, missing


def test_health_score_rescales_over_known_components():
    # Only revenue growth (+20% -> 20/20) and profit margin (25% -> 20/20) are known.
    result = calculate_health_score({"revenue_growth_pct": 20, "profit_margin_pct": 25})
    assert result["score"] == 100.0
    assert result["breakdown"]["cash_flow"] is None and result["breakdown"]["debt"] is None
    # Unknown debt no longer earns full points, and unknown cash no longer costs any.
    assert calculate_health_score({"revenue_growth_pct": 0, "debt_ratio": None})["score"] == 50.0


def test_health_score_needs_some_data():
    with pytest.raises(ValueError):
        calculate_health_score({})


# --- Through the API, after a real income-statement-only upload ----------------------

def test_missing_fields_are_stored_as_unknown(client, auth_headers, income_only_company):
    rows = client.get(f"/api/analyze/{income_only_company}/financial-data", headers=auth_headers).json()
    assert len(rows) == 6
    assert rows[-1]["revenue"] == 12500
    assert rows[-1]["cash_balance"] is None and rows[-1]["total_debt"] is None


def test_no_false_alarms_for_a_healthy_income_only_company(client, auth_headers, income_only_company):
    cid, h = income_only_company, auth_headers

    prediction = client.post(f"/api/predict/{cid}", headers=h).json()
    risk_types = {r["type"] for r in prediction["risks"]}
    assert not risk_types & {"Cash Flow Issues", "Inventory Problems", "Debt Risk"}
    assert prediction["health_score_breakdown"]["points"]["cash_flow"] is None
    assert prediction["health_score"] >= 70  # strong growth and margins, scored on what's known

    runway = client.get(f"/api/dashboard/{cid}/cash-runway", headers=h)
    assert runway.status_code == 400 and "cash balance" in runway.json()["detail"]

    briefing = client.get(f"/api/briefing/{cid}", headers=h).json()
    agents = {f["agent"]: f for f in briefing["findings"]}
    assert briefing["overall_verdict"] != "Urgent"
    assert agents["Cash Flow Agent"]["severity"] == "low"

    recs = client.post(f"/api/recommendations/{cid}", headers=h).json()
    assert not {r["category"] for r in recs} & {"cash", "inventory", "customer", "debt"}


def test_every_page_still_renders_with_missing_fields(client, auth_headers, income_only_company):
    cid, h = income_only_company, auth_headers
    client.post(f"/api/predict/{cid}", headers=h)

    dashboard = client.get(f"/api/dashboard/{cid}", headers=h)
    assert dashboard.status_code == 200
    assert dashboard.json()["cards"]["cash_flow"] is None

    benchmark = client.get(f"/api/dashboard/{cid}/benchmark", headers=h).json()
    assert "cash_ratio" not in benchmark["metrics"] and "profit_margin_pct" in benchmark["metrics"]

    twin = client.post(f"/api/simulate/{cid}", headers=h, json={"cash_injection": 1000})
    assert twin.status_code == 200
    assert twin.json()["baseline"]["avg_monthly_burn"] is None

    assert client.post(f"/api/report/{cid}", headers=h).status_code == 200
    answer = client.post("/api/chat", headers=h, json={"company_id": cid, "message": "What's my cash runway?"}).json()["answer"]
    assert "cash balance" in answer
    goal = client.post(f"/api/goals/{cid}", headers=h, json={"label": "Cash", "metric": "cash_flow",
                                                             "target_value": 5000, "target_date": FUTURE})
    assert goal.status_code == 400


def test_unreadable_cell_is_not_filled_from_neighbouring_months(client, auth_headers, tmp_path):
    payload = {"name": "Gap Co", "industry": "Retail", "country": "India",
               "financial_year": "2026", "business_size": "small", "employees": 5}
    cid = client.post("/api/company", json=payload, headers=auth_headers).json()["id"]
    upload_csv(cid, "date,revenue\n2026-01-01,1000\n2026-02-01,abc\n2026-03-01,1200\n", tmp_path)
    rows = client.get(f"/api/analyze/{cid}/financial-data", headers=auth_headers).json()
    assert [r["revenue"] for r in rows] == [1000, None, 1200]
