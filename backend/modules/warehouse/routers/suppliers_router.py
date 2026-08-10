from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    SupplierCreateRequest,
    SupplierPublic,
    SupplierUpdateRequest,
)
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["suppliers"])


@router.get("/suppliers", response_model=list[SupplierPublic])
def list_suppliers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
    search: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[SupplierPublic]:
    return svc.list_suppliers(search=search, limit=limit)


@router.post("/suppliers", response_model=SupplierPublic, status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: SupplierCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
) -> SupplierPublic:
    try:
        return svc.create_supplier(payload)
    except (ConflictError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.put("/suppliers/{supplier_id}", response_model=SupplierPublic)
def update_supplier(
    supplier_id: uuid.UUID,
    payload: SupplierUpdateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
) -> SupplierPublic:
    try:
        return svc.update_supplier(supplier_id, payload)
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.delete("/suppliers/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(
    supplier_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
) -> None:
    try:
        svc.delete_supplier(supplier_id)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc
