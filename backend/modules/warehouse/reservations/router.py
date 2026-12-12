from __future__ import annotations

import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import get_user_permitted_warehouse_ids, require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.reservations.schema import (
    WarehouseReservationCreate,
    WarehouseReservationFormOptionsPublic,
    WarehouseReservationIssueCreate,
    WarehouseReservationListResponse,
    WarehouseReservationPublic,
    WarehouseReservationReturnConfirm,
    WarehouseReservationReturnCreate,
)
from modules.warehouse.routers.common import get_actor_user_id
from modules.warehouse.schema import WarehouseDocumentPublic
from modules.warehouse.reservations.service import WarehouseReservationService

router = APIRouter(tags=["warehouse-reservations"])


def get_warehouse_reservation_service(db: Session = Depends(get_db)) -> WarehouseReservationService:
    return WarehouseReservationService(db)


def _translate_reservation_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.get("/reservations/form-options", response_model=WarehouseReservationFormOptionsPublic)
def load_warehouse_reservation_form_options(
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseReservationFormOptionsPublic:
    return svc.build_form_options()


@router.post("/reservations", response_model=WarehouseReservationPublic, status_code=status.HTTP_201_CREATED)
def create_warehouse_reservation(
    payload: WarehouseReservationCreate,
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseReservationPublic:
    try:
        from core import redis_cache
        res = svc.create_warehouse_reservation(payload)
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
        return res
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc


@router.get("/reservations", response_model=WarehouseReservationListResponse)
def list_warehouse_reservations(
    response: Response,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=200),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    process_type: str | None = Query(default=None),
    open_only: bool = Query(default=False),
    returnable_only: bool = Query(default=False),
    search: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
) -> WarehouseReservationListResponse:
    from core import redis_cache

    paging = resolve_pagination(
        skip=skip,
        offset=offset,
        limit=limit,
        page=page,
        page_size=page_size,
        max_limit=200,
    )
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    permitted_key = sorted(str(wid) for wid in permitted) if permitted is not None else None

    cache_k = redis_cache.cache_key(
        "reservations",
        skip=paging.offset,
        limit=paging.limit,
        plant_id=plant_id,
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        status=status_filter,
        process_type=process_type,
        open_only=open_only,
        returnable_only=returnable_only,
        search=search,
        material_code=material_code,
        date_from=date_from.isoformat() if date_from else None,
        date_to=date_to.isoformat() if date_to else None,
        sort_by=sort_by,
        sort_order=sort_order,
        permitted=permitted_key,
    )
    cached = redis_cache.get_json(cache_k)
    if cached is not None:
        cached_res = WarehouseReservationListResponse(**cached)
        set_pagination_headers(response, total=cached_res.total, offset=paging.offset, limit=paging.limit)
        return cached_res

    items, total = svc.list_warehouse_reservations(
        skip=paging.offset,
        limit=paging.limit,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        status=status_filter,
        process_type=process_type,
        open_only=open_only,
        returnable_only=returnable_only,
        search=search,
        material_code=material_code,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
        permitted_warehouse_ids=permitted,
    )
    res = WarehouseReservationListResponse(
        items=items,
        total=total,
        skip=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    redis_cache.set_json(cache_k, res.model_dump(mode="json"), ttl_seconds=60)
    return res


@router.get("/reservations/{reservation_id}", response_model=WarehouseReservationPublic)
def get_warehouse_reservation(
    reservation_id: uuid.UUID,
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseReservationPublic:
    try:
        warehouse_reservation = svc.get_warehouse_reservation(reservation_id)
        return svc._serialize_reservation(warehouse_reservation)
    except (NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc


@router.post(
    "/reservations/{reservation_id}/issues",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_issue_from_warehouse_reservation(
    reservation_id: uuid.UUID,
    payload: WarehouseReservationIssueCreate,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        from core import redis_cache
        res = svc.create_issue_from_reservation(
            reservation_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
        return res
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc


@router.post(
    "/reservations/{reservation_id}/returns",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_return_from_warehouse_reservation(
    reservation_id: uuid.UUID,
    payload: WarehouseReservationReturnCreate,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        from core import redis_cache
        res = svc.create_return_from_reservation(
            reservation_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
        return res
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc


@router.post(
    "/reservations/{reservation_id}/close-remaining",
    response_model=WarehouseReservationPublic,
)
def close_remaining_warehouse_reservation(
    reservation_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    remarks: str | None = Query(default=None),
) -> WarehouseReservationPublic:
    try:
        from core import redis_cache
        res = svc.close_remaining_open_quantity(
            reservation_id,
            remarks=remarks,
            actor_user_id=get_actor_user_id(current),
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
        return res
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc


@router.post(
    "/reservations/{reservation_id}/returns/{document_id}/confirm",
    response_model=WarehouseDocumentPublic,
)
def confirm_return_from_warehouse_reservation(
    reservation_id: uuid.UUID,
    document_id: uuid.UUID,
    payload: WarehouseReservationReturnConfirm,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseReservationService, Depends(get_warehouse_reservation_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        from core import redis_cache
        res = svc.confirm_return_from_reservation(
            reservation_id,
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
        return res
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise _translate_reservation_error(exc) from exc
