from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service
from modules.warehouse.schema import WarehouseDraftCreateRequest, WarehouseDraftPublic
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["warehouse-drafts"])


@router.post("/drafts", response_model=WarehouseDraftPublic)
def save_draft(
    payload: WarehouseDraftCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseDraftPublic:
    return svc.save_draft(payload=payload, actor_user_id=get_actor_user_id(current))


@router.get("/drafts", response_model=list[WarehouseDraftPublic])
def list_drafts(
    response: Response,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    transaction_type: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseDraftPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_drafts(
        actor_user_id=get_actor_user_id(current),
        transaction_type=transaction_type,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.delete("/drafts/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_draft(
    draft_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> Response:
    svc.delete_draft(draft_id, actor_user_id=get_actor_user_id(current))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
