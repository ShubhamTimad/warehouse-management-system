from __future__ import annotations

import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_any_permission, require_permission, require_permission_for_image
from modules.errors import NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    LabelBatchResponse,
    LabelCancelRequest,
    LabelPrintRequest,
    LabelReprintRequest,
    PendingLabelItemPublic,
    PendingLabelPreviewPublic,
    PendingLabelSummaryPublic,
    WarehouseCodeEntityRequest,
    WarehouseFiltersPublic,
    WarehouseLabelPublic,
    WarehouseLabelSummaryPublic,
    WarehouseLabelEventPublic,
    MaterialSerialPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService
from modules.warehouse.services import code_generation

router = APIRouter(tags=["labels"])


@router.get("/serials", response_model=list[MaterialSerialPublic])
def list_material_serials(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "warehouse_ops.labels.view",
                "warehouse_ops.physical_inventory.view",
                "warehouse_ops.physical_inventory.count",
                "warehouse_ops.tasks.view",
                "warehouse_ops.inventory.view",
            )
        ),
    ],
    search: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[MaterialSerialPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_material_serials(
        search=search,
        material_code=material_code,
        bin_code=bin_code,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


def _svg_response(label_no: str, svg: str) -> Response:
    return Response(
        content=svg,
        media_type="image/svg+xml",
        headers={"Content-Disposition": f'inline; filename="{label_no.strip().upper()}.svg"'},
    )


@router.get("/filters", response_model=WarehouseFiltersPublic)
def list_warehouse_filters(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
    type: str = Query(default="all", pattern="^(all|materials|suppliers|racks|storage_locations)$"),
    search: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=200),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
) -> WarehouseFiltersPublic:
    from core import redis_cache

    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=200)
    key = redis_cache.cache_key("wh_filters", type=type, search=search, offset=paging.offset, limit=paging.limit)
    cached = redis_cache.get_json(key)
    if cached is not None:
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    result = svc.list_filter_options(
        filter_type=type,
        search=search,
        offset=paging.offset,
        limit=paging.limit,
    )
    redis_cache.set_json(key, result.model_dump(mode="json"), ttl_seconds=300)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return result


@router.get("/labels/pending-print/summary", response_model=list[PendingLabelSummaryPublic])
def list_pending_print_summary(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    search: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=200),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
) -> list[PendingLabelSummaryPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=200)
    filter_kwargs = dict(
        search=search,
        material_code=material_code,
        supplier_code=supplier_code,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    rows = svc.list_pending_print_summary(
        **filter_kwargs,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
    )
    total = svc.count_pending_print_summary(**filter_kwargs)
    set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/labels/pending-print/{document_id}", response_model=list[PendingLabelItemPublic])
def list_pending_print_by_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> list[PendingLabelItemPublic]:
    return svc.list_pending_print_items(document_id=document_id, offset=0, limit=500)


@router.get("/labels/pending-print/{document_id}/preview", response_model=list[PendingLabelPreviewPublic])
def preview_pending_print_labels(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> list[PendingLabelPreviewPublic]:
    return svc.preview_pending_print_labels(document_id)


@router.get("/labels/pending-print", response_model=list[PendingLabelItemPublic])
def list_pending_print_items(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    search: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[PendingLabelItemPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_pending_print_items(
        search=search,
        material_code=material_code,
        supplier_code=supplier_code,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/labels", response_model=list[WarehouseLabelPublic])
def list_labels(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    label_no: str | None = Query(default=None),
    document_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    search: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=2000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=2000),
) -> list[WarehouseLabelPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=2000)
    rows = svc.list_labels(
        label_no=label_no,
        document_no=document_no,
        material_code=material_code,
        supplier_code=supplier_code,
        su_no=su_no,
        search=search,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
    )
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/labels/summary", response_model=list[WarehouseLabelSummaryPublic])
def list_label_summary(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    search: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str | None = Query(default=None),
    sort_order: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=200),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
) -> list[WarehouseLabelSummaryPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=200)
    filter_kwargs = dict(
        search=search,
        material_code=material_code,
        supplier_code=supplier_code,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    rows = svc.list_label_summary(
        **filter_kwargs,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=paging.offset,
        limit=paging.limit,
    )
    total = svc.count_label_summary(**filter_kwargs)
    set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/labels/by-document/{document_id}", response_model=list[WarehouseLabelPublic])
def list_labels_by_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> list[WarehouseLabelPublic]:
    return svc.list_labels(document_id=document_id, offset=0, limit=500)


@router.get("/labels/{label_no}", response_model=WarehouseLabelPublic)
def get_label(
    label_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> WarehouseLabelPublic:
    try:
        return svc.get_label_public(label_no)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/labels/{label_no}/barcode.svg")
def get_label_barcode_svg(
    label_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_barcode(
            svc,
            WarehouseCodeEntityRequest(target_type="LABEL", label_no=label_no),
        )
        return _svg_response(label_no, result.svg)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/labels/{label_no}/qrcode.svg")
def get_label_qrcode_svg(
    label_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(target_type="LABEL", label_no=label_no),
        )
        return _svg_response(label_no, result.svg)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/labels/{label_no}/events", response_model=list[WarehouseLabelEventPublic])
def list_label_events(
    label_no: str,
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[WarehouseLabelEventPublic]:
    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    rows = svc.list_label_events(label_no=label_no, offset=paging.offset, limit=paging.limit)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.post("/labels/print", response_model=LabelBatchResponse, status_code=status.HTTP_201_CREATED)
def print_labels(
    payload: LabelPrintRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.print"))],
) -> LabelBatchResponse:
    try:
        items = svc.print_labels(
            document_id=payload.document_id,
            item_ids=payload.item_ids,
            copies=payload.copies,
            printer_name=payload.printer_name,
            actor_user_id=get_actor_user_id(current),
            label_technology=payload.label_technology,
        )
        return LabelBatchResponse(items=items, total_printed=len(items))
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/labels/reprint", response_model=LabelBatchResponse)
def reprint_label(
    payload: LabelReprintRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.reprint"))],
) -> LabelBatchResponse:
    try:
        items = svc.reprint_label(
            label_no=payload.label_no,
            reason=payload.reason,
            copies=payload.copies,
            actor_user_id=get_actor_user_id(current),
            reprint_policy=payload.reprint_policy,
        )
        return LabelBatchResponse(items=items, total_printed=payload.copies)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/labels/cancel", response_model=WarehouseLabelPublic)
def cancel_label(
    payload: LabelCancelRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.reprint"))],
) -> WarehouseLabelPublic:
    try:
        return svc.cancel_label(
            label_no=payload.label_no,
            reason=payload.reason,
            actor_user_id=get_actor_user_id(current),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
