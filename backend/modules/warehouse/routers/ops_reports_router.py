from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_permission
from modules.warehouse.routers.common import get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    GoodsReceiptReportRowPublic,
    IssuedReservationReportRowPublic,
    PhysicalInventoryReportRowPublic,
)
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import ops_reports

router = APIRouter(tags=["ops-reports"])


@router.get("/reports/goods-receipts", response_model=list[GoodsReceiptReportRowPublic])
def goods_receipt_report(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    warehouse_code: str = Query(...),
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=5000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=5000),
) -> list[GoodsReceiptReportRowPublic]:
    try:
        rows = ops_reports.list_goods_receipt_report(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )
        total = len(rows)
        paging = resolve_pagination(
            skip=skip,
            offset=offset,
            limit=limit,
            page=page,
            page_size=page_size,
            max_limit=5000,
        )
        set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
        return rows[paging.offset : paging.offset + paging.limit]
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/reports/goods-receipts.pdf")
def goods_receipt_report_pdf(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.labels.view"))],
    warehouse_code: str = Query(...),
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    columns: str | None = Query(None),
) -> Response:
    try:
        filename, content = ops_reports.build_goods_receipt_report_pdf(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
            columns=columns,
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/reports/issued-reservations", response_model=list[IssuedReservationReportRowPublic])
def issued_reservation_report(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    warehouse_code: str = Query(...),
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=5000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=5000),
) -> list[IssuedReservationReportRowPublic]:
    try:
        rows = ops_reports.list_issued_reservation_report(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )
        total = len(rows)
        paging = resolve_pagination(
            skip=skip,
            offset=offset,
            limit=limit,
            page=page,
            page_size=page_size,
            max_limit=5000,
        )
        set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
        return rows[paging.offset : paging.offset + paging.limit]
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/reports/issued-reservations.pdf")
def issued_reservation_report_pdf(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))],
    warehouse_code: str = Query(...),
    date_from: date = Query(..., alias="from"),
    date_to: date = Query(..., alias="to"),
    columns: str | None = Query(None),
) -> Response:
    try:
        filename, content = ops_reports.build_issued_reservation_report_pdf(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
            columns=columns,
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/reports/physical-inventory", response_model=list[PhysicalInventoryReportRowPublic])
def physical_inventory_report(
    response: Response,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    warehouse_code: str = Query(...),
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    pi_no: str | None = Query(None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=5000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=5000),
) -> list[PhysicalInventoryReportRowPublic]:
    try:
        rows = ops_reports.list_physical_inventory_report(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
            pi_no=pi_no,
        )
        total = len(rows)
        paging = resolve_pagination(
            skip=skip,
            offset=offset,
            limit=limit,
            page=page,
            page_size=page_size,
            max_limit=5000,
        )
        set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
        return rows[paging.offset : paging.offset + paging.limit]
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/reports/physical-inventory.pdf")
def physical_inventory_report_pdf(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[None, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    warehouse_code: str = Query(...),
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    pi_no: str | None = Query(None),
    columns: str | None = Query(None),
) -> Response:
    try:
        filename, content = ops_reports.build_physical_inventory_report_pdf(
            svc,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
            pi_no=pi_no,
            columns=columns,
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

