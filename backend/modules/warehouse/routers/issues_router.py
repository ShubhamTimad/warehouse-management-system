from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import get_user_permitted_warehouse_ids, require_permission, validate_user_warehouse_access
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import (
    ISSUE_ORDER_DOCUMENT_TYPES,
    ISSUE_RESERVATION_DOCUMENT_TYPES,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import WarehouseDocumentPublic, WarehouseStockCandidatePublic, WarehouseTaskCreateRequest, WarehouseTaskPublic
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["issues"])


@router.get("/issues/orders", response_model=list[WarehouseDocumentPublic])
def list_issue_orders(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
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
    user_id = int(current_user.subject)
    permitted_warehouse_ids = get_user_permitted_warehouse_ids(db, user_id)
    rows = svc.list_documents(
        document_types=ISSUE_ORDER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted_warehouse_ids,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/issues/reservations", response_model=list[WarehouseDocumentPublic])
def list_issue_reservations(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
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
    user_id = int(current_user.subject)
    permitted_warehouse_ids = get_user_permitted_warehouse_ids(db, user_id)
    rows = svc.list_documents(
        document_types=ISSUE_RESERVATION_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
        permitted_warehouse_ids=permitted_warehouse_ids,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/issues/{document_id}", response_model=WarehouseDocumentPublic)
def get_issue_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    db: Session = Depends(get_db),
) -> WarehouseDocumentPublic:
    try:
        user_id = int(current_user.subject)
        doc = svc.get_document_public(
            document_id,
            allowed_types=ISSUE_ORDER_DOCUMENT_TYPES + ISSUE_RESERVATION_DOCUMENT_TYPES,
        )
        validate_user_warehouse_access(db, user_id, doc.warehouse_id)
        return doc
    except (NotFoundError, InvalidWarehouseOperationError, HTTPException) as exc:
        if isinstance(exc, HTTPException):
            raise exc
        raise translate_warehouse_error(exc) from exc


@router.get("/issues/{document_id}/candidates", response_model=list[WarehouseStockCandidatePublic])
def list_issue_candidates(
    document_id: uuid.UUID,
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.inventory.view"))],
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=1000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=1000),
) -> list[WarehouseStockCandidatePublic]:
    try:
        paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=1000)
        user_id = int(current_user.subject)
        doc = svc._get_document(document_id)
        validate_user_warehouse_access(db, user_id, doc.warehouse_id)
        rows = svc.list_issue_candidates(document_id, offset=paging.offset, limit=paging.limit)
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return rows
    except (NotFoundError, InvalidWarehouseOperationError, HTTPException) as exc:
        if isinstance(exc, HTTPException):
            raise exc
        raise translate_warehouse_error(exc) from exc


@router.post("/issues/{document_id}/tasks", response_model=list[WarehouseTaskPublic], status_code=status.HTTP_201_CREATED)
def create_issue_tasks(
    document_id: uuid.UUID,
    payload: WarehouseTaskCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))],
    db: Session = Depends(get_db),
) -> list[WarehouseTaskPublic]:
    try:
        user_id = int(current.subject)
        doc = svc._get_document(document_id)
        validate_user_warehouse_access(db, user_id, doc.warehouse_id)
        return svc.create_issue_tasks(
            document_id,
            assigned_to_user_id=payload.assigned_to_user_id,
            priority=payload.priority,
            due_at=payload.due_at,
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, HTTPException) as exc:
        if isinstance(exc, HTTPException):
            raise exc
        raise translate_warehouse_error(exc) from exc


