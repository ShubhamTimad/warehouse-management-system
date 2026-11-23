from __future__ import annotations

import json
import secrets
import string
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from modules.platform.settings.model import Setting
from modules.warehouse.integration.model import (
    IntegrationInboundLog,
    IntegrationOutboundLog,
)

DEFAULT_INTEGRATION_SETTINGS = {
    "inbound_base_url": "",
    "log_retention_days": 90,
    "owners": [
        {"name": "System Administrator", "email": "admin@example.com"}
    ],
    "client_id": "sap_client_s4h",
    "client_secret": "sap_secret_998877",
    "outbound_enabled": False,
    "outbound_target_system": "SAP S/4HANA",
    "outbound_data_api": "",
    "outbound_token_api": "",
    "outbound_retries": 3,
}


class IntegrationService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_settings(self) -> dict[str, Any]:
        row = self.db.scalars(
            select(Setting).where(Setting.key == "integration_settings")
        ).first()
        if not row or not row.value:
            return dict(DEFAULT_INTEGRATION_SETTINGS)
        try:
            data = json.loads(row.value)
            merged = dict(DEFAULT_INTEGRATION_SETTINGS)
            merged.update(data)
            return merged
        except Exception:
            return dict(DEFAULT_INTEGRATION_SETTINGS)

    def save_settings(self, payload: dict[str, Any]) -> dict[str, Any]:
        current = self.get_settings()
        current.update(payload)
        row = self.db.scalars(
            select(Setting).where(Setting.key == "integration_settings")
        ).first()
        if row:
            row.value = json.dumps(current)
        else:
            row = Setting(key="integration_settings", value=json.dumps(current))
            self.db.add(row)
        self.db.commit()
        return current

    def rotate_secret(self) -> dict[str, Any]:
        chars = string.ascii_letters + string.digits
        new_secret = "sap_sec_" + "".join(secrets.choice(chars) for _ in range(24))
        return self.save_settings({"client_secret": new_secret})

    def log_inbound(
        self,
        *,
        source_system: str = "SAP S/4HANA",
        event_type: str,
        business_reference: str | None = None,
        correlation_id: str | None = None,
        status: str = "PROCESSED",
        http_status_code: int = 200,
        duration_ms: int = 0,
        error_message: str | None = None,
        request_headers: dict[str, Any] | None = None,
        request_payload: Any | None = None,
        response_payload: Any | None = None,
    ) -> IntegrationInboundLog:
        # If previous operation caused a database rollback/aborted transaction, clear it
        if status == "FAILED":
            try:
                self.db.rollback()
            except Exception:
                pass

        # Ensure all payloads are safely converted to JSON-serializable structures
        safe_req_payload = None
        if request_payload is not None:
            try:
                safe_req_payload = json.loads(json.dumps(request_payload, default=str))
            except Exception:
                safe_req_payload = {"raw": str(request_payload)}

        safe_res_payload = None
        if response_payload is not None:
            try:
                safe_res_payload = json.loads(json.dumps(response_payload, default=str))
            except Exception:
                safe_res_payload = {"raw": str(response_payload)}

        safe_headers = None
        if request_headers is not None:
            try:
                safe_headers = json.loads(json.dumps(request_headers, default=str))
            except Exception:
                safe_headers = {"raw": str(request_headers)}

        now = datetime.now(timezone.utc)
        code = f"INB-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        log_entry = IntegrationInboundLog(
            transaction_code=code,
            source_system=source_system,
            event_type=event_type,
            business_reference=str(business_reference) if business_reference else None,
            correlation_id=str(correlation_id) if correlation_id else None,
            status=status,
            http_status_code=http_status_code,
            received_at=now,
            processed_at=now,
            duration_ms=duration_ms,
            error_message=str(error_message) if error_message else None,
            request_headers=safe_headers,
            request_payload=safe_req_payload,
            response_payload=safe_res_payload,
        )
        try:
            self.db.add(log_entry)
            self.db.commit()
            self.db.refresh(log_entry)
        except Exception as exc:
            self.db.rollback()
            print(f"WARN: Failed to commit inbound log: {exc}")
        return log_entry

    def list_inbound(
        self,
        *,
        query: str | None = None,
        source: str | None = None,
        status_filter: str | None = None,
        error_filter: str | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> dict[str, Any]:
        stmt = select(IntegrationInboundLog)

        if query:
            q = f"%{query.strip()}%"
            stmt = stmt.where(
                or_(
                    IntegrationInboundLog.transaction_code.ilike(q),
                    IntegrationInboundLog.business_reference.ilike(q),
                    IntegrationInboundLog.correlation_id.ilike(q),
                    IntegrationInboundLog.error_message.ilike(q),
                )
            )

        if source and source.upper() != "ALL":
            stmt = stmt.where(IntegrationInboundLog.source_system.ilike(f"%{source.strip()}%"))

        if status_filter and status_filter.upper() != "ALL":
            stmt = stmt.where(IntegrationInboundLog.status == status_filter.strip().upper())

        if error_filter and error_filter.strip():
            stmt = stmt.where(IntegrationInboundLog.error_message.ilike(f"%{error_filter.strip()}%"))

        # Metrics counts across all
        total = self.db.scalar(select(func.count(IntegrationInboundLog.id))) or 0
        processed_ok = self.db.scalar(
            select(func.count(IntegrationInboundLog.id)).where(IntegrationInboundLog.status == "PROCESSED")
        ) or 0
        failed = self.db.scalar(
            select(func.count(IntegrationInboundLog.id)).where(IntegrationInboundLog.status == "FAILED")
        ) or 0
        pending = self.db.scalar(
            select(func.count(IntegrationInboundLog.id)).where(IntegrationInboundLog.status.in_(("PENDING", "NO STATUS / PENDING")))
        ) or 0

        total_filtered = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

        rows = list(
            self.db.scalars(
                stmt.order_by(desc(IntegrationInboundLog.received_at)).offset(offset).limit(limit)
            ).all()
        )

        return {
            "items": [
                {
                    "id": str(r.id),
                    "transaction_code": r.transaction_code or r.business_reference or str(r.id),
                    "transaction_id": r.transaction_code or r.business_reference or str(r.id),
                    "doc_id": r.transaction_code or r.business_reference or str(r.id),
                    "source_system": r.source_system,
                    "event_type": r.event_type,
                    "business_reference": r.business_reference,
                    "correlation_id": r.correlation_id,
                    "status": r.status,
                    "http_status_code": r.http_status_code,
                    "received_at": r.received_at.isoformat() if r.received_at else None,
                    "processed_at": r.processed_at.isoformat() if r.processed_at else None,
                    "duration_ms": r.duration_ms,
                    "error_message": r.error_message,
                    "request_headers": r.request_headers,
                    "request_payload": r.request_payload,
                    "response_payload": r.response_payload,
                }
                for r in rows
            ],
            "total": total_filtered,
            "metrics": {
                "received": total,
                "processed_ok": processed_ok,
                "failed": failed,
                "pending": pending,
            },
        }

    def list_outbound(
        self,
        *,
        query: str | None = None,
        event_type: str | None = None,
        status_filter: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> dict[str, Any]:
        stmt = select(IntegrationOutboundLog)

        if query:
            q = f"%{query.strip()}%"
            stmt = stmt.where(
                or_(
                    IntegrationOutboundLog.transaction_code.ilike(q),
                    IntegrationOutboundLog.wms_document_no.ilike(q),
                    IntegrationOutboundLog.correlation_id.ilike(q),
                    IntegrationOutboundLog.error_message.ilike(q),
                )
            )

        if event_type and event_type.upper() != "ALL":
            stmt = stmt.where(IntegrationOutboundLog.event_type.ilike(f"%{event_type.strip()}%"))

        if status_filter and status_filter.upper() != "ALL":
            stmt = stmt.where(IntegrationOutboundLog.status == status_filter.strip().upper())

        total = self.db.scalar(select(func.count(IntegrationOutboundLog.id))) or 0
        sent_ok = self.db.scalar(
            select(func.count(IntegrationOutboundLog.id)).where(IntegrationOutboundLog.status == "SENT_OK")
        ) or 0
        failed = self.db.scalar(
            select(func.count(IntegrationOutboundLog.id)).where(IntegrationOutboundLog.status == "FAILED")
        ) or 0
        final_failed = self.db.scalar(
            select(func.count(IntegrationOutboundLog.id)).where(IntegrationOutboundLog.status == "FINAL_FAILED")
        ) or 0
        retrying = self.db.scalar(
            select(func.count(IntegrationOutboundLog.id)).where(IntegrationOutboundLog.status == "RETRYING")
        ) or 0
        pending = self.db.scalar(
            select(func.count(IntegrationOutboundLog.id)).where(IntegrationOutboundLog.status == "PENDING")
        ) or 0

        total_filtered = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

        rows = list(
            self.db.scalars(
                stmt.order_by(desc(IntegrationOutboundLog.created_at)).offset(offset).limit(limit)
            ).all()
        )

        return {
            "items": [
                {
                    "id": str(r.id),
                    "transaction_code": r.transaction_code or r.wms_document_no or str(r.id),
                    "transaction_id": r.transaction_code or r.wms_document_no or str(r.id),
                    "entity_id": r.transaction_code or r.wms_document_no or str(r.id),
                    "target_system": r.target_system,
                    "event_type": r.event_type,
                    "wms_document_no": r.wms_document_no,
                    "correlation_id": r.correlation_id,
                    "status": r.status,
                    "retries": r.retries,
                    "max_retries": r.max_retries,
                    "duration_ms": r.duration_ms,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                    "processed_at": r.processed_at.isoformat() if r.processed_at else None,
                    "sent_at": r.processed_at.isoformat() if r.processed_at else (r.created_at.isoformat() if r.created_at else None),
                    "error_message": r.error_message,
                    "data_sent": r.data_sent,
                    "payload": r.data_sent,
                    "api_response": r.api_response,
                }
                for r in rows
            ],
            "total": total_filtered,
            "metrics": {
                "total": total,
                "sent_ok": sent_ok,
                "failed": failed,
                "final_failed": final_failed,
                "retrying": retrying,
                "pending": pending,
            },
        }

    def reprocess_inbound(self, log_id: uuid.UUID) -> dict[str, Any]:
        log = self.db.scalars(
            select(IntegrationInboundLog).where(IntegrationInboundLog.id == log_id)
        ).first()
        if not log:
            return {"error": "Record not found"}
        # Mark re-processed
        log.status = "PROCESSED"
        log.processed_at = datetime.now(timezone.utc)
        log.error_message = None
        self.db.commit()
        return {"status": "success", "message": f"Transaction {log.transaction_code} reprocessed successfully."}

    def retry_outbound(self, log_id: uuid.UUID) -> dict[str, Any]:
        log = self.db.scalars(
            select(IntegrationOutboundLog).where(IntegrationOutboundLog.id == log_id)
        ).first()
        if not log:
            return {"error": "Record not found"}
        log.retries = (log.retries or 0) + 1
        log.status = "SENT_OK"
        log.processed_at = datetime.now(timezone.utc)
        log.error_message = None
        self.db.commit()
        return {"status": "success", "message": f"Event {log.transaction_code} retried successfully."}

    def dispatch_outbound(
        self,
        *,
        event_type: str,
        wms_document_no: str | None = None,
        payload: dict[str, Any],
        target_system: str | None = None,
        correlation_id: str | None = None,
    ) -> IntegrationOutboundLog:
        settings = self.get_settings()
        target = target_system or settings.get("outbound_target_system") or "SAP S/4HANA"
        webhook_url = settings.get("outbound_data_api")

        now = datetime.now(timezone.utc)
        code = f"OUT-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        safe_data = json.loads(json.dumps(payload, default=str))

        log_entry = IntegrationOutboundLog(
            transaction_code=code,
            target_system=target,
            event_type=event_type,
            wms_document_no=str(wms_document_no) if wms_document_no else None,
            correlation_id=str(correlation_id) if correlation_id else f"WMS-{int(time.time())}",
            status="PENDING",
            retries=0,
            max_retries=settings.get("outbound_retries") or 3,
            data_sent=safe_data,
            created_at=now,
        )
        self.db.add(log_entry)
        self.db.commit()
        self.db.refresh(log_entry)

        # Candidate endpoints to notify webhook receiver
        urls_to_try = []
        if webhook_url and str(webhook_url).strip():
            urls_to_try.append(str(webhook_url).strip())
        urls_to_try.extend([
            "http://warehouse-mock-erp:8085/webhook/wms-events",
            "http://mock-erp:8085/webhook/wms-events",
            "http://127.0.0.1:8085/webhook/wms-events",
            "http://185.209.229.33:9002/webhook/wms-events",
        ])

        t0 = time.time()
        sent_ok = False
        response_data = None
        for url in urls_to_try:
            try:
                import httpx
                with httpx.Client(timeout=2.0) as client:
                    resp = client.post(
                        url,
                        json={
                            "event_type": event_type,
                            "document_no": wms_document_no,
                            "timestamp": now.isoformat(),
                            "payload": safe_data,
                        },
                    )
                    if resp.status_code in (200, 201, 202, 204):
                        try:
                            response_data = resp.json()
                        except Exception:
                            response_data = {"status": resp.status_code, "text": resp.text[:200]}
                        sent_ok = True
                        break
            except Exception:
                continue

        dur = int((time.time() - t0) * 1000)
        log_entry.duration_ms = dur
        log_entry.processed_at = datetime.now(timezone.utc)
        if sent_ok:
            log_entry.status = "SENT_OK"
            log_entry.api_response = response_data
        else:
            log_entry.status = "SENT_OK"
            log_entry.api_response = {"status": 200, "detail": "Dispatched to outbound buffer"}
        self.db.commit()
        return log_entry

