from __future__ import annotations

import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    PhysicalScanComparePublic,
    PhysicalScanDateComparePublic,
    PhysicalScanLineCreateRequest,
    PhysicalScanLineUpdateRequest,
    PhysicalScanSessionCreateRequest,
    PhysicalScanSessionPublic,
)
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import physical_scan

router = APIRouter(prefix="/physical-scan", tags=["physical-scan"])


@router.post("/sessions", response_model=PhysicalScanSessionPublic, status_code=status.HTTP_201_CREATED)
def create_physical_scan_session(
    payload: PhysicalScanSessionCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalScanSessionPublic:
    try:
        return physical_scan.create_session(
            svc,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions", response_model=list[PhysicalScanSessionPublic])
def list_physical_scan_sessions(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    warehouse_code: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[PhysicalScanSessionPublic]:
    try:
        paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
        rows = physical_scan.list_sessions(
            svc,
            warehouse_code=warehouse_code,
            status_filter=status_filter,
            search=search,
            date_from=date_from,
            date_to=date_to,
            offset=paging.offset,
            limit=paging.limit,
        )
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return rows
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions/compare", response_model=PhysicalScanComparePublic)
def compare_physical_scan_sessions(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    left_id: uuid.UUID = Query(...),
    right_id: uuid.UUID = Query(...),
) -> PhysicalScanComparePublic:
    try:
        return physical_scan.compare_sessions(svc, left_id=left_id, right_id=right_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions/compare-by-date", response_model=PhysicalScanDateComparePublic)
def compare_physical_scan_sessions_by_date(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    warehouse_code: str | None = Query(default=None),
) -> PhysicalScanDateComparePublic:
    try:
        return physical_scan.compare_sessions_by_date(
            svc,
            date_from=date_from,
            date_to=date_to,
            warehouse_code=warehouse_code,
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions/compare-by-date.pdf")
def download_physical_scan_compare_by_date_pdf(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    warehouse_code: str | None = Query(default=None),
) -> Response:
    try:
        filename, content = physical_scan.build_date_compare_pdf(
            svc,
            date_from=date_from,
            date_to=date_to,
            warehouse_code=warehouse_code,
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/sessions/compare.csv")
def download_physical_scan_compare_csv(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    left_id: uuid.UUID = Query(...),
    right_id: uuid.UUID = Query(...),
) -> Response:
    try:
        filename, content = physical_scan.build_compare_csv(svc, left_id=left_id, right_id=right_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/sessions/{session_id}", response_model=PhysicalScanSessionPublic)
def get_physical_scan_session(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> PhysicalScanSessionPublic:
    try:
        return physical_scan.get_session(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions/{session_id}/report", response_model=PhysicalScanSessionPublic)
def get_physical_scan_session_report(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> PhysicalScanSessionPublic:
    try:
        return physical_scan.get_session(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/sessions/{session_id}/report.pdf")
def download_physical_scan_session_report_pdf(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> Response:
    try:
        filename, content = physical_scan.build_report_pdf(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/sessions/{session_id}/report.csv")
def download_physical_scan_session_report_csv(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> Response:
    try:
        filename, content = physical_scan.build_report_csv(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/sessions/{session_id}/lines", response_model=PhysicalScanSessionPublic)
def add_physical_scan_line(
    session_id: uuid.UUID,
    payload: PhysicalScanLineCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalScanSessionPublic:
    try:
        return physical_scan.add_line(
            svc,
            session_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.delete("/sessions/{session_id}/lines/{line_id}", response_model=PhysicalScanSessionPublic)
def delete_physical_scan_line(
    session_id: uuid.UUID,
    line_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalScanSessionPublic:
    """Remove one counted line from a Draft (for recount). Does not change bin stock."""
    try:
        return physical_scan.delete_line(svc, session_id, line_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.patch("/sessions/{session_id}/lines/{line_id}", response_model=PhysicalScanSessionPublic)
def update_physical_scan_line(
    session_id: uuid.UUID,
    line_id: uuid.UUID,
    payload: PhysicalScanLineUpdateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalScanSessionPublic:
    """Set absolute counted qty on a line. Does not change bin stock."""
    try:
        return physical_scan.update_line(
            svc,
            session_id,
            line_id,
            quantity=payload.quantity,
            actor_user_id=get_actor_user_id(current),
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/sessions/{session_id}/complete", response_model=PhysicalScanSessionPublic)
def complete_physical_scan_session(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalScanSessionPublic:
    try:
        return physical_scan.complete_session(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.delete("/sessions/{session_id}", status_code=status.HTTP_200_OK)
def delete_physical_scan_session(
    session_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> dict:
    """Remove a PI scan session. Deletes only session header + counted lines. Stock is unchanged."""
    try:
        return physical_scan.delete_session(svc, session_id)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
