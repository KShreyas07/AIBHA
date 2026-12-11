import re

import numpy as np
import pandas as pd

NUMERIC_FIELDS = [
    "revenue", "cogs", "operating_expenses", "net_profit", "cash_balance",
    "current_assets", "current_liabilities", "total_debt", "total_equity",
    "inventory_value", "inventory_sold", "customers_count",
]

# shortcut: fixed demo rates, only used when a row's currency differs from the company's; swap for a live FX API in production.
CURRENCY_TO_USD = {"USD": 1.0, "EUR": 1.08, "GBP": 1.27, "INR": 0.012, "JPY": 0.0067}
MONEY_FIELDS = [f for f in NUMERIC_FIELDS if f != "customers_count"]  # a count, not an amount


def _clean_numeric(value) -> float:
    if pd.isna(value):
        return np.nan
    if isinstance(value, (int, float)):
        return float(value)
    text = re.sub(r"[^0-9.\-]", "", str(value))
    if text in ("", "-", "."):
        return np.nan
    try:
        return float(text)
    except ValueError:
        return np.nan


def clean_dataframe(df: pd.DataFrame, currency: str = "USD") -> pd.DataFrame:
    """Clean an uploaded financial dataset: parse dates, coerce numerics, drop duplicate
    periods, and bring amounts into the company's `currency`. Missing values are left as NaN."""
    df = df.copy()

    if "period" not in df.columns:
        raise ValueError("Uploaded file must contain a date/period column")

    df["period"] = pd.to_datetime(df["period"], errors="coerce")
    df = df.dropna(subset=["period"])
    if df.empty:
        raise ValueError("No rows with a readable date — check the date column (e.g. 2026-01-01 or Jan 2026)")
    df["period"] = df["period"].dt.to_period("M").dt.to_timestamp()

    for field in NUMERIC_FIELDS:
        if field in df.columns:
            df[field] = df[field].apply(_clean_numeric)

    # A row with no currency is taken to be in the company's currency already; a row in another
    # supported currency is converted; an unknown code is rejected rather than silently treated as USD.
    row_currency = (df["currency"].fillna("").astype(str).str.strip().str.upper()
                    if "currency" in df.columns else pd.Series("", index=df.index))
    row_currency = row_currency.where(row_currency != "", currency)
    unknown = set(row_currency) - CURRENCY_TO_USD.keys()
    if unknown:
        raise ValueError(f"Unsupported currency {', '.join(sorted(unknown))}; use one of {', '.join(CURRENCY_TO_USD)}")
    rate = row_currency.map(CURRENCY_TO_USD) / CURRENCY_TO_USD[currency]
    for field in MONEY_FIELDS:
        if field in df.columns:
            df[field] = df[field] * rate
    df["currency"] = currency

    df = df.drop_duplicates(subset=["period"], keep="last")
    df = df.sort_values("period")
    # Blank or unreadable cells stay NaN (unknown): filling them from neighbouring months or with 0
    # would invent figures the user never provided.
    return df.reset_index(drop=True)
