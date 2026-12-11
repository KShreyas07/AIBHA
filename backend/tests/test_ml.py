import pandas as pd

from app.ml.feature_engineering import engineer_features, summarize_features
from app.ml.health_score import calculate_health_score
from app.ml.risk_detection import detect_risks


def _sample_df() -> pd.DataFrame:
    return pd.DataFrame({
        "period": pd.date_range("2026-01-01", periods=6, freq="MS"),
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
    })


def test_engineer_features_computes_ratios():
    df = engineer_features(_sample_df())
    assert "profit_margin_pct" in df.columns
    assert df["profit_margin_pct"].iloc[-1] > 0


def test_health_score_within_bounds():
    features = summarize_features(engineer_features(_sample_df()))
    result = calculate_health_score(features)
    assert 0 <= result["score"] <= 100
    assert result["label"] in {"Excellent", "Good", "Average", "Poor", "Critical"}


def test_risk_detection_returns_list():
    df = engineer_features(_sample_df())
    features = summarize_features(df)
    risks = detect_risks(df, features)
    assert isinstance(risks, list)


def _growing_business(months: int) -> pd.DataFrame:
    """Steady ~3%/month growth with a small deterministic wobble — nothing unusual."""
    wobble = [1.0, 1.02, 0.99, 1.01, 0.98, 1.015]
    revenue = [10000 * 1.03 ** i * wobble[i % len(wobble)] for i in range(months)]
    return pd.DataFrame({
        "period": pd.date_range("2024-01-01", periods=months, freq="MS"),
        "revenue": revenue,
        "net_profit": [r * 0.2 for r in revenue],
        "operating_expenses": [r * 0.5 for r in revenue],
        "cash_balance": [5000 + sum(revenue[: i + 1]) * 0.1 for i in range(months)],
    })


def _has_outlier(df: pd.DataFrame) -> bool:
    df = engineer_features(df)
    return any(r["type"] == "Outlier Detected" for r in detect_risks(df, summarize_features(df)))


def test_steady_growth_is_not_flagged_as_outlier():
    # The old detector flagged the latest month of most growing businesses; more history made it worse.
    for months in (6, 12, 24, 36):
        assert not _has_outlier(_growing_business(months)), months


def test_sudden_latest_month_drop_is_flagged():
    df = _growing_business(18)
    df.loc[df.index[-1], ["revenue", "net_profit"]] *= [0.6, 0.2]
    assert _has_outlier(df)


def test_outlier_check_needs_a_year_of_history():
    df = _growing_business(8)
    df.loc[df.index[-1], ["revenue", "net_profit"]] *= [0.6, 0.2]
    assert not _has_outlier(df)  # too little history to judge; the Revenue Drop rule covers this instead
    assert any(r["type"] == "Revenue Drop" for r in detect_risks(engineer_features(df), summarize_features(engineer_features(df))))
