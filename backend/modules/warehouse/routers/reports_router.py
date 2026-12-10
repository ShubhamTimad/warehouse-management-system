from __future__ import annotations

import csv
import io
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from db.session import get_db
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MaterialSerial,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
)

router = APIRouter(prefix="/reports", tags=["warehouse-reports"])


def _build_material_stock_report(
    db: Session,
    *,
    search: str | None = None,
    warehouse_code: str | None = None,
    bin_code: str | None = None,
) -> dict:
    stmt = (
        select(
            InventoryQuant,
            Material,
            Bin,
            Warehouse,
            StorageLocation,
            MaterialBatch,
        )
        .join(Material, InventoryQuant.material_id == Material.id)
        .join(Bin, InventoryQuant.bin_id == Bin.id)
        .join(Warehouse, InventoryQuant.warehouse_id == Warehouse.id)
        .outerjoin(StorageLocation, InventoryQuant.storage_location_id == StorageLocation.id)
        .outerjoin(MaterialBatch, InventoryQuant.batch_id == MaterialBatch.id)
        .where(InventoryQuant.available_qty > 0)
    )

    if search and isinstance(search, str):
        s_clean = f"%{search.strip()}%"
        stmt = stmt.where(
            (Material.material_code.ilike(s_clean))
            | (Material.material_name.ilike(s_clean))
            | (Bin.bin_code.ilike(s_clean))
        )

    if warehouse_code and isinstance(warehouse_code, str):
        stmt = stmt.where(Warehouse.warehouse_code == warehouse_code.strip())

    if bin_code and isinstance(bin_code, str):
        stmt = stmt.where(Bin.bin_code == bin_code.strip())

    stmt = stmt.order_by(Material.material_code.asc(), Bin.bin_code.asc())
    rows = db.execute(stmt).all()

    # Pre-fetch all stored serial numbers grouped by (material_id, bin_id)
    serials_stmt = select(MaterialSerial).where(MaterialSerial.status == "STORED")
    all_serials = list(db.scalars(serials_stmt))

    serial_map: dict[tuple[str, str], list[str]] = {}
    for ms in all_serials:
        key = (str(ms.material_id), str(ms.bin_id))
        if key not in serial_map:
            serial_map[key] = []
        serial_map[key].append(ms.serial_number)

    report_items = []
    total_available_qty = Decimal("0")

    for quant, material, bin_row, wh_row, sl_row, batch_row in rows:
        key = (str(quant.material_id), str(quant.bin_id))
        serials_list = serial_map.get(key, [])
        avail = Decimal(quant.available_qty or 0)
        total_available_qty += avail

        report_items.append({
            "id": str(quant.id),
            "material_id": str(material.id),
            "material_code": material.material_code,
            "material_name": material.material_name,
            "is_serial_managed": bool(material.is_serial_managed),
            "is_batch_managed": bool(material.is_batch_managed),
            "warehouse_code": wh_row.warehouse_code if wh_row else "",
            "storage_location_code": getattr(sl_row, "storage_location_code", getattr(sl_row, "name", "")) if sl_row else "",
            "bin_id": str(bin_row.id),
            "bin_code": bin_row.bin_code,
            "batch_code": batch_row.batch_code if batch_row else None,
            "available_qty": float(avail),
            "allocated_qty": float(quant.allocated_qty or 0),
            "blocked_qty": float(quant.blocked_qty or 0),
            "uom": quant.uom or material.base_uom or "UNIT",
            "serial_count": len(serials_list),
            "serial_numbers": serials_list,
            "last_inventory_date": quant.last_inventory_date.isoformat() if quant.last_inventory_date else None,
        })

    return {
        "summary": {
            "total_positions": len(report_items),
            "total_available_qty": float(total_available_qty),
        },
        "total": len(report_items),
        "items": report_items,
    }


@router.get("/stock")
def get_material_stock_report(
    response: Response,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int | None = Query(default=None, ge=1, le=5000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=5000),
):
    _ = current
    payload = _build_material_stock_report(
        db,
        search=search,
        warehouse_code=warehouse_code,
        bin_code=bin_code,
    )
    items = payload["items"]
    total = len(items)
    if page is not None or page_size is not None or limit is not None or offset is not None or skip > 0:
        paging = resolve_pagination(
            skip=skip,
            offset=offset,
            limit=limit or total or 200,
            page=page,
            page_size=page_size,
            max_limit=5000,
        )
        payload["items"] = items[paging.offset : paging.offset + paging.limit]
        set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    else:
        set_pagination_headers(response, total=total, offset=0, limit=max(1, total))
    return payload


@router.get("/stock/export")
def export_material_stock_csv(
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None),
):
    _ = current
    data = _build_material_stock_report(db, search=search)
    items = data.get("items", [])

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Material Code",
        "Material Name",
        "Warehouse",
        "Storage Location",
        "Bin Code",
        "Batch Code",
        "Available Qty",
        "Allocated Qty",
        "Blocked Qty",
        "UOM",
        "Serial Managed",
        "Serial Numbers",
        "Last Inventory Date",
    ])

    for item in items:
        writer.writerow([
            item["material_code"],
            item["material_name"],
            item["warehouse_code"],
            item["storage_location_code"],
            item["bin_code"],
            item["batch_code"] or "",
            item["available_qty"],
            item["allocated_qty"],
            item["blocked_qty"],
            item["uom"],
            "Yes" if item["is_serial_managed"] else "No",
            ", ".join(item["serial_numbers"]),
            item["last_inventory_date"] or "",
        ])

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"Material_Stock_Report_{timestamp}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _build_issued_material_report(
    db: Session,
    *,
    search: str | None = None,
) -> dict:
    # Query inventory transactions for material issues (ISSUE_CONFIRM, MATERIAL_ISSUE, ISSUE)
    stmt = (
        select(
            InventoryTransaction,
            Material,
            Bin,
            MaterialBatch,
        )
        .join(Material, InventoryTransaction.material_id == Material.id)
        .outerjoin(Bin, InventoryTransaction.from_bin_id == Bin.id)
        .outerjoin(MaterialBatch, InventoryTransaction.batch_id == MaterialBatch.id)
        .where(
            InventoryTransaction.transaction_type.in_([
                "ISSUE_CONFIRM",
                "MATERIAL_ISSUE",
                "GOODS_ISSUE",
                "ISSUE",
            ])
        )
    )

    if search and isinstance(search, str):
        s_clean = f"%{search.strip()}%"
        stmt = stmt.where(
            (Material.material_code.ilike(s_clean))
            | (Material.material_name.ilike(s_clean))
            | (InventoryTransaction.reference_document_no.ilike(s_clean))
            | (InventoryTransaction.transaction_no.ilike(s_clean))
        )

    stmt = stmt.order_by(InventoryTransaction.posting_date.desc())
    rows = db.execute(stmt).all()

    # Pre-fetch issued serial labels or serial numbers
    serials_stmt = select(MaterialSerial).where(MaterialSerial.status.in_(["ISSUED", "CONSUMED"]))
    issued_serials = list(db.scalars(serials_stmt))

    issued_serial_map: dict[str, list[str]] = {}
    for ms in issued_serials:
        mat_id = str(ms.material_id)
        if mat_id not in issued_serial_map:
            issued_serial_map[mat_id] = []
        issued_serial_map[mat_id].append(ms.serial_number)

    report_items = []
    total_issued_qty = Decimal("0")

    for txn, material, bin_row, batch_row in rows:
        issued_qty = Decimal(txn.quantity or 0)
        total_issued_qty += issued_qty
        mat_serials = issued_serial_map.get(str(material.id), [])

        report_items.append({
            "id": str(txn.id),
            "transaction_no": txn.transaction_no,
            "transaction_type": txn.transaction_type,
            "reference_document_type": txn.reference_document_type or "MATERIAL_RESERVATION",
            "reference_document_no": txn.reference_document_no or "RESERVATION",
            "reference_item_no": txn.reference_item_no or "10",
            "material_id": str(material.id),
            "material_code": material.material_code,
            "material_name": material.material_name,
            "is_serial_managed": bool(material.is_serial_managed),
            "from_bin_code": bin_row.bin_code if bin_row else "Main Storage",
            "batch_code": batch_row.batch_code if batch_row else None,
            "quantity": float(issued_qty),
            "uom": txn.uom or material.base_uom or "UNIT",
            "posting_date": txn.posting_date.isoformat() if txn.posting_date else None,
            "performed_by": txn.performed_by,
            "status": txn.status,
            "remarks": txn.remarks,
            "issued_serials": mat_serials[: int(issued_qty)] if material.is_serial_managed else [],
        })

    return {
        "summary": {
            "total_issued_records": len(report_items),
            "total_issued_qty": float(total_issued_qty),
        },
        "total": len(report_items),
        "items": report_items,
    }


@router.get("/issued")
def get_issued_material_report(
    response: Response,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int | None = Query(default=None, ge=1, le=5000),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=5000),
):
    _ = current
    payload = _build_issued_material_report(db, search=search)
    items = payload["items"]
    total = len(items)
    if page is not None or page_size is not None or limit is not None or offset is not None or skip > 0:
        paging = resolve_pagination(
            skip=skip,
            offset=offset,
            limit=limit or total or 200,
            page=page,
            page_size=page_size,
            max_limit=5000,
        )
        payload["items"] = items[paging.offset : paging.offset + paging.limit]
        set_pagination_headers(response, total=total, offset=paging.offset, limit=paging.limit)
    else:
        set_pagination_headers(response, total=total, offset=0, limit=max(1, total))
    return payload


@router.get("/issued/export")
def export_issued_material_csv(
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    search: str | None = Query(default=None),
):
    _ = current
    data = _build_issued_material_report(db, search=search)
    items = data.get("items", [])

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Transaction No",
        "Reference Doc No",
        "Material Code",
        "Material Name",
        "From Bin",
        "Batch Code",
        "Issued Qty",
        "UOM",
        "Issued Serials",
        "Posting Date",
        "Remarks",
    ])

    for item in items:
        writer.writerow([
            item["transaction_no"],
            item["reference_document_no"],
            item["material_code"],
            item["material_name"],
            item["from_bin_code"],
            item["batch_code"] or "",
            item["quantity"],
            item["uom"],
            ", ".join(item["issued_serials"]),
            item["posting_date"] or "",
            item["remarks"] or "",
        ])

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"Issued_Material_Report_{timestamp}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
