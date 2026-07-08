from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from core.permissions import require_permission
from modules.warehouse.routers.common import get_warehouse_ops_service
from modules.warehouse.schema import EmptyBinPublic, InventoryQuantPublic
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["inventory"])


@router.get("/inventory/quants", response_model=list[InventoryQuantPublic])
def list_inventory_quants(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    storage_type_id: uuid.UUID | None = Query(default=None),
    bin_id: uuid.UUID | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    batch_code: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    only_positive: bool = Query(default=True),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[InventoryQuantPublic]:
    return svc.list_inventory_quants(
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        storage_location_id=storage_location_id,
        storage_type_id=storage_type_id,
        bin_id=bin_id,
        bin_code=bin_code,
        material_code=material_code,
        batch_code=batch_code,
        su_no=su_no,
        supplier_code=supplier_code,
        only_positive=only_positive,
        limit=limit,
    )


@router.get("/inventory/empty-bins", response_model=list[EmptyBinPublic])
def list_empty_bins(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    storage_type_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[EmptyBinPublic]:
    return svc.list_empty_bins(
        warehouse_id=warehouse_id,
        storage_location_id=storage_location_id,
        storage_type_id=storage_type_id,
        limit=limit,
    )

