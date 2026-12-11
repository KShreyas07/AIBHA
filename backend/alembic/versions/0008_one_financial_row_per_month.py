"""one financial_data row per company per month

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-12

Two uploads processed at the same time (e.g. an income statement and a balance sheet sent
a moment apart) could each create the same months, splitting every month into two
half-empty rows. Duplicates are merged here (for each field, the newest non-empty value
wins, as a later upload would have overwritten an earlier one), their ratios recomputed,
and a unique constraint stops it happening again.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.orm import Session

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

FIELDS = [
    "revenue", "cogs", "operating_expenses", "net_profit", "cash_balance", "current_assets",
    "current_liabilities", "total_debt", "total_equity", "inventory_value", "inventory_sold", "customers_count",
]


def upgrade() -> None:
    conn = op.get_bind()
    groups = conn.execute(sa.text(
        "SELECT company_id, period FROM financial_data GROUP BY company_id, period HAVING COUNT(*) > 1"
    )).all()
    for company_id, period in groups:
        rows = conn.execute(
            sa.text(f"SELECT id, {', '.join(FIELDS)} FROM financial_data "
                    "WHERE company_id = :c AND period = :p ORDER BY created_at"),
            {"c": company_id, "p": period},
        ).mappings().all()
        keep = rows[-1]["id"]
        merged = {f: next((r[f] for r in reversed(rows) if r[f] is not None), None) for f in FIELDS}
        conn.execute(sa.text(f"UPDATE financial_data SET {', '.join(f'{f} = :{f}' for f in FIELDS)} WHERE id = :id"),
                     {**merged, "id": keep})
        conn.execute(sa.text("DELETE FROM financial_data WHERE company_id = :c AND period = :p AND id <> :id"),
                     {"c": company_id, "p": period, "id": keep})

    if groups:
        # shortcut: reuses the app's ratio code, so this migration expects that code to still exist; fine while
        # the schema is young, replace with SQL if recompute_engineered_features is ever removed or renamed.
        from app.services.data_processing_service import recompute_engineered_features
        session = Session(bind=conn)
        for company_id in {g[0] for g in groups}:
            recompute_engineered_features(session, company_id)

    op.create_unique_constraint("uq_financial_data_company_period", "financial_data", ["company_id", "period"])


def downgrade() -> None:
    op.drop_constraint("uq_financial_data_company_period", "financial_data", type_="unique")
