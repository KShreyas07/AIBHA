"""Amounts are stored and shown in the company's own currency, not converted to USD."""
import pandas as pd
import pytest

from app.ml.preprocessing import clean_dataframe
from tests.test_missing_data import upload_csv


def _df(**cols):
    return pd.DataFrame({"period": ["2026-01-01", "2026-02-01"], **cols})  # columns as normalize_columns names them


def test_rows_without_currency_are_taken_as_the_company_currency():
    out = clean_dataframe(_df(revenue=[505000, 520000]), "INR")
    assert out["revenue"].tolist() == [505000, 520000]
    assert set(out["currency"]) == {"INR"}


def test_rows_in_another_currency_are_converted_but_counts_are_not():
    out = clean_dataframe(_df(revenue=[120, 120], customers_count=[64, 70], currency=["USD", "usd"]), "INR")
    assert out["revenue"].tolist() == pytest.approx([10000, 10000])  # 120 USD at the demo rate of 0.012 USD/INR
    assert out["customers_count"].tolist() == [64, 70]


def test_unknown_currency_is_rejected():
    with pytest.raises(ValueError, match="Unsupported currency XYZ"):
        clean_dataframe(_df(revenue=[1, 2], currency=["XYZ", "INR"]), "INR")


def test_company_currency_is_saved_and_validated(client, auth_headers):
    base = {"name": "C", "industry": "Retail", "country": "India", "financial_year": "2026", "business_size": "small"}
    assert client.post("/api/company", json=base, headers=auth_headers).json()["currency"] == "USD"
    assert client.post("/api/company", json={**base, "currency": "INR"}, headers=auth_headers).json()["currency"] == "INR"
    assert client.post("/api/company", json={**base, "currency": "ABC"}, headers=auth_headers).status_code == 422


def test_rupee_amounts_reach_the_ai_cfo_unconverted(client, auth_headers, tmp_path):
    base = {"name": "Rupee Co", "industry": "Services", "country": "India", "financial_year": "2026",
            "business_size": "small", "currency": "INR"}
    cid = client.post("/api/company", json=base, headers=auth_headers).json()["id"]
    upload_csv(cid, "date,revenue,cash_balance\n2026-01-01,400000,900000\n2026-02-01,410000,800000\n"
                    "2026-03-01,420000,700000\n2026-04-01,430000,600000\n", tmp_path)

    rows = client.get(f"/api/analyze/{cid}/financial-data", headers=auth_headers).json()
    assert rows[-1]["revenue"] == 430000

    answer = client.post("/api/chat", headers=auth_headers, json={"company_id": cid, "message": "What's my cash runway?"}).json()["answer"]
    assert "₹1,00,000/mo" in answer and "$" not in answer
    revenue = client.post("/api/chat", headers=auth_headers, json={"company_id": cid, "message": "How is my revenue?"}).json()["answer"]
    assert "₹4,30,000" in revenue
