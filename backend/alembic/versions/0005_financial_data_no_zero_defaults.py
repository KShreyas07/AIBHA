"""stop defaulting un-uploaded financial figures to 0

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-11

A field a company never uploaded (e.g. cash balance on an income-statement-only upload)
must be stored as NULL (unknown), not 0 — a 0 was read downstream as "no cash" and raised
false critical alerts. Existing rows are left as they are: a stored 0 can't be told apart
from a genuinely uploaded 0, so re-uploading is the way to correct an affected company.
"""
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

FIELDS = [
    "revenue", "cogs", "operating_expenses", "net_profit", "cash_balance", "current_assets",
    "current_liabilities", "total_debt", "total_equity", "inventory_value", "inventory_sold", "customers_count",
]


def upgrade() -> None:
    for field in FIELDS:
        op.alter_column("financial_data", field, server_default=None)


def downgrade() -> None:
    for field in FIELDS:
        op.alter_column("financial_data", field, server_default="0")
