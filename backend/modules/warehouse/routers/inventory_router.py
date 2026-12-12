from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Response

from core import redis_cache
from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import get_user_permitted_warehouse_ids, require_permission
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service
from modules.warehouse.schema import BinMovementPublic, EmptyBinPublic, InventoryQuantPublic
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["inventory"])

# Short TTL — stock changes invalidate sooner via redis_cache.invalidate_inventory_caches()
_QUANTS_TTL = 45
_EMPTY_BINS_TTL = 45


@router.get("/inventory/quants", response_model=list[InventoryQuantPublic])
def list_inventory_quants(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    bin_id: uuid.UUID | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    batch_code: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    only_positive: bool = Query(default=True),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=2000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=2000),
) -> list[InventoryQuantPublic] | list[dict[str, Any]]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=2000)
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    key = redis_cache.cache_key(
        "quants",
        user_id=current.subject,
        plant_id=plant_id,
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        warehouse_code=warehouse_code,
        storage_location_id=str(storage_location_id) if storage_location_id else None,
        bin_id=str(bin_id) if bin_id else None,
        bin_code=bin_code,
        material_code=material_code,
        batch_code=batch_code,
        su_no=su_no,
        supplier_code=supplier_code,
        only_positive=only_positive,
        offset=paging.offset,
        limit=paging.limit,
    )
    cached = redis_cache.get_json(key)
    if cached is not None:
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    rows = svc.list_inventory_quants(
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        warehouse_code=warehouse_code,
        storage_location_id=storage_location_id,
        bin_id=bin_id,
        bin_code=bin_code,
        material_code=material_code,
        batch_code=batch_code,
        su_no=su_no,
        supplier_code=supplier_code,
        only_positive=only_positive,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted,
    )
    redis_cache.set_json(
        key,
        redis_cache.dump_models(rows),
        ttl_seconds=_QUANTS_TTL,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/inventory/empty-bins", response_model=list[EmptyBinPublic])
def list_empty_bins(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    rack_code: str | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    storage_location_code: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=2000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=2000),
) -> list[EmptyBinPublic] | list[dict[str, Any]]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=2000)
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    key = redis_cache.cache_key(
        "empty-bins",
        user_id=current.subject,
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        warehouse_code=warehouse_code,
        rack_code=rack_code,
        storage_location_id=str(storage_location_id) if storage_location_id else None,
        storage_location_code=storage_location_code,
        search=search.strip() if search else None,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
    )
    cached = redis_cache.get_json(key)
    if cached is not None:
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    rows = svc.list_empty_bins(
        warehouse_id=warehouse_id,
        warehouse_code=warehouse_code,
        rack_code=rack_code,
        storage_location_id=storage_location_id,
        storage_location_code=storage_location_code,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted,
    )
    redis_cache.set_json(
        key,
        redis_cache.dump_models(rows),
        ttl_seconds=_EMPTY_BINS_TTL,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/inventory/bins/{bin_code}/movements", response_model=list[BinMovementPublic])
def list_bin_movements(
    bin_code: str,
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[BinMovementPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_bin_movements(bin_code, offset=paging.offset, limit=paging.limit)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows
