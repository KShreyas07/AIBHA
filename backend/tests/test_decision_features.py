"""Tests for the decision-support features: Action Planner recommendations, Cash Runway,
Goal Tracking, Digital Twin, AI CFO chat memory and the multi-agent briefing. These run
with OPENAI_API_KEY unset (see conftest), so they exercise the rule-based paths."""
import uuid
from datetime import date, timedelta

import pytest

from app.ml.simulation import apply_levers
from app.models.financial_data import FinancialData
from app.services.agent_service import _ordinal
from app.services.data_processing_service import recompute_engineered_features
from app.services.goal_service import _progress
from tests.conftest import TestingSessionLocal

FUTURE = (date.today() + timedelta(days=180)).isoformat()  # goal dates must be in the future

# Growing revenue, rising cash, low debt.
HEALTHY = {
    "revenue": [10000, 10500, 9800, 11000, 11500, 12000],
    "cogs": [4000, 4100, 4000, 4200, 4300, 4400],
    "operating_expenses": [3000, 3050, 3100, 3000, 3100, 3200],
    "net_profit": [3000, 3350, 2700, 3800, 4100, 4400],
    "cash_balance": [5000, 5200, 4800, 5500, 6000, 6500],
    "current_assets": [8000, 8200, 8100, 8500, 8700, 9000],
    "current_liabilities": [4000, 4100, 4200, 4000, 4100, 4200],
    "total_debt": [2000, 2000, 1900, 1900, 1800, 1800],
    "total_equity": [6000, 6200, 6300, 6500, 6700, 7000],
    "inventory_value": [3000, 3100, 3200, 3000, 2900, 2800],
    "inventory_sold": [1500, 1600, 1550, 1700, 1750, 1800],
    "customers_count": [100, 105, 103, 110, 115, 120],
}

# Shrinking revenue, costs above revenue, cash down to ~2 weeks of burn, heavy debt.
STRUGGLING = {
    "revenue": [2200, 2000, 1800, 1560, 1320, 1140],
    "cogs": [900, 880, 860, 820, 800, 780],
    "operating_expenses": [1000, 980, 960, 920, 900, 876],
    "net_profit": [300, 140, -20, -180, -380, -516],
    "cash_balance": [800, 650, 500, 300, 132, 24],
    "current_assets": [1500, 1300, 1100, 900, 700, 640],
    "current_liabilities": [1200, 1300, 1400, 1500, 1600, 1700],
    "total_debt": [3000, 3100, 3200, 3300, 3400, 3500],
    "total_equity": [1200, 1100, 1000, 950, 900, 875],
    "inventory_value": [3000] * 6,
    "inventory_sold": [600, 550, 500, 450, 420, 410],
    "customers_count": [100, 95, 90, 80, 72, 67],
}


@pytest.fixture
def seed(client, auth_headers):
    """Create a company via the API and give it six months of processed financial data."""
    def _seed(profile: dict) -> str:
        payload = {"name": "Test Co", "industry": "Retail", "country": "India",
                   "financial_year": "2026", "business_size": "small", "employees": 10}
        company_id = client.post("/api/company", json=payload, headers=auth_headers).json()["id"]
        db = TestingSessionLocal()
        try:
            for i in range(6):
                db.add(FinancialData(company_id=uuid.UUID(company_id), period=date(2026, i + 1, 1),
                                     **{field: values[i] for field, values in profile.items()}))
            db.commit()
            recompute_engineered_features(db, uuid.UUID(company_id))
        finally:
            db.close()
        return company_id
    return _seed


# --- Action Planner ---------------------------------------------------------------

def test_recommendations_carry_action_planner_fields(client, auth_headers, seed):
    cid = seed(STRUGGLING)
    recs = client.post(f"/api/recommendations/{cid}", headers=auth_headers).json()
    assert recs
    for r in recs:
        assert 0 <= r["confidence"] <= 1
        assert r["difficulty"] in {"low", "medium", "high"}
    assert any((r["impact_estimate"] or 0) > 0 for r in recs)


# --- Cash Runway ------------------------------------------------------------------

def test_cash_runway_flags_burning_company(client, auth_headers, seed):
    data = client.get(f"/api/dashboard/{seed(STRUGGLING)}/cash-runway", headers=auth_headers).json()
    assert data["severity"] == "critical"
    assert 0 < data["runway_months"] <= 3
    assert data["avg_monthly_burn"] > 0
    assert len(data["forecast_points"]) == 12


def test_cash_runway_growing_cash_is_healthy(client, auth_headers, seed):
    data = client.get(f"/api/dashboard/{seed(HEALTHY)}/cash-runway", headers=auth_headers).json()
    assert data["severity"] == "healthy"
    assert data["runway_months"] is None


# --- Goal Tracking ----------------------------------------------------------------

def test_goal_progress_math():
    # Higher-is-better: halfway from 100 to 200.
    assert _progress("revenue", 100, 150, 200) == {"achieved": False, "progress_pct": 50.0}
    # Lower-is-better (expenses): cut from 1000 toward 600, now at 800 = halfway.
    assert _progress("expenses", 1000, 800, 600) == {"achieved": False, "progress_pct": 50.0}
    assert _progress("expenses", 1000, 550, 600)["achieved"] is True
    # Moving the wrong way never goes below 0%.
    assert _progress("revenue", 100, 80, 200)["progress_pct"] == 0.0


def test_goal_crud_and_validation(client, auth_headers, seed):
    cid = seed(HEALTHY)
    url = f"/api/goals/{cid}"

    pending = client.post(url, json={"label": "Grow revenue", "metric": "revenue",
                                     "target_value": 20000, "target_date": FUTURE}, headers=auth_headers)
    assert pending.status_code == 200
    body = pending.json()
    assert body["baseline_value"] == body["current_value"] == 12000
    assert body["progress_pct"] == 0.0 and body["achieved"] is False

    done = client.post(url, json={"label": "Easy target", "metric": "revenue",
                                  "target_value": 5000, "target_date": FUTURE}, headers=auth_headers).json()
    assert done["achieved"] is True and done["progress_pct"] == 100.0

    bad = client.post(url, json={"label": "Nope", "metric": "headcount",
                                 "target_value": 1, "target_date": FUTURE}, headers=auth_headers)
    assert bad.status_code == 400

    assert len(client.get(url, headers=auth_headers).json()) == 2
    assert client.delete(f"{url}/{body['id']}", headers=auth_headers).status_code == 200
    assert client.delete(f"{url}/{body['id']}", headers=auth_headers).status_code == 404
    assert len(client.get(url, headers=auth_headers).json()) == 1


# --- Digital Twin -----------------------------------------------------------------

def test_apply_levers_moves_profit_and_cash():
    row = {"revenue": 1000, "cogs": 400, "operating_expenses": 300, "total_debt": 500, "cash_balance": 100}
    out = apply_levers(row, revenue_change_pct=10, expenses_change_pct=-10, debt_change_pct=-100, cash_injection=50)
    assert out["revenue"] == pytest.approx(1100)
    assert out["net_profit"] == pytest.approx(1100 - 360 - 270)
    # Cash = old cash + injection + profit improvement (470 - 300).
    assert out["cash_balance"] == pytest.approx(100 + 50 + 170)
    assert out["total_debt"] == 0


def test_simulation_endpoint(client, auth_headers, seed):
    cid = seed(STRUGGLING)
    url = f"/api/simulate/{cid}"

    neutral = client.post(url, json={}, headers=auth_headers).json()
    # Zero levers only differ by the simplified net-profit definition, so stay within a point.
    assert abs(neutral["simulated"]["health_score"] - neutral["baseline"]["health_score"]) < 1

    better = client.post(url, json={"expenses_change_pct": -30, "cash_injection": 5000}, headers=auth_headers).json()
    assert better["simulated"]["health_score"] > better["baseline"]["health_score"]
    assert better["simulated"]["runway_months"] is None  # no longer burning cash

    assert client.post(url, json={"revenue_change_pct": 500}, headers=auth_headers).status_code == 422


# --- AI CFO chat ------------------------------------------------------------------

def test_chat_answers_from_runway_and_persists_history(client, auth_headers, seed):
    cid = seed(STRUGGLING)
    answer = client.post("/api/chat", json={"company_id": cid, "message": "What's my cash runway?"},
                         headers=auth_headers).json()["answer"]
    assert "months of cash left" in answer

    history = client.get(f"/api/chat/{cid}/history", headers=auth_headers).json()
    assert [m["role"] for m in history] == ["user", "assistant"]
    assert history[1]["content"] == answer

    assert client.delete(f"/api/chat/{cid}/history", headers=auth_headers).status_code == 200
    assert client.get(f"/api/chat/{cid}/history", headers=auth_headers).json() == []


def test_chat_history_is_private_to_owner(client, auth_headers, seed):
    cid = seed(STRUGGLING)
    client.post("/api/auth/register", json={"full_name": "Eve", "email": "eve@example.com", "password": "strongpass1"})
    token = client.post("/api/auth/login", json={"email": "eve@example.com", "password": "strongpass1"}).json()["access_token"]
    assert client.get(f"/api/chat/{cid}/history", headers={"Authorization": f"Bearer {token}"}).status_code == 404


# --- Multi-agent briefing ---------------------------------------------------------

def test_briefing_struggling_company_is_urgent(client, auth_headers, seed):
    data = client.get(f"/api/briefing/{seed(STRUGGLING)}", headers=auth_headers).json()
    agents = {f["agent"]: f for f in data["findings"]}
    assert set(agents) == {"Cash Flow Agent", "Risk Agent", "Growth Agent", "Goals Agent"}
    assert data["overall_verdict"] == "Urgent"
    assert agents["Cash Flow Agent"]["severity"] == "high"
    assert data["executive_summary"]


def test_briefing_healthy_company_is_not_urgent(client, auth_headers, seed):
    data = client.get(f"/api/briefing/{seed(HEALTHY)}", headers=auth_headers).json()
    agents = {f["agent"]: f for f in data["findings"]}
    assert data["overall_verdict"] != "Urgent"
    assert agents["Cash Flow Agent"]["severity"] == "low"


def test_ordinal_suffixes():
    assert [_ordinal(n) for n in (1, 2, 3, 4, 11, 12, 13, 21, 22, 101)] == \
        ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st"]
