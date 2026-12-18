from __future__ import annotations

import os
import tempfile
import uuid
from io import BytesIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile, Query, Response, status
from fastapi.responses import StreamingResponse

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import (
    get_user_permitted_warehouse_ids,
    require_any_permission,
    require_permission,
    validate_user_warehouse_access,
)
from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.schemas import ImportResult
from modules.warehouse.routers.common import (
    GOODS_RECEIPT_DOCUMENT_TYPES,
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptFormOptionsPublic,
    WarehouseDocumentItemPublic,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

router = APIRouter(tags=["goods-receipts"])


@router.get("/goods-receipts", response_model=list[WarehouseDocumentPublic])
def list_goods_receipts(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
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
    from core import redis_cache

    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    cache_k = redis_cache.cache_key(
        "goods-receipts",
        status=status_filter,
        plant_id=plant_id,
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        offset=paging.offset,
        limit=paging.limit,
    )
    cached = redis_cache.get_json(cache_k)
    if isinstance(cached, dict) and isinstance(cached.get("items"), list):
        set_pagination_headers(
            response,
            total=int(cached.get("total") or len(cached["items"])),
            offset=paging.offset,
            limit=paging.limit,
        )
        return cached["items"]
    if isinstance(cached, list):
        # Legacy list-only cache entries (pre total-count).
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    list_kwargs = dict(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        permitted_warehouse_ids=permitted,
    )
    # Lightweight list: header joins + SQL item aggregates (no full item graph).
    rows = svc.list_goods_receipts(
        **list_kwargs,
        offset=paging.offset,
        limit=paging.limit,
    )
    total = svc.count_goods_receipts(**list_kwargs)
    redis_cache.set_json(
        cache_k,
        {"items": redis_cache.dump_models(rows), "total": total},
        ttl_seconds=60,
    )
    set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/goods-receipts/form-options", response_model=GoodsReceiptFormOptionsPublic)
def goods_receipt_form_options(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GoodsReceiptFormOptionsPublic | dict:
    from core import redis_cache

    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    if permitted is None:
        key = redis_cache.cache_key("form-options", kind="goods-receipts")
        cached = redis_cache.get_json(key)
        if cached is not None:
            return cached

        options = svc.build_goods_receipt_form_options(permitted_warehouse_ids=None)
        redis_cache.set_json(
            key,
            redis_cache.dump_model(options),
            ttl_seconds=120,
        )
        return options

    return svc.build_goods_receipt_form_options(permitted_warehouse_ids=permitted)


@router.post("/goods-receipts", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_goods_receipt(
    payload: GoodsReceiptCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.print"))],
) -> WarehouseDocumentPublic:
    try:
        from core import redis_cache
        permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
        doc = svc.create_goods_receipt(
            payload,
            actor_user_id=get_actor_user_id(current),
            permitted_warehouse_ids=permitted,
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:goods-receipts:")
        return doc
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.put("/goods-receipts/{document_id}", response_model=WarehouseDocumentPublic)
def update_goods_receipt(
    document_id: uuid.UUID,
    payload: GoodsReceiptCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.print"))],
) -> WarehouseDocumentPublic:
    try:
        from core import redis_cache
        doc = svc._get_document_by_types(document_id, GOODS_RECEIPT_DOCUMENT_TYPES)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), doc.warehouse_id)
        permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
        res = svc.update_goods_receipt(
            document_id,
            payload,
            actor_user_id=get_actor_user_id(current),
            permitted_warehouse_ids=permitted,
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:goods-receipts:")
        return res
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/goods-receipts/export")
def download_goods_receipt_export(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
):
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    content = svc.build_goods_receipt_export(permitted_warehouse_ids=permitted)
    return StreamingResponse(
        BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="goods_receipts.xlsx"'},
    )


@router.get("/goods-receipts/import-template")
def download_goods_receipt_import_template(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
):
    content = svc.build_goods_receipt_import_template()
    return StreamingResponse(
        BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="goods_receipt_import_template.xlsx"'},
    )


@router.post("/goods-receipts/import", response_model=ImportResult)
def import_goods_receipts(
    file: UploadFile = File(...),
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)] = None,
    current: Annotated[CurrentUser, Depends(get_current_user)] = None,
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "warehouse_ops.labels.print",
                "warehouse_ops.labels.create",
                "warehouse_ops.labels.view",
                "warehouse_ops.documents.create",
                "warehouse_ops.documents.view",
            )
        ),
    ] = None,
) -> ImportResult:
    filename_lower = (file.filename or "").lower()
    if not (filename_lower.endswith(".xlsx") or filename_lower.endswith(".csv")):
        raise translate_warehouse_error(
            ValueError("Upload an .xlsx or .csv file generated from the GR import template.")
        )

    content = file.file.read()
    if filename_lower.endswith(".csv"):
        import csv
        from io import StringIO
        text_content = content.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(StringIO(text_content))
        rows = [dict(r) for r in reader]
    else:
        tmp = tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False)
        try:
            tmp.write(content)
            tmp.close()
            rows = read_excel(tmp.name)
        except Exception as exc:
            raise translate_warehouse_error(ValueError("Unable to read the uploaded Excel file.")) from exc
        finally:
            if os.path.exists(tmp.name):
                os.remove(tmp.name)

    try:
        from core import redis_cache

        permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
        result = svc.import_goods_receipts(
            rows,
            actor_user_id=get_actor_user_id(current),
            permitted_warehouse_ids=permitted,
        )
        redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:goods-receipts:")
        return result
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/goods-receipts/{document_id}", response_model=WarehouseDocumentPublic)
def get_goods_receipt(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> WarehouseDocumentPublic:
    try:
        doc = svc._get_document_by_types(document_id, GOODS_RECEIPT_DOCUMENT_TYPES)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), doc.warehouse_id)
        return svc._serialize_document(doc)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/goods-receipts/{document_id}/items", response_model=list[WarehouseDocumentItemPublic])
def list_goods_receipt_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        doc = svc._get_document_by_types(document_id, GOODS_RECEIPT_DOCUMENT_TYPES)
        validate_user_warehouse_access(svc._db, get_actor_user_id(current), doc.warehouse_id)
        return svc.list_document_items(document_id, allowed_types=GOODS_RECEIPT_DOCUMENT_TYPES)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise translate_warehouse_error(exc) from exc
