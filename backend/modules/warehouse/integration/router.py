from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.auth import CurrentUser
from db.session import get_db
from modules.warehouse.integration.service import IntegrationService

router = APIRouter(prefix="/integration", tags=["system-integration"])


def get_integration_service(db: Session = Depends(get_db)) -> IntegrationService:
    return IntegrationService(db)


class IntegrationSettingsPayload(BaseModel):
    inbound_base_url: str | None = None
    log_retention_days: int | None = 90
    owners: list[dict[str, Any]] | None = None
    client_id: str | None = None
    client_secret: str | None = None
    outbound_enabled: bool | None = False
    outbound_target_system: str | None = "SAP S/4HANA"
    outbound_data_api: str | None = None
    outbound_token_api: str | None = None
    outbound_retries: int | None = 3


@router.get("/inbound", summary="List Inbound Integration Logs")
def get_inbound_logs(
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
    query: str | None = Query(default=None),
    search: str | None = Query(default=None),
    doc_id: str | None = Query(default=None),
    error: str | None = Query(default=None),
    source: str | None = Query(default=None),
    status: str | None = Query(default=None),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    page: int | None = Query(default=None),
    page_size: int | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    effective_limit = page_size if page_size and page_size > 0 else limit
    effective_offset = ((page - 1) * effective_limit) if page and page > 0 else offset
    effective_query = search or query or doc_id
    return svc.list_inbound(
        query=effective_query,
        source=source,
        status_filter=status,
        error_filter=error,
        date_from=date_from,
        date_to=date_to,
        limit=effective_limit,
        offset=effective_offset,
    )


@router.get("/outbound", summary="List Outbound Integration Logs")
def get_outbound_logs(
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
    query: str | None = Query(default=None),
    search: str | None = Query(default=None),
    event_type: str | None = Query(default=None),
    status: str | None = Query(default=None),
    page: int | None = Query(default=None),
    page_size: int | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    effective_limit = page_size if page_size and page_size > 0 else limit
    effective_offset = ((page - 1) * effective_limit) if page and page > 0 else offset
    effective_query = search or query
    return svc.list_outbound(
        query=effective_query,
        event_type=event_type,
        status_filter=status,
        limit=effective_limit,
        offset=effective_offset,
    )


@router.get("/settings", summary="Get Integration Settings")
def get_integration_settings(
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
) -> dict[str, Any]:
    return svc.get_settings()


@router.put("/settings", summary="Update Integration Settings")
def update_integration_settings(
    payload: IntegrationSettingsPayload,
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
) -> dict[str, Any]:
    return svc.save_settings(payload.model_dump(exclude_unset=True))


@router.post("/settings/rotate-secret", summary="Rotate Client Secret")
def rotate_client_secret(
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
) -> dict[str, Any]:
    return svc.rotate_secret()


@router.post("/inbound/{log_id}/retry", summary="Re-process Inbound Transaction")
def reprocess_inbound_log(
    log_id: uuid.UUID,
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
) -> dict[str, Any]:
    res = svc.reprocess_inbound(log_id)
    if "error" in res:
        raise HTTPException(status_code=404, detail=res["error"])
    return res


@router.post("/outbound/{log_id}/retry", summary="Retry Outbound Event")
def retry_outbound_log(
    log_id: uuid.UUID,
    svc: Annotated[IntegrationService, Depends(get_integration_service)],
) -> dict[str, Any]:
    res = svc.retry_outbound(log_id)
    if "error" in res:
        raise HTTPException(status_code=404, detail=res["error"])
    return res
