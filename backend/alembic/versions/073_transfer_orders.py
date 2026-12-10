"""Web transfer orders and resumable mobile execution."""
from alembic import op
import sqlalchemy as sa
revision = "073_transfer_orders"
down_revision = "072_qi_one_per_gr"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("transfer_orders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("order_no", sa.String(64), nullable=False, unique=True),
        sa.Column("transfer_type", sa.String(32), nullable=False),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("source_warehouse_id", sa.Uuid(), sa.ForeignKey("warehouses.id"), nullable=False),
        sa.Column("destination_warehouse_id", sa.Uuid(), sa.ForeignKey("warehouses.id"), nullable=False),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("data", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    for field in ("source_warehouse_id", "destination_warehouse_id"):
        op.create_index("ix_transfer_orders_" + field, "transfer_orders", [field])


def downgrade():
    op.drop_table("transfer_orders")
