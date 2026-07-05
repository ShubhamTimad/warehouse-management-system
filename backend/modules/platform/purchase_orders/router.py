from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.purchase_orders.schema import (
    PurchaseOrderCreate,
    PurchaseOrderFormOptionsPublic,
    PurchaseOrderListResponse,
    PurchaseOrderPublic,
)
from modules.platform.purchase_orders.service import PurchaseOrderService


router = APIRouter(prefix="/purchase-orders", tags=["admin", "purchase-orders"])


def get_purchase_order_service(db: Session = Depends(get_db)) -> PurchaseOrderService:
    return PurchaseOrderService(db)


def _translate_purchase_order_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.get("/form-options", response_model=PurchaseOrderFormOptionsPublic)
def load_purchase_order_form_options(
    svc: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
    _: Annotated[object, Depends(require_permission("purchase_order.view"))],
) -> PurchaseOrderFormOptionsPublic:
    return svc.build_form_options()


@router.post("", response_model=PurchaseOrderPublic, status_code=status.HTTP_201_CREATED)
def create_purchase_order(
    payload: PurchaseOrderCreate,
    svc: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
    _: Annotated[object, Depends(require_permission("purchase_order.create"))],
) -> PurchaseOrderPublic:
    try:
        return svc.create_purchase_order(payload)
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_purchase_order_error(exc) from exc


@router.get("", response_model=PurchaseOrderListResponse)
def list_purchase_orders(
    svc: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
    _: Annotated[object, Depends(require_permission("purchase_order.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
) -> PurchaseOrderListResponse:
    items, total = svc.list_purchase_orders(
        skip=skip,
        limit=limit,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        status=status_filter,
        search=search,
    )
    return PurchaseOrderListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/{purchase_order_id}", response_model=PurchaseOrderPublic)
def get_purchase_order(
    purchase_order_id: uuid.UUID,
    svc: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
    _: Annotated[object, Depends(require_permission("purchase_order.view"))],
) -> PurchaseOrderPublic:
    try:
        purchase_order = svc.get_purchase_order(purchase_order_id)
        return svc._serialize_purchase_order(purchase_order)
    except (NotFoundError, ValueError) as exc:
        raise _translate_purchase_order_error(exc) from exc

