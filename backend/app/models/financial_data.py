import uuid
from datetime import date, datetime

from sqlalchemy import String, Numeric, Date, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class FinancialData(Base):
    """Normalized monthly financial + operational record per company, produced by the
    data processing engine after cleaning and feature engineering."""

    __tablename__ = "financial_data"
    __table_args__ = (UniqueConstraint("company_id", "period", name="uq_financial_data_company_period"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    upload_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("uploads.id", ondelete="SET NULL"), nullable=True)

    period: Mapped[date] = mapped_column(Date, nullable=False)  # first day of month

    # Raw core figures — None means the company never uploaded it (unknown), which is not the same as 0.
    revenue: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    cogs: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    operating_expenses: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    net_profit: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    cash_balance: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    current_assets: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    current_liabilities: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    total_debt: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    total_equity: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    inventory_value: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    inventory_sold: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    customers_count: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)

    # Engineered features
    revenue_growth_pct: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    profit_margin_pct: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    operating_margin_pct: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    cash_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    current_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    debt_ratio: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    inventory_turnover: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)
    customer_growth_rate: Mapped[float | None] = mapped_column(Numeric(9, 4), nullable=True)

    currency: Mapped[str] = mapped_column(String(10), default="USD")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    company: Mapped["Company"] = relationship(back_populates="financial_data")
