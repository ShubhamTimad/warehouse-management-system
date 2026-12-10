from __future__ import annotations

import uuid
from datetime import date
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
from modules.warehouse.schema import (
    PutawayDocumentSummaryPublic,
    PutawayTaskConfirmRequest,
    WarehouseDocumentItemPublic,
    WarehouseTaskPublic,
)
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


@router.get("/putaway/summary", response_model=list[PutawayDocumentSummaryPublic])
def list_putaway_summary(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    search: str | None = Query(default=None),
    status: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=30, ge=1, le=200),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
) -> list[PutawayDocumentSummaryPublic]:
    from modules.warehouse.services import tasks as task_services

    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=200)
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    rows = task_services.list_putaway_summary(
        svc,
        search=search,
        status_filter=status,
        material_code=material_code,
        supplier_code=supplier_code,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/putaway/tasks/by-document/{document_id}", response_model=list[WarehouseTaskPublic])
def list_putaway_tasks_by_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseTaskPublic]:
    from modules.warehouse.services import tasks as task_services

    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    return task_services.list_putaway_tasks_by_document(
        svc,
        document_id=document_id,
        permitted_warehouse_ids=permitted,
    )


@router.post("/putaway/tasks/sync", response_model=list[WarehouseTaskPublic])
def sync_putaway_tasks(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=500, ge=1, le=1000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=1000),
    printed_only: bool = Query(default=False),
) -> list[WarehouseTaskPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=1000)
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    rows = svc.sync_putaway_tasks(
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted,
        printed_only=printed_only,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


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


@router.get("/putaway/queue")
def get_putaway_queue(svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
                      current: Annotated[CurrentUser, Depends(get_current_user)],
                      _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
                      warehouse_code: str | None = None, search: str = '', status: str = 'all',
                      from_date: date | None = None, to_date: date | None = None,
                      document_id: uuid.UUID | None = None, draft_id: uuid.UUID | None = None,
                      page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100)):
    from sqlalchemy import select
    from modules.platform.warehouse.model import Warehouse
    from modules.warehouse.services.putaway_queue import queue
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    ids = sorted(permitted, key=str) if permitted is not None else None
    if warehouse_code:
        wh = svc._db.scalar(select(Warehouse.id).where(Warehouse.warehouse_code == warehouse_code.strip().upper()))
        ids = [wh] if wh is not None and (permitted is None or wh in permitted) else []
    return queue(svc, ids, search, status, from_date, to_date, page, page_size, document_id, get_actor_user_id(current), draft_id)


@router.get("/putaway/tasks/{task_id}/bin-options")
def get_putaway_bin_options(task_id: uuid.UUID, svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
                            current: Annotated[CurrentUser, Depends(get_current_user)],
                            _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))]):
    from modules.warehouse.services.putaway_queue import bin_options
    try:
        task = svc._get_task(task_id, load_scans=False)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), task.warehouse_id)
        if task.task_type != 'PUTAWAY':
            raise InvalidWarehouseOperationError('Task is not a putaway task')
        return bin_options(svc, task)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
