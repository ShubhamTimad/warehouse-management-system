"""Create Storage Location Master table."""

from alembic import op
import sqlalchemy as sa

revision = "049"
down_revision = "048"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "storage_locations",
        sa.Column(
            "id",
            sa.UUID(),
            nullable=False,
        ),
        sa.Column(
            "storage_location_code",
            sa.String(length=64),
            nullable=False,
        ),
        sa.Column(
            "storage_location_name",
            sa.String(length=255),
            nullable=False,
        ),
        sa.Column(
            "description",
            sa.Text(),
            nullable=True,
        ),
        sa.Column(
            "warehouse_id",
            sa.UUID(),
            nullable=False,
        ),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.true(),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.ForeignKeyConstraint(
            ["warehouse_id"],
            ["warehouses.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "warehouse_id",
            "storage_location_code",
            name="uq_storage_location_wh_code",
        ),
    )

    op.create_index(
        op.f("ix_storage_locations_storage_location_code"),
        "storage_locations",
        ["storage_location_code"],
        unique=False,
    )

    op.create_index(
        op.f("ix_storage_locations_warehouse_id"),
        "storage_locations",
        ["warehouse_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_storage_locations_warehouse_id"),
        table_name="storage_locations",
    )

    op.drop_index(
        op.f("ix_storage_locations_storage_location_code"),
        table_name="storage_locations",
    )

    op.drop_table("storage_locations")