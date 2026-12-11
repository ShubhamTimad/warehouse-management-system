"""Add current_bin_id to warehouse_labels."""

from alembic import op
import sqlalchemy as sa

revision = "074_label_current_bin_id"
down_revision = "073_transfer_orders"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "warehouse_labels",
        sa.Column("current_bin_id", sa.Uuid(), nullable=True),
    )
    op.create_foreign_key(
        "fk_warehouse_labels_current_bin_id_bins",
        "warehouse_labels",
        "bins",
        ["current_bin_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_warehouse_labels_current_bin_id",
        "warehouse_labels",
        ["current_bin_id"],
    )


def downgrade():
    op.drop_index("ix_warehouse_labels_current_bin_id", table_name="warehouse_labels")
    op.drop_constraint(
        "fk_warehouse_labels_current_bin_id_bins",
        "warehouse_labels",
        type_="foreignkey",
    )
    op.drop_column("warehouse_labels", "current_bin_id")
