"""Create integration_inbound_logs and integration_outbound_logs tables.

Revision ID: 070_integration_logs
Revises: 069_material_attachment
Create Date: 2026-11-20 11:30:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "070_integration_logs"
down_revision: Union[str, Sequence[str], None] = "069_material_attachment"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    tables = inspector.get_table_names()

    if "integration_inbound_logs" not in tables:
        op.create_table(
            "integration_inbound_logs",
            sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
            sa.Column("transaction_code", sa.String(length=64), nullable=False, unique=True),
            sa.Column("source_system", sa.String(length=64), nullable=False, server_default="SAP S/4HANA"),
            sa.Column("event_type", sa.String(length=64), nullable=False),
            sa.Column("business_reference", sa.String(length=128), nullable=True),
            sa.Column("correlation_id", sa.String(length=128), nullable=True),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="PROCESSED"),
            sa.Column("http_status_code", sa.Integer(), nullable=False, server_default="200"),
            sa.Column("received_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("request_headers", sa.JSON(), nullable=True),
            sa.Column("request_payload", sa.JSON(), nullable=True),
            sa.Column("response_payload", sa.JSON(), nullable=True),
        )
        op.create_index("ix_integration_inbound_logs_code", "integration_inbound_logs", ["transaction_code"])
        op.create_index("ix_integration_inbound_logs_business_ref", "integration_inbound_logs", ["business_reference"])
        op.create_index("ix_integration_inbound_logs_status", "integration_inbound_logs", ["status"])

    if "integration_outbound_logs" not in tables:
        op.create_table(
            "integration_outbound_logs",
            sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
            sa.Column("transaction_code", sa.String(length=64), nullable=False, unique=True),
            sa.Column("target_system", sa.String(length=64), nullable=False, server_default="SAP S/4HANA"),
            sa.Column("event_type", sa.String(length=64), nullable=False),
            sa.Column("wms_document_no", sa.String(length=128), nullable=True),
            sa.Column("correlation_id", sa.String(length=128), nullable=True),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="SENT_OK"),
            sa.Column("retries", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("max_retries", sa.Integer(), nullable=False, server_default="3"),
            sa.Column("duration_ms", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("data_sent", sa.JSON(), nullable=True),
            sa.Column("api_response", sa.JSON(), nullable=True),
        )
        op.create_index("ix_integration_outbound_logs_code", "integration_outbound_logs", ["transaction_code"])
        op.create_index("ix_integration_outbound_logs_wms_doc", "integration_outbound_logs", ["wms_document_no"])
        op.create_index("ix_integration_outbound_logs_status", "integration_outbound_logs", ["status"])


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    tables = inspector.get_table_names()
    if "integration_outbound_logs" in tables:
        op.drop_table("integration_outbound_logs")
    if "integration_inbound_logs" in tables:
        op.drop_table("integration_inbound_logs")

