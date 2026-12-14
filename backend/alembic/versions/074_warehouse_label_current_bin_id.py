"""Add current_bin_id to warehouse_labels."""

from alembic import op
import sqlalchemy as sa

revision = "074_label_current_bin_id"
down_revision = "073_transfer_orders"
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("warehouse_labels")}
    foreign_keys = inspector.get_foreign_keys("warehouse_labels")
    indexes = {index["name"] for index in inspector.get_indexes("warehouse_labels")}
    if "current_bin_id" not in columns:
        op.add_column(
            "warehouse_labels",
            sa.Column("current_bin_id", sa.Uuid(), nullable=True),
        )
    if not any(fk["constrained_columns"] == ["current_bin_id"] and fk["referred_table"] == "bins" and fk["referred_columns"] == ["id"] for fk in foreign_keys):
        op.create_foreign_key(
            "fk_warehouse_labels_current_bin_id_bins",
            "warehouse_labels",
            "bins",
            ["current_bin_id"],
            ["id"],
            ondelete="SET NULL",
        )
    if "ix_warehouse_labels_current_bin_id" not in indexes:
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
