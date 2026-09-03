"""role ↔ warehouse association for WH scope on roles

Revision ID: 063_role_warehouses
Revises: 062_material_fields
Create Date: 2026-09-03 22:35:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "063_role_warehouses"
down_revision: Union[str, Sequence[str], None] = "062_material_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "role_warehouses",
        sa.Column("role_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["role_id"], ["roles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("role_id", "warehouse_id"),
    )


def downgrade() -> None:
    op.drop_table("role_warehouses")
