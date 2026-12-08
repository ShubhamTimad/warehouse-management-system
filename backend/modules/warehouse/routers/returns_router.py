from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    RETURN_ORDER_DOCUMENT_TYPES,
    RETURN_RESERVATION_DOCUMENT_TYPES,
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import ReturnConfirmRequest, ReturnDocumentCreateRequest, WarehouseDocumentItemPublic, WarehouseDocumentPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["returns"])


@router.get("/returns/orders", response_model=list[WarehouseDocumentPublic])
def list_return_orders(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_documents(
        document_types=RETURN_ORDER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/returns/orders/{document_id}", response_model=WarehouseDocumentPublic)
def get_return_order(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=RETURN_ORDER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/returns/orders/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_return_order_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(document_id, allowed_types=RETURN_ORDER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/returns/orders", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_return_order(
    payload: ReturnDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_return_document(
            payload,
            document_type="RETURN_ORDER",
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/returns/reservations", response_model=list[WarehouseDocumentPublic])
def list_return_reservations(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_documents(
        document_types=RETURN_RESERVATION_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/returns/reservations/{document_id}", response_model=WarehouseDocumentPublic)
def get_return_reservation(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=RETURN_RESERVATION_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/returns/reservations/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_return_reservation_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(document_id, allowed_types=RETURN_RESERVATION_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/returns/reservations", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_return_reservation(
    payload: ReturnDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_return_document(
            payload,
            document_type="RETURN_RESERVATION",
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/returns/{document_id}/confirm", response_model=WarehouseDocumentPublic)
def confirm_return_document(
    document_id: uuid.UUID,
    payload: ReturnConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_return_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc

