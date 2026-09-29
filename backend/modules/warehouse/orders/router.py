from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.permissions import get_user_permitted_warehouse_ids, require_permission, validate_user_warehouse_access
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
from modules.warehouse.orders.stock_reservation_schema import (
    CreateStockReservationRequest,
    OrderReservationCandidatesResponse,
    ReleaseStockReservationRequest,
    StockReservationAuditPublic,
    StockReservationPublic,
    UpdateStockReservationQuantityRequest,
)
from modules.warehouse.orders.stock_reservation_service import StockReservationService
from modules.warehouse.routers.common import get_actor_user_id
from modules.warehouse.schema import WarehouseDocumentPublic
from modules.warehouse.orders.service import WarehouseOrderService

router = APIRouter(tags=["warehouse-orders"])


def get_warehouse_order_service(db: Session = Depends(get_db)) -> WarehouseOrderService:
    return WarehouseOrderService(db)


def get_stock_reservation_service(db: Session = Depends(get_db)) -> StockReservationService:
    return StockReservationService(db)


def _translate_order_error(exc: Exception) -> HTTPException:
    if isinstance(exc, HTTPException):
        return exc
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
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> WarehouseOrderFormOptionsPublic:
    user_id = int(current_user.subject)
    permitted_warehouse_ids = get_user_permitted_warehouse_ids(db, user_id)
    return svc.build_form_options(permitted_warehouse_ids=permitted_warehouse_ids)


@router.post("/orders", response_model=WarehouseOrderPublic, status_code=status.HTTP_201_CREATED)
def create_warehouse_order(
    payload: WarehouseOrderCreate,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> WarehouseOrderPublic:
    try:
        user_id = int(current_user.subject)
        permitted_warehouse_ids = get_user_permitted_warehouse_ids(db, user_id)
        return svc.create_warehouse_order(payload, permitted_warehouse_ids=permitted_warehouse_ids)
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.get("/orders", response_model=WarehouseOrderListResponse)
def list_warehouse_orders(
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
) -> WarehouseOrderListResponse:
    user_id = int(current_user.subject)
    permitted_warehouse_ids = get_user_permitted_warehouse_ids(db, user_id)
    items, total = svc.list_warehouse_orders(
        skip=skip,
        limit=limit,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        status=status_filter,
        search=search,
        permitted_warehouse_ids=permitted_warehouse_ids,
    )
    return WarehouseOrderListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/orders/{order_id}", response_model=WarehouseOrderPublic)
def get_warehouse_order(
    order_id: uuid.UUID,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> WarehouseOrderPublic:
    try:
        warehouse_order = svc.get_warehouse_order(order_id)
        user_id = int(current_user.subject)
        validate_user_warehouse_access(db, user_id, warehouse_order.warehouse_id)
        return svc._serialize_order(warehouse_order)
    except (NotFoundError, ValueError, HTTPException) as exc:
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> WarehouseDocumentPublic:
    try:
        user_id = get_actor_user_id(current)
        warehouse_order = svc.get_warehouse_order(order_id)
        validate_user_warehouse_access(db, user_id, warehouse_order.warehouse_id)
        return svc.create_issue_from_order(
            order_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/{order_id}/close-remaining",
    response_model=WarehouseOrderPublic,
)
def close_remaining_warehouse_order(
    order_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    remarks: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> WarehouseOrderPublic:
    try:
        user_id = get_actor_user_id(current)
        warehouse_order = svc.get_warehouse_order(order_id)
        validate_user_warehouse_access(db, user_id, warehouse_order.warehouse_id)
        return svc.close_remaining_open_quantity(
            order_id,
            remarks=remarks,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> WarehouseDocumentPublic:
    try:
        user_id = get_actor_user_id(current)
        warehouse_order = svc.get_warehouse_order(order_id)
        validate_user_warehouse_access(db, user_id, warehouse_order.warehouse_id)
        return svc.create_return_from_order(
            order_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> WarehouseDocumentPublic:
    try:
        user_id = get_actor_user_id(current)
        warehouse_order = svc.get_warehouse_order(order_id)
        validate_user_warehouse_access(db, user_id, warehouse_order.warehouse_id)
        return svc.confirm_return_from_order(
            order_id,
            document_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


# ---------------------------------------------------------------------------
# Stock Reservation Against Order
# ---------------------------------------------------------------------------

@router.get(
    "/orders/{order_id}/reservations/candidates",
    response_model=OrderReservationCandidatesResponse,
)
def get_order_reservation_candidates(
    order_id: uuid.UUID,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> OrderReservationCandidatesResponse:
    try:
        order = svc.get_order(order_id)
        user_id = int(current_user.subject)
        validate_user_warehouse_access(db, user_id, order.warehouse_id)
        return svc.get_order_reservation_candidates(order_id)
    except (NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.get(
    "/orders/{order_id}/reservations",
    response_model=list[StockReservationPublic],
)
def list_order_reservations(
    order_id: uuid.UUID,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> list[StockReservationPublic]:
    try:
        order = svc.get_order(order_id)
        user_id = int(current_user.subject)
        validate_user_warehouse_access(db, user_id, order.warehouse_id)
        return svc.list_order_reservations(order_id)
    except (NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/{order_id}/reservations",
    response_model=list[StockReservationPublic],
    status_code=status.HTTP_201_CREATED,
)
def create_reservations_against_order(
    order_id: uuid.UUID,
    payload: CreateStockReservationRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> list[StockReservationPublic]:
    try:
        order = svc.get_order(order_id)
        user_id = get_actor_user_id(current)
        validate_user_warehouse_access(db, user_id, order.warehouse_id)
        return svc.create_reservations_against_order(
            order_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.get(
    "/orders/{order_id}/reservations/audits",
    response_model=list[StockReservationAuditPublic],
)
def list_order_reservation_audits(
    order_id: uuid.UUID,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> list[StockReservationAuditPublic]:
    try:
        order = svc.get_order(order_id)
        user_id = int(current_user.subject)
        validate_user_warehouse_access(db, user_id, order.warehouse_id)
        return svc.list_order_reservation_audits(order_id)
    except (NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.post(
    "/orders/reservations/{reservation_id}/release",
    response_model=StockReservationPublic,
)
def release_stock_reservation(
    reservation_id: uuid.UUID,
    payload: ReleaseStockReservationRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> StockReservationPublic:
    try:
        user_id = get_actor_user_id(current)
        res = svc.get_reservation(reservation_id)
        wh_id = res.warehouse_id or (res.warehouse_order.warehouse_id if res.warehouse_order else None)
        validate_user_warehouse_access(db, user_id, wh_id)
        return svc.release_reservation(
            reservation_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc


@router.patch(
    "/orders/reservations/{reservation_id}/quantity",
    response_model=StockReservationPublic,
)
def update_stock_reservation_quantity(
    reservation_id: uuid.UUID,
    payload: UpdateStockReservationQuantityRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[StockReservationService, Depends(get_stock_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> StockReservationPublic:
    try:
        user_id = get_actor_user_id(current)
        res = svc.get_reservation(reservation_id)
        wh_id = res.warehouse_id or (res.warehouse_order.warehouse_id if res.warehouse_order else None)
        validate_user_warehouse_access(db, user_id, wh_id)
        return svc.update_reservation_quantity(
            reservation_id,
            payload,
            actor_user_id=user_id,
        )
    except (ConflictError, NotFoundError, ValueError, HTTPException) as exc:
        raise _translate_order_error(exc) from exc

