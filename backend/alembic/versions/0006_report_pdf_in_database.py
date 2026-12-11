"""store report PDFs in the database

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-11

Hosts like Render wipe the local disk on every restart, which made downloads of older
reports fail with a 500. New reports keep their PDF bytes in `content`; `file_path`
becomes optional and is only used by reports generated before this change.
"""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("reports", sa.Column("content", sa.LargeBinary, nullable=True))
    op.alter_column("reports", "file_path", existing_type=sa.String(500), nullable=True)


def downgrade() -> None:
    op.execute("DELETE FROM reports WHERE file_path IS NULL")  # database-only reports have no file to fall back to
    op.alter_column("reports", "file_path", existing_type=sa.String(500), nullable=False)
    op.drop_column("reports", "content")
