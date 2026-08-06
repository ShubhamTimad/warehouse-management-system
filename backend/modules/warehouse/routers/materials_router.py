from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    MaterialCreateRequest,
    MaterialGoodsReceiptHistoryPublic,
    MaterialMovementHistoryPublic,
    MaterialPublic,
    MaterialUpdateRequest,
)
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["materials"])


@router.get("/materials", response_model=list[MaterialPublic])
def list_materials(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    search: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[MaterialPublic]:
    return svc.list_materials(search=search, limit=limit)


@router.post("/materials", response_model=MaterialPublic, status_code=status.HTTP_201_CREATED)
def create_material(
    payload: MaterialCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.create"))],
) -> MaterialPublic:
    try:
        return svc.create_material(payload)
    except (ConflictError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/materials/bulk", response_model=list[MaterialPublic], status_code=status.HTTP_201_CREATED)
def create_material_list(
    payload: list[MaterialCreateRequest],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.create"))],
) -> list[MaterialPublic]:
    try:
        return svc.create_materials(payload)
    except (ConflictError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get(
    "/materials/{material_code}/goods-receipts",
    response_model=list[MaterialGoodsReceiptHistoryPublic],
)
def list_material_goods_receipt_history(
    material_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    limit: int = Query(default=200, ge=1, le=500),
) -> list[MaterialGoodsReceiptHistoryPublic]:
    try:
        return svc.list_material_goods_receipt_history(material_code, limit=limit)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get(
    "/materials/{material_code}/movement-history",
    response_model=MaterialMovementHistoryPublic,
)
def list_material_movement_history(
    material_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    limit: int = Query(default=200, ge=1, le=500),
) -> MaterialMovementHistoryPublic:
    try:
        return svc.list_material_movement_history(material_code, limit=limit)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.patch("/materials/{material_code}", response_model=MaterialPublic)
def update_material(
    material_code: str,
    payload: MaterialUpdateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.create"))],
) -> MaterialPublic:
    try:
        return svc.update_material(material_code, payload)
    except (ConflictError, ValueError, NotFoundError) as exc:
        raise translate_warehouse_error(exc) from exc
