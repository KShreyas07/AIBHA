import numpy as np
import pandas as pd


def _safe_div(numerator: pd.Series, denominator: pd.Series) -> pd.Series:
    return (numerator / denominator.replace(0, np.nan)).replace([np.inf, -np.inf], np.nan)


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute the derived financial ratios used by the ML models and dashboard, given a
    cleaned, monthly, chronologically-sorted DataFrame for a single company."""
    df = df.sort_values("period").reset_index(drop=True)

    for col in [
        "revenue", "cogs", "operating_expenses", "net_profit", "cash_balance",
        "current_assets", "current_liabilities", "total_debt", "total_equity",
        "inventory_value", "inventory_sold", "customers_count",
    ]:
        # A field the company never uploaded is unknown (NaN), not zero; every ratio built on it stays NaN too.
        df[col] = pd.to_numeric(df[col]) if col in df.columns else np.nan

    df["revenue_growth_pct"] = df["revenue"].pct_change() * 100
    df["profit_margin_pct"] = _safe_div(df["net_profit"], df["revenue"]) * 100
    df["operating_margin_pct"] = _safe_div(df["revenue"] - df["operating_expenses"] - df["cogs"], df["revenue"]) * 100
    df["cash_ratio"] = _safe_div(df["cash_balance"], df["current_liabilities"])
    df["current_ratio"] = _safe_div(df["current_assets"], df["current_liabilities"])
    df["debt_ratio"] = _safe_div(df["total_debt"], df["total_equity"] + df["total_debt"])
    df["inventory_turnover"] = _safe_div(df["inventory_sold"], df["inventory_value"])
    df["customer_growth_rate"] = df["customers_count"].pct_change() * 100

    ratio_cols = [
        "revenue_growth_pct", "profit_margin_pct", "operating_margin_pct", "cash_ratio",
        "current_ratio", "debt_ratio", "inventory_turnover", "customer_growth_rate",
    ]
    df[ratio_cols] = df[ratio_cols].replace([np.inf, -np.inf], np.nan)

    return df


# Industries where inventory isn't a meaningful health dimension; their inventory figures are left out
# of scoring, risks and advice exactly like data that was never uploaded.
INVENTORY_LIGHT_INDUSTRIES = {"services"}


def apply_industry(features: dict, industry: str) -> dict:
    if industry.strip().lower() in INVENTORY_LIGHT_INDUSTRIES:
        return {**features, "inventory_turnover": None}
    return features


def summarize_features(df: pd.DataFrame) -> dict:
    """Aggregate figures used across dashboard/health-score/report: latest month values
    plus trailing averages. A figure the company never uploaded is None, never 0."""
    if df.empty:
        return {}

    latest = df.iloc[-1]
    trailing = df.tail(3)

    def known(value) -> float | None:
        return float(value) if pd.notna(value) else None

    summary = {
        "average_monthly_revenue": known(pd.to_numeric(trailing["revenue"]).mean()),
        "monthly_expenses": known(pd.to_numeric(latest[["operating_expenses", "cogs"]]).sum(min_count=1)),
    }
    for field in ["net_profit", "revenue", "cash_balance", "revenue_growth_pct", "profit_margin_pct",
                  "operating_margin_pct", "cash_ratio", "current_ratio", "debt_ratio",
                  "inventory_turnover", "customer_growth_rate"]:
        summary[field] = known(latest[field])
    return summary
