from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import (
    QualityInspectionBatchSubmitRequest,
    QualityInspectionRecordPublic,
    QualityInspectionSubmitRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["quality-inspections"])


@router.get("/quality-inspections", response_model=list[QualityInspectionRecordPublic])
def list_quality_inspections(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    document_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[QualityInspectionRecordPublic]:
    return svc.list_quality_inspections(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        warehouse_code=warehouse_code,
        document_no=document_no,
        material_code=material_code,
        limit=limit,
    )


@router.post("/quality-inspections/submit-batch", response_model=list[QualityInspectionRecordPublic])
def submit_quality_inspection_batch(
    payload: QualityInspectionBatchSubmitRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> list[QualityInspectionRecordPublic]:
    try:
        return svc.submit_quality_inspection_batch(
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/quality-inspections/{inspection_id}", response_model=QualityInspectionRecordPublic)
def get_quality_inspection(
    inspection_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> QualityInspectionRecordPublic:
    try:
        return svc.get_quality_inspection(inspection_id)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/quality-inspections/{inspection_id}/submit", response_model=QualityInspectionRecordPublic)
def submit_quality_inspection(
    inspection_id: uuid.UUID,
    payload: QualityInspectionSubmitRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> QualityInspectionRecordPublic:
    try:
        return svc.submit_quality_inspection(
            inspection_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc
