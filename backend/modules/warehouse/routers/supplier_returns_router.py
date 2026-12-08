from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import select

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.model import WarehouseDocument
from modules.warehouse.routers.common import (
    SUPPLIER_RETURN_DOCUMENT_TYPES,
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import SupplierReturnCreateRequest, SupplierReturnDispatchRequest, WarehouseDocumentItemPublic, WarehouseDocumentPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService
from modules.warehouse.services.supplier_return_pdf import build_supplier_return_pdf

router = APIRouter(tags=["supplier-returns"])


@router.get("/supplier-returns", response_model=list[WarehouseDocumentPublic])
def list_supplier_returns(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_documents(
        document_types=SUPPLIER_RETURN_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/supplier-returns/export-pdf")
def export_supplier_return_pdf(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    document_no: str | None = Query(default=None),
    document_id: uuid.UUID | None = Query(default=None),
) -> Response:
    try:
        doc = None
        if document_id is not None:
            doc = svc._get_document_by_types(document_id, SUPPLIER_RETURN_DOCUMENT_TYPES)
        elif document_no is not None:
            doc = svc._db.scalar(
                select(WarehouseDocument).where(
                    WarehouseDocument.document_no == document_no.strip(),
                    WarehouseDocument.document_type.in_(SUPPLIER_RETURN_DOCUMENT_TYPES),
                )
            )
        if doc is None:
            raise NotFoundError("Supplier return document not found.")
        filename, content = build_supplier_return_pdf(svc, doc.id)
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="{filename}"'},
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/supplier-returns/by-number/{document_no}/pdf")
def download_supplier_return_pdf_by_no(
    document_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> Response:
    try:
        doc = svc._db.scalar(
            select(WarehouseDocument).where(
                WarehouseDocument.document_no == document_no.strip(),
                WarehouseDocument.document_type.in_(SUPPLIER_RETURN_DOCUMENT_TYPES),
            )
        )
        if doc is None:
            raise NotFoundError(f"Supplier return document {document_no} not found.")
        filename, content = build_supplier_return_pdf(svc, doc.id)
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="{filename}"'},
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/supplier-returns/{document_id}/pdf")
def download_supplier_return_pdf_by_id(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> Response:
    try:
        filename, content = build_supplier_return_pdf(svc, document_id)
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="{filename}"'},
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/supplier-returns/{document_id}", response_model=WarehouseDocumentPublic)
def get_supplier_return(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(document_id, allowed_types=SUPPLIER_RETURN_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/supplier-returns/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_supplier_return_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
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
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.dispatch_supplier_return_document(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc



