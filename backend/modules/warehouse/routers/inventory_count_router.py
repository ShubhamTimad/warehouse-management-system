from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    PhysicalInventoryApproveRequest,
    PhysicalInventoryCancelRequest,
    PhysicalInventoryCountRequest,
    PhysicalInventoryDiscrepancyRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
    PhysicalInventoryRecountCompleteBinRequest,
    PhysicalInventoryRecountSaveRequest,
    PhysicalInventoryRecountScanBinRequest,
    PhysicalInventoryRecountScanBinResponse,
    PhysicalInventoryRecountScanMaterialRequest,
    PhysicalInventoryRejectRequest,
    PhysicalInventorySaveCountsRequest,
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
@router.get(
    "/physical-inventory",
    response_model=list[PhysicalInventoryDocumentPublic],
    include_in_schema=False,
)
def list_inventory_count_documents(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[PhysicalInventoryDocumentPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_physical_inventory_documents(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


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
@router.post(
    "/physical-inventory",
    response_model=PhysicalInventoryDocumentPublic,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def create_inventory_count_document(
    payload: PhysicalInventoryDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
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
@router.get(
    "/physical-inventory/{document_id}",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def get_inventory_count_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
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
@router.get(
    "/physical-inventory/{document_id}/items",
    response_model=list[PhysicalInventoryItemPublic],
    include_in_schema=False,
)
def list_inventory_count_document_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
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
@router.post(
    "/physical-inventory/{document_id}/generate-items",
    response_model=list[PhysicalInventoryItemPublic],
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def generate_inventory_count_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> list[PhysicalInventoryItemPublic]:
    try:
        return svc.generate_physical_inventory_items(document_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/inventory-count/documents/{document_id}/start-counting", response_model=PhysicalInventoryDocumentPublic)
@router.post(
    "/physical-inventory/documents/{document_id}/start-counting",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/start-counting",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def start_counting(
    document_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.start_counting_physical_inventory(
            document_id=document_id,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/inventory-count/documents/{document_id}/save-counts", response_model=PhysicalInventoryDocumentPublic)
@router.post(
    "/physical-inventory/documents/{document_id}/save-counts",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/save-counts",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def save_counts(
    document_id: uuid.UUID,
    payload: PhysicalInventorySaveCountsRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.save_physical_inventory_counts(
            document_id=document_id,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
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


@router.post(
    "/inventory-count/documents/{document_id}/recount/scan-bin",
    response_model=PhysicalInventoryRecountScanBinResponse,
)
@router.post(
    "/physical-inventory/documents/{document_id}/recount/scan-bin",
    response_model=PhysicalInventoryRecountScanBinResponse,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/recount/scan-bin",
    response_model=PhysicalInventoryRecountScanBinResponse,
    include_in_schema=False,
)
def recount_scan_bin(
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountScanBinRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryRecountScanBinResponse:
    try:
        return svc.recount_scan_bin(
            document_id=document_id,
            bin_code=payload.bin_code,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/recount/scan-material",
    response_model=PhysicalInventoryItemPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/recount/scan-material",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/recount/scan-material",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
def recount_scan_material(
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountScanMaterialRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.recount_scan_material(
            document_id=document_id,
            bin_id=payload.bin_id,
            material_code_or_barcode=payload.material_code_or_barcode,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/recount/save",
    response_model=PhysicalInventoryItemPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/recount/save",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/recount/save",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
def save_recount(
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountSaveRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.save_physical_inventory_recount(
            document_id=document_id,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/recount/complete-bin",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/recount/complete-bin",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/recount/complete-bin",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def complete_bin_recount(
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountCompleteBinRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.complete_physical_inventory_bin_recount(
            document_id=document_id,
            payload=payload,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/discrepancy",
    response_model=PhysicalInventoryItemPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/discrepancy",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/discrepancy",
    response_model=PhysicalInventoryItemPublic,
    include_in_schema=False,
)
def record_discrepancy(
    document_id: uuid.UUID,
    payload: PhysicalInventoryDiscrepancyRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.record_physical_inventory_discrepancy(
            document_id=document_id,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/submit-approval",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/submit-approval",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/submit-approval",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def submit_for_approval(
    document_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.submit_physical_inventory_for_approval(
            document_id=document_id,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/approve",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/approve",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/approve",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def approve_physical_inventory(
    document_id: uuid.UUID,
    payload: PhysicalInventoryApproveRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.approve_physical_inventory(
            document_id=document_id,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/reject",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/reject",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/reject",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def reject_physical_inventory(
    document_id: uuid.UUID,
    payload: PhysicalInventoryRejectRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.reject_physical_inventory(
            document_id=document_id,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/post-adjustment",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/post-adjustment",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/post-adjustment",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/documents/{document_id}/complete",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def post_stock_adjustment(
    document_id: uuid.UUID,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.post_physical_inventory_stock_adjustment(
            document_id=document_id,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/inventory-count/documents/{document_id}/cancel",
    response_model=PhysicalInventoryDocumentPublic,
)
@router.post(
    "/physical-inventory/documents/{document_id}/cancel",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
@router.post(
    "/physical-inventory/{document_id}/cancel",
    response_model=PhysicalInventoryDocumentPublic,
    include_in_schema=False,
)
def cancel_physical_inventory(
    document_id: uuid.UUID,
    payload: PhysicalInventoryCancelRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.cancel_physical_inventory(
            document_id=document_id,
            payload=payload,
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.verify_physical_inventory_item(
            item_id=item_id,
            remarks=payload.remarks,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
