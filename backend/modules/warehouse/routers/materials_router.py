from __future__ import annotations

import os
import tempfile
from io import BytesIO, StringIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import get_user_permitted_warehouse_ids, require_any_permission, require_permission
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
    MaterialListItemPublic,
    MaterialMovementHistoryPublic,
    MaterialPublic,
    MaterialStockSummaryPublic,
    MaterialUpdateRequest,
)
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["materials"])


def _resolve_material_warehouse_scope(
    svc: WarehouseOpsService,
    current: CurrentUser,
    warehouse_code: str | None,
) -> tuple[list | None, str]:
    from sqlalchemy import func, select
    from modules.platform.warehouse.model import Warehouse

    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    if warehouse_code and warehouse_code.strip():
        norm_wh = warehouse_code.strip().upper()
        wh_id = svc._db.scalar(
            select(Warehouse.id).where(func.upper(Warehouse.warehouse_code) == norm_wh)
        )
        if wh_id is not None and (permitted is None or wh_id in permitted):
            return [wh_id], f"WH:{norm_wh}"
        return [], f"WH:{norm_wh}:NONE"

    if permitted is None:
        return None, "ALL"
    ids = sorted(permitted, key=str)
    return ids, ",".join(str(wid) for wid in ids) or "NONE"


@router.get("/materials", response_model=list[MaterialListItemPublic])
def list_materials(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    search: str | None = Query(default=None),
    stock_status: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    include_attachments: bool = Query(
        default=False,
        description="Ignored for list; attachments are detail-only. Kept for compatibility.",
    ),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[MaterialListItemPublic]:
    from core import redis_cache

    paging = resolve_pagination(skip=skip, offset=offset, limit=limit, page=page, page_size=page_size, max_limit=500)
    warehouse_ids, scope_key = _resolve_material_warehouse_scope(svc, current, warehouse_code)
    key = redis_cache.cache_key(
        "materials",
        shape="list_item_v1",
        scope=scope_key,
        stock_status=stock_status or "ALL",
        search=search,
        offset=paging.offset,
        limit=paging.limit,
    )
    cached = redis_cache.get_json(key)
    if isinstance(cached, dict) and isinstance(cached.get("items"), list):
        set_pagination_headers(
            response,
            total=int(cached.get("total") or len(cached["items"])),
            offset=paging.offset,
            limit=paging.limit,
        )
        return cached["items"]
    if isinstance(cached, list):
        # Legacy list-only cache (pre total-count / slim shape).
        set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
        return cached

    list_kwargs = dict(
        search=search,
        stock_status=stock_status,
        warehouse_ids=warehouse_ids,
    )
    rows = svc.list_materials_page(
        **list_kwargs,
        offset=paging.offset,
        limit=paging.limit,
    )
    total = svc.count_materials(**list_kwargs)
    redis_cache.set_json(
        key,
        {"items": redis_cache.dump_models(rows), "total": total},
        ttl_seconds=120,
    )
    set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/materials/stock-summary", response_model=MaterialStockSummaryPublic)
def get_material_stock_summary(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    search: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
) -> MaterialStockSummaryPublic:
    from core import redis_cache

    warehouse_ids, scope_key = _resolve_material_warehouse_scope(svc, current, warehouse_code)
    key = redis_cache.cache_key("materials", kind="stock-summary", scope=scope_key, search=search)
    cached = redis_cache.get_json(key)
    if cached is not None:
        return MaterialStockSummaryPublic.model_validate(cached)

    summary = svc.get_material_stock_summary(search=search, warehouse_ids=warehouse_ids)
    redis_cache.set_json(key, redis_cache.dump_model(summary), ttl_seconds=60)
    return summary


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


@router.get("/materials/{material_code}", response_model=MaterialPublic)
def get_material_detail(
    material_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.materials.view"))],
    warehouse_code: str | None = Query(default=None),
) -> MaterialPublic:
    try:
        warehouse_ids, _ = _resolve_material_warehouse_scope(svc, current, warehouse_code)
        return svc.get_material(material_code, warehouse_ids=warehouse_ids)
    except NotFoundError as exc:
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
