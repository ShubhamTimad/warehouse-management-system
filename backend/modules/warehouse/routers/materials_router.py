from __future__ import annotations

import os
import tempfile
from io import BytesIO, StringIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_any_permission, require_permission
from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.schemas import ImportResult
from modules.warehouse.routers.common import (
    get_actor_user_id,
    get_warehouse_ops_service,
    translate_warehouse_error,
)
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
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    search: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[MaterialPublic]:
    from core import redis_cache

    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    key = redis_cache.cache_key("materials", search=search, offset=paging.offset, limit=paging.limit)
    cached = redis_cache.get_json(key)
    if cached is not None:
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    rows = svc.list_materials(search=search, offset=paging.offset, limit=paging.limit)
    redis_cache.set_json(key, redis_cache.dump_models(rows), ttl_seconds=300)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/materials/import-template")
def download_material_import_template(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "warehouse_ops.materials.view",
                "warehouse_ops.materials.create",
                "warehouse_ops.labels.print",
            )
        ),
    ],
):
    content = svc.build_material_import_template()
    return StreamingResponse(
        BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="material_import_template.xlsx"'},
    )


@router.post("/materials/import", response_model=ImportResult)
def import_materials(
    file: UploadFile = File(...),
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)] = None,
    current: Annotated[CurrentUser, Depends(get_current_user)] = None,
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "warehouse_ops.materials.create",
                "warehouse_ops.materials.view",
                "warehouse_ops.labels.print",
            )
        ),
    ] = None,
) -> ImportResult:
    filename_lower = (file.filename or "").lower()
    if not (filename_lower.endswith(".xlsx") or filename_lower.endswith(".csv")):
        raise translate_warehouse_error(
            ValueError("Upload an .xlsx or .csv file generated from the Material import template.")
        )

    content = file.file.read()
    if filename_lower.endswith(".csv"):
        import csv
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
        return svc.import_materials(rows, actor_user_id=get_actor_user_id(current))
    except (ConflictError, NotFoundError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/materials/export")
def export_materials(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "warehouse_ops.materials.view",
                "warehouse_ops.materials.create",
            )
        ),
    ],
):
    content = svc.export_materials()
    return StreamingResponse(
        BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="materials_export.xlsx"'},
    )


@router.post("/materials", response_model=MaterialPublic, status_code=status.HTTP_201_CREATED)
def create_material(
    payload: MaterialCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.create"))],
) -> MaterialPublic:
    try:
        from core import redis_cache
        res = svc.create_material(payload)
        redis_cache.invalidate_master_caches()
        return res
    except (ConflictError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/materials/bulk", response_model=list[MaterialPublic], status_code=status.HTTP_201_CREATED)
def create_material_list(
    payload: list[MaterialCreateRequest],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.create"))],
) -> list[MaterialPublic]:
    try:
        from core import redis_cache
        res = svc.create_materials(payload)
        redis_cache.invalidate_master_caches()
        return res
    except (ConflictError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


@router.get(
    "/materials/{material_code}/goods-receipts",
    response_model=list[MaterialGoodsReceiptHistoryPublic],
)
def list_material_goods_receipt_history(
    material_code: str,
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[MaterialGoodsReceiptHistoryPublic]:
    try:
        paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
        rows = svc.list_material_goods_receipt_history(material_code, offset=paging.offset, limit=paging.limit)
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return rows
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get(
    "/materials/{material_code}/movement-history",
    response_model=MaterialMovementHistoryPublic,
)
def list_material_movement_history(
    material_code: str,
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> MaterialMovementHistoryPublic:
    try:
        paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
        result = svc.list_material_movement_history(material_code, offset=paging.offset, limit=paging.limit)
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return result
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
        from core import redis_cache
        res = svc.update_material(material_code, payload)
        redis_cache.invalidate_master_caches()
        return res
    except (ConflictError, ValueError, NotFoundError) as exc:
        raise translate_warehouse_error(exc) from exc
