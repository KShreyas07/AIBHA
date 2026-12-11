import uuid
from datetime import date

from pydantic import BaseModel, ConfigDict


class FinancialDataOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    period: date
    revenue: float | None = None
    cogs: float | None = None
    operating_expenses: float | None = None
    net_profit: float | None = None
    cash_balance: float | None = None
    current_assets: float | None = None
    current_liabilities: float | None = None
    total_debt: float | None = None
    total_equity: float | None = None
    inventory_value: float | None = None
    inventory_sold: float | None = None
    customers_count: float | None = None
    revenue_growth_pct: float | None = None
    profit_margin_pct: float | None = None
    operating_margin_pct: float | None = None
    cash_ratio: float | None = None
    current_ratio: float | None = None
    debt_ratio: float | None = None
    inventory_turnover: float | None = None
    customer_growth_rate: float | None = None
    currency: str
