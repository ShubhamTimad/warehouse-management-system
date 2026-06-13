from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.warehouse.model import Warehouse
from modules.platform.warehouse.schema import (
    WarehouseCreate,
    WarehouseListResponse,
    WarehouseResponse,
    WarehouseUpdate,
)
from modules.platform.warehouse.service import InvalidWarehousePlantError, WarehouseService

router = APIRouter(prefix="/warehouses", tags=["admin", "warehouses"])


def get_warehouse_service(db: Session = Depends(get_db)) -> WarehouseService:
    return WarehouseService(db)


def _translate_warehouse_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, InvalidWarehousePlantError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=WarehouseResponse, status_code=status.HTTP_201_CREATED)
def create_warehouse(
    payload: WarehouseCreate,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.create"))],
) -> Warehouse:
    try:
        return svc.create_warehouse(payload)
    except (ConflictError, NotFoundError, InvalidWarehousePlantError) as exc:
        raise _translate_warehouse_error(exc) from exc


@router.get("", response_model=WarehouseListResponse)
def list_warehouses(
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    is_active: bool | None = Query(default=None),
) -> WarehouseListResponse:
    items, total = svc.list_warehouses(
        skip=skip,
        limit=limit,
        plant_id=plant_id,
        is_active=is_active,
    )
    return WarehouseListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/{warehouse_id}", response_model=WarehouseResponse)
def get_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.view"))],
) -> Warehouse:
    try:
        return svc.get_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc

@router.get(
    "/by-plant/{plant_id}",
    response_model=list[WarehouseResponse],
)
def get_warehouses_by_plant(
    plant_id: int,
    svc: Annotated[
        WarehouseService,
        Depends(get_warehouse_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("warehouse.view")),
    ],
):
    try:
        return svc.get_warehouses_by_plant(
            plant_id
        )
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc


@router.patch("/{warehouse_id}", response_model=WarehouseResponse)
def update_warehouse(
    warehouse_id: uuid.UUID,
    payload: WarehouseUpdate,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.update"))],
) -> Warehouse:
    try:
        return svc.update_warehouse(warehouse_id, payload)
    except (ConflictError, NotFoundError, InvalidWarehousePlantError) as exc:
        raise _translate_warehouse_error(exc) from exc


@router.patch("/{warehouse_id}/activate", response_model=WarehouseResponse)
def activate_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.activate"))],
) -> Warehouse:
    try:
        return svc.activate_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc


@router.patch("/{warehouse_id}/deactivate", response_model=WarehouseResponse)
def deactivate_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.deactivate"))],
) -> Warehouse:
    try:
        return svc.deactivate_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc

