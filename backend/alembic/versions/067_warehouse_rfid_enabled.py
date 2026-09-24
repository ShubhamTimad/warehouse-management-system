"""Add is_rfid_enabled to warehouses table.

Revision ID: 067_warehouse_rfid_enabled
Revises: 066_warehouse_qi_enabled
Create Date: 2026-09-15 16:55:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "067_warehouse_rfid_enabled"
down_revision: Union[str, Sequence[str], None] = "066_warehouse_qi_enabled"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]
    if "is_rfid_enabled" not in columns:
        op.add_column(
            "warehouses",
            sa.Column(
                "is_rfid_enabled",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("false"),
            ),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]
    if "is_rfid_enabled" in columns:
        op.drop_column("warehouses", "is_rfid_enabled")
