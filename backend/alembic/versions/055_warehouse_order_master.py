"""Create warehouse order master tables.

Revision ID: 055
Revises: 054
Create Date: 2026-07-08
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "055"
down_revision: str | None = "054"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "warehouse_orders",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("order_number", sa.String(length=64), nullable=False),
        sa.Column("order_date", sa.Date(), nullable=False),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(), nullable=True),
        sa.Column("external_reference_no", sa.String(length=128), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("source_system", sa.String(length=32), nullable=False, server_default="MANUAL"),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["plant_id"], ["org_units.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_number", name="uq_warehouse_orders_order_number"),
    )
    op.create_index("ix_warehouse_orders_order_number", "warehouse_orders", ["order_number"])
    op.create_index("ix_warehouse_orders_plant_id", "warehouse_orders", ["plant_id"])
    op.create_index("ix_warehouse_orders_warehouse_id", "warehouse_orders", ["warehouse_id"])
    op.create_index("ix_warehouse_orders_external_reference_no", "warehouse_orders", ["external_reference_no"])
    op.create_index("ix_warehouse_orders_status", "warehouse_orders", ["status"])

    op.create_table(
        "warehouse_order_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("warehouse_order_id", sa.Uuid(), nullable=False),
        sa.Column("line_no", sa.Integer(), nullable=False),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("quantity", sa.Numeric(18, 3), nullable=False),
        sa.Column("issued_quantity", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("returned_quantity", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("open_quantity", sa.Numeric(18, 3), nullable=False),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("item_text", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["warehouse_order_id"], ["warehouse_orders.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("warehouse_order_id", "line_no", name="uq_warehouse_order_items_order_line"),
    )
    op.create_index("ix_warehouse_order_items_warehouse_order_id", "warehouse_order_items", ["warehouse_order_id"])
    op.create_index("ix_warehouse_order_items_material_id", "warehouse_order_items", ["material_id"])


def downgrade() -> None:
    op.drop_index("ix_warehouse_order_items_material_id", table_name="warehouse_order_items")
    op.drop_index("ix_warehouse_order_items_warehouse_order_id", table_name="warehouse_order_items")
    op.drop_table("warehouse_order_items")

    op.drop_index("ix_warehouse_orders_status", table_name="warehouse_orders")
    op.drop_index("ix_warehouse_orders_external_reference_no", table_name="warehouse_orders")
    op.drop_index("ix_warehouse_orders_warehouse_id", table_name="warehouse_orders")
    op.drop_index("ix_warehouse_orders_plant_id", table_name="warehouse_orders")
    op.drop_index("ix_warehouse_orders_order_number", table_name="warehouse_orders")
    op.drop_table("warehouse_orders")
