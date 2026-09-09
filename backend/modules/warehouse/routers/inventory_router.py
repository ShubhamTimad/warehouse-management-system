from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query

from core import redis_cache
from core.permissions import require_permission
from modules.warehouse.routers.common import get_warehouse_ops_service
from modules.warehouse.schema import BinMovementPublic, EmptyBinPublic, InventoryQuantPublic
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["inventory"])

# Short TTL — stock changes invalidate sooner via redis_cache.invalidate_inventory_caches()
_QUANTS_TTL = 45
_EMPTY_BINS_TTL = 45


@router.get("/inventory/quants", response_model=list[InventoryQuantPublic])
def list_inventory_quants(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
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
    limit: int = Query(default=200, ge=1, le=2000),
) -> list[InventoryQuantPublic] | list[dict[str, Any]]:
    key = redis_cache.cache_key(
        "quants",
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
        limit=limit,
    )
    cached = redis_cache.get_json(key)
    if cached is not None:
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
        limit=limit,
    )
    redis_cache.set_json(
        key,
        redis_cache.dump_models(rows),
        ttl_seconds=_QUANTS_TTL,
    )
    return rows


@router.get("/inventory/empty-bins", response_model=list[EmptyBinPublic])
def list_empty_bins(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=2000),
) -> list[EmptyBinPublic] | list[dict[str, Any]]:
    key = redis_cache.cache_key(
        "empty-bins",
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        warehouse_code=warehouse_code,
        storage_location_id=str(storage_location_id) if storage_location_id else None,
        limit=limit,
    )
    cached = redis_cache.get_json(key)
    if cached is not None:
        return cached

    rows = svc.list_empty_bins(
        warehouse_id=warehouse_id,
        warehouse_code=warehouse_code,
        storage_location_id=storage_location_id,
        limit=limit,
    )
    redis_cache.set_json(
        key,
        redis_cache.dump_models(rows),
        ttl_seconds=_EMPTY_BINS_TTL,
    )
    return rows


@router.get("/inventory/bins/{bin_code}/movements", response_model=list[BinMovementPublic])
def list_bin_movements(
    bin_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    limit: int = Query(default=200, ge=1, le=500),
) -> list[BinMovementPublic]:
    return svc.list_bin_movements(bin_code, limit=limit)
