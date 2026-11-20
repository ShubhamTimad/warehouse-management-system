from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    DateTime,
    Integer,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from db.base import Base


class IntegrationInboundLog(Base):
    __tablename__ = "integration_inbound_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    source_system: Mapped[str] = mapped_column(String(64), nullable=False, default="SAP S/4HANA")
    event_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    business_reference: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    correlation_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="PROCESSED", index=True)
    http_status_code: Mapped[int] = mapped_column(Integer, nullable=False, default=200)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    request_headers: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    request_payload: Mapped[Any | None] = mapped_column(JSON, nullable=True)
    response_payload: Mapped[Any | None] = mapped_column(JSON, nullable=True)


class IntegrationOutboundLog(Base):
    __tablename__ = "integration_outbound_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    target_system: Mapped[str] = mapped_column(String(64), nullable=False, default="SAP S/4HANA")
    event_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    wms_document_no: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    correlation_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="SENT_OK", index=True)
    retries: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_retries: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_sent: Mapped[Any | None] = mapped_column(JSON, nullable=True)
    api_response: Mapped[Any | None] = mapped_column(JSON, nullable=True)

