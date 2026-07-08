from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.orders.schema import (
    WarehouseOrderCreate,
    WarehouseOrderFormOptionsPublic,
    WarehouseOrderIssueCreate,
    WarehouseOrderListResponse,
    WarehouseOrderPublic,
    WarehouseOrderReturnConfirm,
    WarehouseOrderReturnCreate,
)
from modules.warehouse.routers.common import get_actor_user_id
from modules.warehouse.schema import WarehouseDocumentPublic
from modules.warehouse.orders.service import WarehouseOrderService

router = APIRouter(tags=["warehouse-orders"])


def get_warehouse_order_service(db: Session = Depends(get_db)) -> WarehouseOrderService:
    return WarehouseOrderService(db)


def _translate_order_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.get("/orders/form-options", response_model=WarehouseOrderFormOptionsPublic)
def load_warehouse_order_form_options(
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseOrderFormOptionsPublic:
    return svc.build_form_options()


@router.post("/orders", response_model=WarehouseOrderPublic, status_code=status.HTTP_201_CREATED)
def create_warehouse_order(
    payload: WarehouseOrderCreate,
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseOrderPublic:
    try:
        return svc.create_warehouse_order(payload)
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_order_error(exc) from exc


@router.get("/orders", response_model=WarehouseOrderListResponse)
def list_warehouse_orders(
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
) -> WarehouseOrderListResponse:
    items, total = svc.list_warehouse_orders(
        skip=skip,
        limit=limit,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        status=status_filter,
        search=search,
    )
    return WarehouseOrderListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/orders/{order_id}", response_model=WarehouseOrderPublic)
def get_warehouse_order(
    order_id: uuid.UUID,
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseOrderPublic:
    try:
        warehouse_order = svc.get_warehouse_order(order_id)
        return svc._serialize_order(warehouse_order)
    except (NotFoundError, ValueError) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/{order_id}/issues",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_issue_from_warehouse_order(
    order_id: uuid.UUID,
    payload: WarehouseOrderIssueCreate,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_issue_from_order(
            order_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/{order_id}/returns",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_return_from_warehouse_order(
    order_id: uuid.UUID,
    payload: WarehouseOrderReturnCreate,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_return_from_order(
            order_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/{order_id}/returns/{document_id}/confirm",
    response_model=WarehouseDocumentPublic,
)
def confirm_return_from_warehouse_order(
    order_id: uuid.UUID,
    document_id: uuid.UUID,
    payload: WarehouseOrderReturnConfirm,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_return_from_order(
            order_id,
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_order_error(exc) from exc
