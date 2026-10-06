"""Add storage_location_code and assigned_bins to physical_scan_sessions table.

Revision ID: 068_physical_scan_assigned_bins
Revises: 067_warehouse_rfid_enabled
Create Date: 2026-10-05 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "068_physical_scan_assigned_bins"
down_revision: Union[str, Sequence[str], None] = "067_warehouse_rfid_enabled"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("physical_scan_sessions")]
    if "storage_location_code" not in columns:
        op.add_column("physical_scan_sessions", sa.Column("storage_location_code", sa.String(length=64), nullable=True))
    if "assigned_bins" not in columns:
        op.add_column("physical_scan_sessions", sa.Column("assigned_bins", sa.Text(), nullable=True))


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("physical_scan_sessions")]
    if "assigned_bins" in columns:
        op.drop_column("physical_scan_sessions", "assigned_bins")
    if "storage_location_code" in columns:
        op.drop_column("physical_scan_sessions", "storage_location_code")
