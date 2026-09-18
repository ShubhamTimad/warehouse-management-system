"""Add is_quality_inspection_enabled to warehouses table.

Revision ID: 066_warehouse_qi_enabled
Revises: 065_physical_scan_sessions
Create Date: 2026-09-11 16:45:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "066_warehouse_qi_enabled"
down_revision: Union[str, Sequence[str], None] = "065_physical_scan_sessions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]
    if "is_quality_inspection_enabled" not in columns:
        op.add_column(
            "warehouses",
            sa.Column(
                "is_quality_inspection_enabled",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("false"),
            ),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]
    if "is_quality_inspection_enabled" in columns:
        op.drop_column("warehouses", "is_quality_inspection_enabled")
