"""Create warehouse reservation master tables.

Revision ID: 056
Revises: 055
Create Date: 2026-07-08
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "056"
down_revision: str | None = "055"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "warehouse_reservations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("reservation_number", sa.String(length=64), nullable=False),
        sa.Column("reservation_date", sa.Date(), nullable=False),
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
        sa.UniqueConstraint("reservation_number", name="uq_warehouse_reservations_reservation_number"),
    )
    op.create_index("ix_warehouse_reservations_reservation_number", "warehouse_reservations", ["reservation_number"])
    op.create_index("ix_warehouse_reservations_plant_id", "warehouse_reservations", ["plant_id"])
    op.create_index("ix_warehouse_reservations_warehouse_id", "warehouse_reservations", ["warehouse_id"])
    op.create_index("ix_warehouse_reservations_external_reference_no", "warehouse_reservations", ["external_reference_no"])
    op.create_index("ix_warehouse_reservations_status", "warehouse_reservations", ["status"])

    op.create_table(
        "warehouse_reservation_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("warehouse_reservation_id", sa.Uuid(), nullable=False),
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
        sa.ForeignKeyConstraint(["warehouse_reservation_id"], ["warehouse_reservations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("warehouse_reservation_id", "line_no", name="uq_warehouse_reservation_items_line"),
    )
    op.create_index(
        "ix_warehouse_reservation_items_warehouse_reservation_id",
        "warehouse_reservation_items",
        ["warehouse_reservation_id"],
    )
    op.create_index("ix_warehouse_reservation_items_material_id", "warehouse_reservation_items", ["material_id"])


def downgrade() -> None:
    op.drop_index("ix_warehouse_reservation_items_material_id", table_name="warehouse_reservation_items")
    op.drop_index("ix_warehouse_reservation_items_warehouse_reservation_id", table_name="warehouse_reservation_items")
    op.drop_table("warehouse_reservation_items")

    op.drop_index("ix_warehouse_reservations_status", table_name="warehouse_reservations")
    op.drop_index("ix_warehouse_reservations_external_reference_no", table_name="warehouse_reservations")
    op.drop_index("ix_warehouse_reservations_warehouse_id", table_name="warehouse_reservations")
    op.drop_index("ix_warehouse_reservations_plant_id", table_name="warehouse_reservations")
    op.drop_index("ix_warehouse_reservations_reservation_number", table_name="warehouse_reservations")
    op.drop_table("warehouse_reservations")
