from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import (
    get_user_permitted_warehouse_ids,
    require_permission,
    validate_user_warehouse_access,
)
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import PutawayTaskConfirmRequest, WarehouseDocumentItemPublic, WarehouseTaskPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["putaway"])


@router.get("/putaway/pending", response_model=list[WarehouseDocumentItemPublic])
def list_pending_putaway(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    material_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseDocumentItemPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    rows = svc.list_pending_putaway(
        warehouse_id=warehouse_id,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.post("/putaway/tasks/sync", response_model=list[WarehouseTaskPublic])
def sync_putaway_tasks(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    limit: int = Query(default=500, ge=1, le=1000),
    printed_only: bool = Query(default=False),
) -> list[WarehouseTaskPublic]:
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    return svc.sync_putaway_tasks(
        limit=limit,
        permitted_warehouse_ids=permitted,
        printed_only=printed_only,
    )


@router.post("/putaway/tasks/{task_id}/confirm", response_model=WarehouseTaskPublic)
def confirm_putaway_task(
    task_id: uuid.UUID,
    payload: PutawayTaskConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseTaskPublic:
    try:
        task = svc._get_task(task_id)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        return svc.confirm_putaway_task(
            task_id=task_id,
            destination_bin_id=payload.destination_bin_id,
            storage_unit_id=payload.storage_unit_id,
            confirmed_qty=payload.confirmed_qty,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
