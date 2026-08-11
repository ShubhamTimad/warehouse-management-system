from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    BIN_TRANSFER_DOCUMENT_TYPES,
    PLANT_TRANSFER_DOCUMENT_TYPES,
    STORAGE_LOCATION_TRANSFER_DOCUMENT_TYPES,
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import (
    BinTransferConfirmRequest,
    BinTransferCreateRequest,
    BinTransferExecuteRequest,
    BinTransferExecuteResult,
    BinTransferBatchExecuteRequest,
    BinTransferBatchExecuteResult,
    PlantTransferConfirmRequest,
    PlantTransferCreateRequest,
    StorageLocationTransferConfirmRequest,
    StorageLocationTransferCreateRequest,
    WarehouseDocumentItemPublic,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["transfers"])


@router.get("/transfers/bin-to-bin", response_model=list[WarehouseDocumentPublic])
def list_bin_transfers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=BIN_TRANSFER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/transfers/bin-to-bin/{document_id}", response_model=WarehouseDocumentPublic)
def get_bin_transfer(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=BIN_TRANSFER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/transfers/bin-to-bin/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_bin_transfer_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(document_id, allowed_types=BIN_TRANSFER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/bin-to-bin/execute", response_model=BinTransferExecuteResult)
def execute_bin_transfer(
    payload: BinTransferExecuteRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> BinTransferExecuteResult:
    try:
        return svc.execute_bin_transfer(payload, actor_user_id=get_actor_user_id(current))
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/bin-to-bin/batch-execute", response_model=BinTransferBatchExecuteResult)
def execute_bin_transfer_batch(
    payload: BinTransferBatchExecuteRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> BinTransferBatchExecuteResult:
    try:
        return svc.execute_bin_transfer_batch(payload, actor_user_id=get_actor_user_id(current))
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/bin-to-bin", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_bin_transfer(
    payload: BinTransferCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_bin_transfer_document(payload, actor_user_id=get_actor_user_id(current))
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/bin-to-bin/{document_id}/confirm", response_model=WarehouseDocumentPublic)
def confirm_bin_transfer(
    document_id: uuid.UUID,
    payload: BinTransferConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_bin_transfer_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/transfers/storage-location-to-storage-location", response_model=list[WarehouseDocumentPublic])
def list_storage_location_transfers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=STORAGE_LOCATION_TRANSFER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get(
    "/transfers/storage-location-to-storage-location/{document_id}",
    response_model=WarehouseDocumentPublic,
)
def get_storage_location_transfer(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=STORAGE_LOCATION_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get(
    "/transfers/storage-location-to-storage-location/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_storage_location_transfer_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=STORAGE_LOCATION_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/transfers/storage-location-to-storage-location",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_storage_location_transfer(
    payload: StorageLocationTransferCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_storage_location_transfer_document(
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post(
    "/transfers/storage-location-to-storage-location/{document_id}/confirm",
    response_model=WarehouseDocumentPublic,
)
def confirm_storage_location_transfer(
    document_id: uuid.UUID,
    payload: StorageLocationTransferConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_storage_location_transfer_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/transfers/plant-to-plant", response_model=list[WarehouseDocumentPublic])
def list_plant_transfers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=PLANT_TRANSFER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/transfers/plant-to-plant/{document_id}", response_model=WarehouseDocumentPublic)
def get_plant_transfer(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=PLANT_TRANSFER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/transfers/plant-to-plant/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_plant_transfer_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(document_id, allowed_types=PLANT_TRANSFER_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/plant-to-plant", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_plant_transfer(
    payload: PlantTransferCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_plant_transfer_document(payload, actor_user_id=get_actor_user_id(current))
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/transfers/plant-to-plant/{document_id}/confirm", response_model=WarehouseDocumentPublic)
def confirm_plant_transfer(
    document_id: uuid.UUID,
    payload: PlantTransferConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_plant_transfer_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc
