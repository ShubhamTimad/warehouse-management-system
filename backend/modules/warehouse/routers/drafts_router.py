from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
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
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseDraftPublic:
    return svc.save_draft(payload=payload, actor_user_id=get_actor_user_id(current))


@router.get("/drafts", response_model=list[WarehouseDraftPublic])
def list_drafts(
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    transaction_type: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[WarehouseDraftPublic]:
    return svc.list_drafts(
        actor_user_id=get_actor_user_id(current),
        transaction_type=transaction_type,
        limit=limit,
    )


@router.delete("/drafts/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_draft(
    draft_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> Response:
    svc.delete_draft(draft_id, actor_user_id=get_actor_user_id(current))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
