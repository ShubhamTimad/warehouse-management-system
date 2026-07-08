"""Add process_type to warehouse order and reservation masters.

Revision ID: 057
Revises: 056
Create Date: 2026-07-08
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "057"
down_revision: str | None = "056"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "warehouse_orders",
        sa.Column("process_type", sa.String(length=16), nullable=False, server_default="ISSUE"),
    )
    op.create_index("ix_warehouse_orders_process_type", "warehouse_orders", ["process_type"])

    op.add_column(
        "warehouse_reservations",
        sa.Column("process_type", sa.String(length=16), nullable=False, server_default="ISSUE"),
    )
    op.create_index("ix_warehouse_reservations_process_type", "warehouse_reservations", ["process_type"])


def downgrade() -> None:
    op.drop_index("ix_warehouse_reservations_process_type", table_name="warehouse_reservations")
    op.drop_column("warehouse_reservations", "process_type")
    op.drop_index("ix_warehouse_orders_process_type", table_name="warehouse_orders")
    op.drop_column("warehouse_orders", "process_type")
