from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    SUPPLIER_RETURN_DOCUMENT_TYPES,
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import SupplierReturnCreateRequest, SupplierReturnDispatchRequest, WarehouseDocumentItemPublic, WarehouseDocumentPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["supplier-returns"])


@router.get("/supplier-returns", response_model=list[WarehouseDocumentPublic])
def list_supplier_returns(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=SUPPLIER_RETURN_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/supplier-returns/{document_id}", response_model=WarehouseDocumentPublic)
def get_supplier_return(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=SUPPLIER_RETURN_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/supplier-returns/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_supplier_return_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(document_id, allowed_types=SUPPLIER_RETURN_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/supplier-returns", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_supplier_return(
    payload: SupplierReturnCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_supplier_return_document(
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/supplier-returns/{document_id}/dispatch", response_model=WarehouseDocumentPublic)
def dispatch_supplier_return(
    document_id: uuid.UUID,
    payload: SupplierReturnDispatchRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.dispatch_supplier_return_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc

