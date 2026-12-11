"""give each company a currency

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-11

Amounts used to be converted to USD on upload and always shown with "$". Each company
now has a currency that its amounts are stored and shown in. Existing companies get USD,
because their stored figures really are USD conversions.
"""
from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("companies", sa.Column("currency", sa.String(3), nullable=False, server_default="USD"))


def downgrade() -> None:
    op.drop_column("companies", "currency")
