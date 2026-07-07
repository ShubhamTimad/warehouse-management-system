"""Create warehouse barcode, label event, and scan history tables.

Revision ID: 054
Revises: 053
Create Date: 2026-07-07
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "054"
down_revision: str | None = "053"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "warehouse_label_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("label_id", sa.Uuid(), nullable=True),
        sa.Column("label_no", sa.String(length=64), nullable=True),
        sa.Column("event_type", sa.String(length=32), nullable=False),
        sa.Column("label_technology", sa.String(length=32), nullable=True),
        sa.Column("print_format", sa.String(length=32), nullable=True),
        sa.Column("printer_name", sa.String(length=255), nullable=True),
        sa.Column("reprint_policy", sa.String(length=64), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("barcode_value", sa.Text(), nullable=True),
        sa.Column("qr_value", sa.Text(), nullable=True),
        sa.Column("details_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["label_id"], ["warehouse_labels.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_warehouse_label_events_label_id", "warehouse_label_events", ["label_id"])
    op.create_index("ix_warehouse_label_events_label_no", "warehouse_label_events", ["label_no"])
    op.create_index("ix_warehouse_label_events_event_type", "warehouse_label_events", ["event_type"])
    op.create_index("ix_warehouse_label_events_created_at", "warehouse_label_events", ["created_at"])

    op.create_table(
        "warehouse_code_scan_history",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("process_type", sa.String(length=32), nullable=False),
        sa.Column("scan_type", sa.String(length=32), nullable=False),
        sa.Column("scan_value", sa.Text(), nullable=False),
        sa.Column("parsed_type", sa.String(length=32), nullable=True),
        sa.Column("parsed_code", sa.String(length=255), nullable=True),
        sa.Column("matched_entity_type", sa.String(length=64), nullable=True),
        sa.Column("matched_entity_id", sa.String(length=64), nullable=True),
        sa.Column("matched_entity_code", sa.String(length=255), nullable=True),
        sa.Column("is_valid", sa.Boolean(), nullable=False),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("task_id", sa.Uuid(), nullable=True),
        sa.Column("document_id", sa.Uuid(), nullable=True),
        sa.Column("context_json", sa.JSON(), nullable=True),
        sa.Column("scanned_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("scanned_by_user_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["document_id"], ["warehouse_documents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["scanned_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["task_id"], ["warehouse_tasks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_warehouse_code_scan_history_process_type", "warehouse_code_scan_history", ["process_type"])
    op.create_index("ix_warehouse_code_scan_history_scan_type", "warehouse_code_scan_history", ["scan_type"])
    op.create_index("ix_warehouse_code_scan_history_task_id", "warehouse_code_scan_history", ["task_id"])
    op.create_index("ix_warehouse_code_scan_history_document_id", "warehouse_code_scan_history", ["document_id"])
    op.create_index("ix_warehouse_code_scan_history_scanned_at", "warehouse_code_scan_history", ["scanned_at"])


def downgrade() -> None:
    op.drop_index("ix_warehouse_code_scan_history_scanned_at", table_name="warehouse_code_scan_history")
    op.drop_index("ix_warehouse_code_scan_history_document_id", table_name="warehouse_code_scan_history")
    op.drop_index("ix_warehouse_code_scan_history_task_id", table_name="warehouse_code_scan_history")
    op.drop_index("ix_warehouse_code_scan_history_scan_type", table_name="warehouse_code_scan_history")
    op.drop_index("ix_warehouse_code_scan_history_process_type", table_name="warehouse_code_scan_history")
    op.drop_table("warehouse_code_scan_history")

    op.drop_index("ix_warehouse_label_events_created_at", table_name="warehouse_label_events")
    op.drop_index("ix_warehouse_label_events_event_type", table_name="warehouse_label_events")
    op.drop_index("ix_warehouse_label_events_label_no", table_name="warehouse_label_events")
    op.drop_index("ix_warehouse_label_events_label_id", table_name="warehouse_label_events")
    op.drop_table("warehouse_label_events")
