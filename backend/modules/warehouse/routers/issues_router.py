from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    ISSUE_ORDER_DOCUMENT_TYPES,
    ISSUE_RESERVATION_DOCUMENT_TYPES,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import WarehouseDocumentPublic, WarehouseStockCandidatePublic, WarehouseTaskCreateRequest, WarehouseTaskPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["issues"])


@router.get("/issues/orders", response_model=list[WarehouseDocumentPublic])
def list_issue_orders(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=ISSUE_ORDER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/issues/reservations", response_model=list[WarehouseDocumentPublic])
def list_issue_reservations(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=ISSUE_RESERVATION_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/issues/{document_id}/candidates", response_model=list[WarehouseStockCandidatePublic])
def list_issue_candidates(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    limit: int = Query(default=500, ge=1, le=1000),
) -> list[WarehouseStockCandidatePublic]:
    try:
        return svc.list_issue_candidates(document_id, limit=limit)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/issues/{document_id}/tasks", response_model=list[WarehouseTaskPublic], status_code=status.HTTP_201_CREATED)
def create_issue_tasks(
    document_id: uuid.UUID,
    payload: WarehouseTaskCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> list[WarehouseTaskPublic]:
    try:
        return svc.create_issue_tasks(
            document_id,
            assigned_to_user_id=payload.assigned_to_user_id,
            priority=payload.priority,
            due_at=payload.due_at,
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc

