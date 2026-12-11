"""Rule-based Business Health Score (0-100).

Weights: Revenue Growth 20, Profit Margin 20, Cash Flow 20, Inventory 15, Debt 15,
Customer Growth 10.

A component whose input is unknown (None/NaN — the company never uploaded that data) is
left out rather than scored as 0, and the total is rescaled over the components that are
known, so missing data neither penalizes (cash) nor rewards (debt) a company.
"""
import math

# breakdown key -> (feature, worst, best, points)
COMPONENTS = {
    "revenue_growth": ("revenue_growth_pct", -20, 20, 20),
    "profit_margin": ("profit_margin_pct", -10, 25, 20),
    "cash_flow": ("cash_ratio", 0, 2, 20),
    "inventory": ("inventory_turnover", 0, 4, 15),
    "debt": ("debt_ratio", 1, 0, 15),  # lower debt is better
    "customer_growth": ("customer_growth_rate", -10, 15, 10),
}


def _scale(value: float, worst: float, best: float, points: float) -> float:
    """Linearly scale value into [0, points], clamped, where `best` maps to full points
    and `worst` (or below) maps to 0. Works whether best > worst or best < worst."""
    if best == worst:
        return points / 2
    pct = (value - worst) / (best - worst)
    pct = max(0.0, min(1.0, pct))
    return round(pct * points, 2)


def _is_known(value) -> bool:
    return value is not None and not (isinstance(value, float) and math.isnan(value))


def calculate_health_score(features: dict) -> dict:
    breakdown: dict[str, float | None] = {}
    known_max = 0
    for key, (feature, worst, best, points) in COMPONENTS.items():
        value = features.get(feature)
        if _is_known(value):
            breakdown[key] = _scale(value, worst, best, points)
            known_max += points
        else:
            breakdown[key] = None

    if known_max == 0:
        raise ValueError("Not enough financial data to compute a health score yet")

    total = round(sum(v for v in breakdown.values() if v is not None) * 100 / known_max, 2)

    if total >= 85:
        label = "Excellent"
    elif total >= 70:
        label = "Good"
    elif total >= 50:
        label = "Average"
    elif total >= 30:
        label = "Poor"
    else:
        label = "Critical"

    return {"score": total, "label": label, "breakdown": breakdown}
