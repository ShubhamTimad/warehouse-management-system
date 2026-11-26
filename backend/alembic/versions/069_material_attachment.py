"""Add attachment_url and attachment_name to materials table.

Revision ID: 069_material_attachment
Revises: 068_physical_scan_assigned_bins
Create Date: 2026-11-05 17:20:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "069_material_attachment"
down_revision: Union[str, Sequence[str], None] = "068_physical_scan_assigned_bins"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("materials")]
    if "attachment_url" not in columns:
        op.add_column("materials", sa.Column("attachment_url", sa.Text(), nullable=True))
    if "attachment_name" not in columns:
        op.add_column("materials", sa.Column("attachment_name", sa.String(length=255), nullable=True))


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("materials")]
    if "attachment_name" in columns:
        op.drop_column("materials", "attachment_name")
    if "attachment_url" in columns:
        op.drop_column("materials", "attachment_url")

