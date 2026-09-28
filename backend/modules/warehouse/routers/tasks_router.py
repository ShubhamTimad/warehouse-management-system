from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from core.auth import CurrentUser, get_current_user
from core.permissions import (
    get_user_permitted_warehouse_ids,
    require_permission,
    validate_user_warehouse_access,
)
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import PickTaskConfirmRequest, WarehouseTaskPublic, WarehouseTaskScanRequest, WarehouseTaskScanResponse
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["warehouse-tasks"])


@router.get("/tasks", response_model=list[WarehouseTaskPublic])
def list_tasks(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    task_type: str | None = Query(default=None),
    assigned_to_user_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseTaskPublic]:
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    return svc.list_tasks(
        status_filter=status_filter,
        task_type=task_type,
        assigned_to_user_id=assigned_to_user_id,
        limit=limit,
        permitted_warehouse_ids=permitted,
    )


@router.get("/tasks/{task_id}", response_model=WarehouseTaskPublic)
def get_task(
    task_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseTaskPublic:
    try:
        task = svc._get_task(task_id)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        return svc._serialize_task(task)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/tasks/{task_id}/confirm-pick", response_model=WarehouseTaskPublic)
def confirm_pick_task(
    task_id: uuid.UUID,
    payload: PickTaskConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseTaskPublic:
    try:
        task = svc._get_task(task_id)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        return svc.confirm_pick_task(
            task_id=task_id,
            source_bin_id=payload.source_bin_id,
            storage_unit_id=payload.storage_unit_id,
            confirmed_qty=payload.confirmed_qty,
            serial_numbers=payload.serial_numbers,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/tasks/{task_id}/scan", response_model=WarehouseTaskScanResponse)
def scan_task(
    task_id: uuid.UUID,
    payload: WarehouseTaskScanRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseTaskScanResponse:
    try:
        task = svc._get_task(task_id)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        valid, matched, message, task_pub = svc.scan_task(
            task_id=task_id,
            scan_type=payload.scan_type,
            scan_value=payload.scan_value,
            actor_user_id=get_actor_user_id(current),
        )
        return WarehouseTaskScanResponse(valid=valid, matched_entity=matched, message=message, task=task_pub)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/tasks/{task_id}/unscan", response_model=WarehouseTaskScanResponse)
def unscan_task(
    task_id: uuid.UUID,
    payload: WarehouseTaskScanRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseTaskScanResponse:
    try:
        task = svc._get_task(task_id)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        valid, message, task_pub = svc.unscan_task(
            task_id=task_id,
            serial_code=payload.scan_value,
            actor_user_id=get_actor_user_id(current),
        )
        return WarehouseTaskScanResponse(valid=valid, matched_entity=None, message=message, task=task_pub)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc

