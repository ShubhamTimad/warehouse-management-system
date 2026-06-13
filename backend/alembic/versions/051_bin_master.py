"""Create Bin Master table."""

from alembic import op
import sqlalchemy as sa

revision = "051"
down_revision = "050"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bins",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("bin_code", sa.String(length=64), nullable=False),
        sa.Column("bin_name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("storage_type_id", sa.UUID(), nullable=False),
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
            ["storage_type_id"],
            ["storage_types.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "storage_type_id",
            "bin_code",
            name="uq_bin_storage_type_code",
        ),
    )

    op.create_index(
        op.f("ix_bins_bin_code"),
        "bins",
        ["bin_code"],
        unique=False,
    )

    op.create_index(
        op.f("ix_bins_storage_type_id"),
        "bins",
        ["storage_type_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_bins_storage_type_id"),
        table_name="bins",
    )

    op.drop_index(
        op.f("ix_bins_bin_code"),
        table_name="bins",
    )

    op.drop_table("bins")

