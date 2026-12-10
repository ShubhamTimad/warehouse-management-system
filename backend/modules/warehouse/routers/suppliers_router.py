from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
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
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
    search: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[SupplierPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_suppliers(search=search, offset=paging.offset, limit=paging.limit)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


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
