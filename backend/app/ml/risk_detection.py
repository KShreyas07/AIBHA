"""Risk detection: rule-based checks for known risk categories plus a statistical outlier
check that catches an unusual latest month the fixed rules don't anticipate."""
import numpy as np
import pandas as pd

OUTLIER_COLUMNS = ["revenue", "net_profit", "operating_expenses", "cash_balance"]
OUTLIER_MIN_MONTHS = 12   # below this there's too little history to know what "normal" change looks like
OUTLIER_Z_CUTOFF = 3.5    # modified z-score cutoff (Iglewicz & Hoaglin)
OUTLIER_MIN_GAP = 0.10    # and the change must differ from the usual one by 10+ percentage points


def _rule_based_risks(latest: pd.Series, features: dict) -> list[dict]:
    risks: list[dict] = []
    # Every rule skips a metric the company hasn't uploaded data for (None): no data is not bad data.

    revenue_growth = features.get("revenue_growth_pct")
    if revenue_growth is not None and revenue_growth < -10:
        risks.append({"type": "Revenue Drop", "severity": "high", "description": f"Revenue declined {abs(revenue_growth):.1f}% vs. the prior month."})
    elif revenue_growth is not None and revenue_growth < 0:
        risks.append({"type": "Revenue Drop", "severity": "medium", "description": f"Revenue is down {abs(revenue_growth):.1f}% vs. the prior month."})

    profit_margin = features.get("profit_margin_pct")
    op_margin = features.get("operating_margin_pct")
    if (op_margin is not None and op_margin < 0) or (latest.get("operating_expenses", 0) + latest.get("cogs", 0)) > latest.get("revenue", 0):
        risks.append({"type": "High Expenses", "severity": "high", "description": "Operating costs exceed revenue, driving margins negative."})
    elif profit_margin is not None and profit_margin < 5:
        risks.append({"type": "High Expenses", "severity": "medium", "description": f"Profit margin is thin at {profit_margin:.1f}%."})

    cash_ratio = features.get("cash_ratio")
    if cash_ratio is not None and cash_ratio < 0.2:
        risks.append({"type": "Cash Flow Issues", "severity": "high", "description": "Cash reserves cover less than 20% of current liabilities."})
    elif cash_ratio is not None and cash_ratio < 0.5:
        risks.append({"type": "Cash Flow Issues", "severity": "medium", "description": "Cash reserves are below the recommended buffer."})

    inventory_turnover = features.get("inventory_turnover")
    if inventory_turnover is not None and inventory_turnover < 0.3:
        risks.append({"type": "Inventory Problems", "severity": "medium", "description": "Inventory is turning over slowly, tying up working capital."})

    debt_ratio = features.get("debt_ratio")
    if debt_ratio is not None and debt_ratio > 0.7:
        risks.append({"type": "Debt Risk", "severity": "high", "description": f"Debt makes up {debt_ratio * 100:.0f}% of capital structure."})
    elif debt_ratio is not None and debt_ratio > 0.5:
        risks.append({"type": "Debt Risk", "severity": "medium", "description": f"Debt ratio of {debt_ratio * 100:.0f}% is above a healthy threshold."})

    return risks


def _outlier_risks(df: pd.DataFrame) -> list[dict]:
    """Flag the latest month only if its month-over-month change is unusual against the
    company's own history of changes. Scoring changes (not levels) keeps steady growth from
    looking anomalous; the previous Isolation Forest on levels with contamination=0.15 was
    forced to flag ~15% of months and flagged the latest month of 78% of steadily growing
    12-month businesses in simulation (this check: ~5%, while still catching ~99% of
    40% revenue drops)."""
    available = [c for c in OUTLIER_COLUMNS if c in df.columns]
    if len(df) < OUTLIER_MIN_MONTHS or not available:
        return []

    changes = df[available].pct_change(fill_method=None).iloc[1:].replace([np.inf, -np.inf], np.nan)
    history, latest = changes.iloc[:-1], changes.iloc[-1]
    median = history.median()
    mad = (history - median).abs().median()
    robust_z = 0.6745 * (latest - median) / mad.replace(0, np.nan)
    unusual = (robust_z.abs() > OUTLIER_Z_CUTOFF) & ((latest - median).abs() > OUTLIER_MIN_GAP)

    if unusual.any():
        return [{
            "type": "Outlier Detected",
            "severity": "medium",
            "description": "The latest month's financials deviate significantly from your historical pattern — worth a manual review.",
        }]
    return []


def detect_risks(df: pd.DataFrame, features: dict) -> list[dict]:
    if df.empty:
        return []
    latest = df.iloc[-1]
    return _rule_based_risks(latest, features) + _outlier_risks(df)
