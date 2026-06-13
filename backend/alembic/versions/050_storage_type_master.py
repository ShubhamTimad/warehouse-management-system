"""Create Storage Type Master table."""

from alembic import op
import sqlalchemy as sa

revision = "050"
down_revision = "049"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "storage_types",
        sa.Column(
            "id",
            sa.UUID(),
            nullable=False,
        ),
        sa.Column(
            "storage_type_code",
            sa.String(length=64),
            nullable=False,
        ),
        sa.Column(
            "storage_type_name",
            sa.String(length=255),
            nullable=False,
        ),
        sa.Column(
            "description",
            sa.Text(),
            nullable=True,
        ),
        sa.Column(
            "storage_location_id",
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
            ["storage_location_id"],
            ["storage_locations.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "storage_location_id",
            "storage_type_code",
            name="uq_storage_type_location_code",
        ),
    )

    op.create_index(
        op.f("ix_storage_types_storage_type_code"),
        "storage_types",
        ["storage_type_code"],
        unique=False,
    )

    op.create_index(
        op.f("ix_storage_types_storage_location_id"),
        "storage_types",
        ["storage_location_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_storage_types_storage_location_id"),
        table_name="storage_types",
    )

    op.drop_index(
        op.f("ix_storage_types_storage_type_code"),
        table_name="storage_types",
    )

    op.drop_table("storage_types")

