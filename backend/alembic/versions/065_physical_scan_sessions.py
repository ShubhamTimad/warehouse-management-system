"""Add physical scan sessions for simplified PI scanning.

Revision ID: 065_physical_scan_sessions
Revises: 064_bins_rack_fk
Create Date: 2026-09-07 01:05:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "065_physical_scan_sessions"
down_revision: Union[str, Sequence[str], None] = "064_bins_rack_fk"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "physical_scan_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("session_no", sa.String(length=64), nullable=False),
        sa.Column("warehouse_code", sa.String(length=64), nullable=False),
        sa.Column("plant_code", sa.String(length=64), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("session_no", name="uq_physical_scan_sessions_session_no"),
    )
    op.create_index("ix_physical_scan_sessions_warehouse_code", "physical_scan_sessions", ["warehouse_code"])
    op.create_index("ix_physical_scan_sessions_status", "physical_scan_sessions", ["status"])
    op.create_index("ix_physical_scan_sessions_started_at", "physical_scan_sessions", ["started_at"])

    op.create_table(
        "physical_scan_lines",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "session_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("physical_scan_sessions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("bin_code", sa.String(length=64), nullable=False),
        sa.Column("material_code", sa.String(length=64), nullable=False),
        sa.Column("material_name", sa.String(length=255), nullable=True),
        sa.Column("uom", sa.String(length=32), nullable=False, server_default="EA"),
        sa.Column("quantity", sa.Numeric(18, 3), nullable=False, server_default="1"),
        sa.Column("serial_number", sa.String(length=255), nullable=True),
        sa.Column("scanned_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("scanned_by_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_physical_scan_lines_session_id", "physical_scan_lines", ["session_id"])
    op.create_index("ix_physical_scan_lines_bin_code", "physical_scan_lines", ["bin_code"])
    op.create_index("ix_physical_scan_lines_material_code", "physical_scan_lines", ["material_code"])


def downgrade() -> None:
    op.drop_index("ix_physical_scan_lines_material_code", table_name="physical_scan_lines")
    op.drop_index("ix_physical_scan_lines_bin_code", table_name="physical_scan_lines")
    op.drop_index("ix_physical_scan_lines_session_id", table_name="physical_scan_lines")
    op.drop_table("physical_scan_lines")
    op.drop_index("ix_physical_scan_sessions_started_at", table_name="physical_scan_sessions")
    op.drop_index("ix_physical_scan_sessions_status", table_name="physical_scan_sessions")
    op.drop_index("ix_physical_scan_sessions_warehouse_code", table_name="physical_scan_sessions")
    op.drop_table("physical_scan_sessions")
