from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    PhysicalInventoryCountRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
    PhysicalInventoryVerifyRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["inventory-count"])


@router.get("/inventory-count/documents", response_model=list[PhysicalInventoryDocumentPublic])
@router.get(
    "/physical-inventory/documents",
    response_model=list[PhysicalInventoryDocumentPublic],
    include_in_schema=False,
)
def list_inventory_count_documents(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[PhysicalInventoryDocumentPublic]:
    return svc.list_physical_inventory_documents(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        limit=limit,
    )


@router.post(
    "/inventory-count/documents",
    response_model=PhysicalInventoryDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/physical-inventory/documents",
    response_model=PhysicalInventoryDocumentPublic,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def create_inventory_count_document(
    payload: PhysicalInventoryDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.create_physical_inventory_document(
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/inventory-count/documents/{document_id}", response_model=PhysicalInventoryDocumentPublic)
@router.get(
    "/physical-inventory/documents/{document_id}",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def get_inventory_count_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.get_physical_inventory_document_public(document_id)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/inventory-count/documents/{document_id}/items", response_model=list[PhysicalInventoryItemPublic])
@router.get(
    "/physical-inventory/documents/{document_id}/items",
    response_model=list[PhysicalInventoryItemPublic],
    include_in_schema=False,
)
def list_inventory_count_document_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> list[PhysicalInventoryItemPublic]:
    try:
        return svc.list_physical_inventory_document_items(document_id)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/generate-items",
    response_model=list[PhysicalInventoryItemPublic],
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/physical-inventory/documents/{document_id}/generate-items",
    response_model=list[PhysicalInventoryItemPublic],
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def generate_inventory_count_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> list[PhysicalInventoryItemPublic]:
    try:
        return svc.generate_physical_inventory_items(document_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/inventory-count/items/{item_id}/count", response_model=PhysicalInventoryItemPublic)
@router.post(
    "/physical-inventory/items/{item_id}/count",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
def count_inventory_item(
    item_id: uuid.UUID,
    payload: PhysicalInventoryCountRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.count_physical_inventory_item(
            item_id=item_id,
            counted_qty=payload.counted_qty,
            remarks=payload.remarks,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/inventory-count/items/{item_id}/verify", response_model=PhysicalInventoryItemPublic)
@router.post(
    "/physical-inventory/items/{item_id}/verify",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
def verify_inventory_item(
    item_id: uuid.UUID,
    payload: PhysicalInventoryVerifyRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.verify_physical_inventory_item(
            item_id=item_id,
            remarks=payload.remarks,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
