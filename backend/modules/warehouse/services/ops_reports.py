from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Callable

from reportlab.lib import colors
from sqlalchemy import Date, cast, func, select
from sqlalchemy.orm import joinedload, selectinload

from modules.platform.warehouse.model import Warehouse
from modules.reports.export import ReportDocument, build_pdf
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    PhysicalScanLine,
    PhysicalScanSession,
    WarehouseDocument,
    WarehouseDocumentItem,
)
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem
from modules.warehouse.schema import (
    GoodsReceiptReportRowPublic,
    IssuedReservationReportRowPublic,
    PhysicalInventoryReportRowPublic,
)

if False:  # pragma: no cover
    from modules.warehouse.service import WarehouseOpsService


def _fmt_date(value: date | None) -> str:
    if value is None:
        return ""
    return value.strftime("%d/%m/%Y")


def _pdf(
    title: str,
    headers: list[str],
    rows: list[list[str]],
    summary: tuple[tuple[str, str], ...],
    *,
    summary_count: str = "",
) -> bytes:
    document = ReportDocument(
        title=title,
        subtitle="",
        title_size=12,
        headers=headers,
        rows=rows,
        summary=summary,
        header_fill=colors.HexColor("#DBEAFE"),
        header_text=colors.HexColor("#1E3A8A"),
        center_title=True,
        summary_count=summary_count,
    )
    return build_pdf(document)


def _gr_date(document: WarehouseDocument) -> date | None:
    return document.posting_date or document.document_date


def _parse_columns(columns: str | list[str] | None, column_defs: dict[str, tuple[str, Callable]], default_keys: list[str]) -> list[str]:
    if not columns:
        return default_keys
    if isinstance(columns, str):
        keys = [k.strip() for k in columns.split(",") if k.strip()]
    else:
        keys = [str(k).strip() for k in columns if str(k).strip()]
    valid_keys = [k for k in keys if k in column_defs]
    return valid_keys if valid_keys else default_keys


GR_DEFAULT_KEYS = ["po_no", "po_date", "gr_no", "gr_date", "line_no", "material_code", "material_description", "quantity", "uom"]

GR_COLUMN_DEFS: dict[str, tuple[str, Callable[[GoodsReceiptReportRowPublic], str]]] = {
    "po_no": ("PO No", lambda r: r.po_no or ""),
    "po_date": ("PO Date", lambda r: _fmt_date(r.po_date)),
    "gr_no": ("GR No.", lambda r: r.gr_no or ""),
    "gr_date": ("Posting Date", lambda r: _fmt_date(r.gr_date)),
    "line_no": ("Item", lambda r: str(r.line_no)),
    "material_code": ("Material Code", lambda r: r.material_code or ""),
    "material_name": ("Material Name", lambda r: r.material_name or ""),
    "material_description": ("Material Description", lambda r: r.material_description or ""),
    "batch_no": ("Batch No", lambda r: r.batch_no or ""),
    "quantity": ("Quantity", lambda r: str(r.quantity)),
    "uom": ("UOM", lambda r: r.uom or ""),
    "manufacturing_date": ("Mfg Date", lambda r: _fmt_date(r.manufacturing_date)),
    "shelf_life_days": ("Shelf Life", lambda r: str(r.shelf_life_days) if r.shelf_life_days is not None else ""),
    "supplier_code": ("Supplier Code", lambda r: r.supplier_code or ""),
    "supplier_name": ("Supplier", lambda r: r.supplier_name or ""),
    "reference_no": ("Ref No", lambda r: r.reference_no or ""),
    "plant": ("Plant", lambda r: r.plant or ""),
    "warehouse": ("Warehouse", lambda r: r.warehouse or ""),
    "storage_location": ("Storage Loc", lambda r: r.storage_location or ""),
    "bin_code": ("Bin Code", lambda r: r.bin_code or ""),
    "status": ("Status", lambda r: r.status or ""),
    "created_by": ("Received By", lambda r: r.created_by or ""),
    "remarks": ("Remarks", lambda r: r.remarks or ""),
}


def list_goods_receipt_report(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
) -> list[GoodsReceiptReportRowPublic]:
    if date_from > date_to:
        raise ValueError("From date cannot be later than to date")

    warehouse = warehouse_code.strip().upper()
    stmt = (
        select(WarehouseDocumentItem)
        .join(WarehouseDocumentItem.document)
        .join(Warehouse, WarehouseDocument.warehouse_id == Warehouse.id)
        .options(
            joinedload(WarehouseDocumentItem.document).joinedload(WarehouseDocument.plant),
            joinedload(WarehouseDocumentItem.document).joinedload(WarehouseDocument.supplier),
            joinedload(WarehouseDocumentItem.document).joinedload(WarehouseDocument.requested_by),
            joinedload(WarehouseDocumentItem.material),
            joinedload(WarehouseDocumentItem.batch),
            joinedload(WarehouseDocumentItem.to_bin),
        )
        .where(
            WarehouseDocument.document_type == "GOODS_RECEIPT",
            func.upper(Warehouse.warehouse_code) == warehouse,
            func.coalesce(WarehouseDocument.posting_date, WarehouseDocument.document_date).between(date_from, date_to),
        )
        .order_by(
            WarehouseDocument.posting_date.desc(),
            WarehouseDocument.document_no.desc(),
            WarehouseDocumentItem.line_no.asc(),
        )
    )
    items = svc._db.scalars(stmt).unique().all()

    # Pre-fetch PO dates from purchase_orders master table if available
    po_numbers: set[str] = set()
    for it in items:
        m = it.document.meta_json if isinstance(it.document.meta_json, dict) else {}
        p_no = str(m.get("po_no") or it.document.external_reference_no or "").strip().upper()
        if p_no:
            po_numbers.add(p_no)

    po_date_map: dict[str, date] = {}
    if po_numbers:
        from modules.platform.purchase_orders.model import PurchaseOrder
        po_records = svc._db.scalars(
            select(PurchaseOrder).where(func.upper(PurchaseOrder.po_number).in_(po_numbers))
        ).all()
        for po in po_records:
            if po.po_date:
                po_date_map[po.po_number.strip().upper()] = po.po_date

    rows: list[GoodsReceiptReportRowPublic] = []
    line_by_gr: dict[str, int] = {}
    for item in items:
        document = item.document
        material = item.material
        batch = item.batch
        meta = document.meta_json if isinstance(document.meta_json, dict) else {}
        item_meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        description = ""
        if material is not None:
            description = material.material_description or material.material_name or ""
        if not description:
            description = item.item_text or ""
        next_line = line_by_gr.get(document.document_no, 0) + 1
        line_by_gr[document.document_no] = next_line

        po_num = str(meta.get("po_no") or "").strip() or str(document.external_reference_no or "").strip() or None

        # Parse PO date from (1) purchase_orders master, (2) meta_json, or (3) document.document_date
        parsed_po_date: date | None = None
        if po_num and po_num.upper() in po_date_map:
            parsed_po_date = po_date_map[po_num.upper()]

        if parsed_po_date is None:
            po_date_raw = meta.get("po_date") or meta.get("purchase_order_date") or meta.get("document_date")
            if isinstance(po_date_raw, date):
                parsed_po_date = po_date_raw
            elif isinstance(po_date_raw, str) and len(po_date_raw) >= 10:
                try:
                    parsed_po_date = date.fromisoformat(po_date_raw[:10])
                except ValueError:
                    pass

        if parsed_po_date is None and document.document_date is not None:
            parsed_po_date = document.document_date

        # Parse batch code
        batch_code = (
            (batch.batch_code if batch else None)
            or item_meta.get("batch_code")
            or item_meta.get("batch_no")
            or meta.get("batch_no")
            or None
        )

        # Supplier details
        supplier_code = document.supplier.supplier_code if document.supplier else None
        supplier_name = (
            (document.supplier.supplier_name if document.supplier else None)
            or meta.get("supplier_name")
            or meta.get("vendor_name")
            or None
        )

        # Plant / Warehouse / Bin
        plant_val = document.plant.name if document.plant else (meta.get("plant") or None)
        bin_val = item.to_bin.bin_code if item.to_bin else (item_meta.get("bin_code") or meta.get("bin_code") or None)
        storage_loc = item_meta.get("storage_location") or meta.get("storage_location") or None

        # Created by
        created_by_user = document.requested_by.full_name or document.requested_by.username if document.requested_by else None

        rows.append(
            GoodsReceiptReportRowPublic(
                po_no=po_num,
                po_date=parsed_po_date,
                gr_no=document.document_no,
                gr_date=_gr_date(document),
                line_no=next_line,
                material_code=material.material_code if material else "",
                material_name=material.material_name if material else None,
                material_description=description,
                batch_no=batch_code,
                quantity=item.quantity,
                uom=item.uom,
                manufacturing_date=batch.manufacturing_date if batch else None,
                shelf_life_days=material.shelf_life_days if material else None,
                supplier_code=supplier_code,
                supplier_name=supplier_name,
                reference_no=document.external_reference_no or meta.get("challan_no") or None,
                plant=plant_val,
                warehouse=warehouse_code,
                storage_location=storage_loc,
                bin_code=bin_val,
                status=document.status,
                created_by=created_by_user,
                remarks=document.remarks,
            )
        )
    return rows


def build_goods_receipt_report_pdf(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
    columns: str | list[str] | None = None,
) -> tuple[str, bytes]:
    rows = list_goods_receipt_report(
        svc,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    selected_keys = _parse_columns(columns, GR_COLUMN_DEFS, GR_DEFAULT_KEYS)
    pdf_headers = [GR_COLUMN_DEFS[k][0] for k in selected_keys]
    pdf_rows = [
        [GR_COLUMN_DEFS[k][1](row) for k in selected_keys]
        for row in rows
    ]
    content = _pdf(
        "Material Receipt Report",
        pdf_headers,
        pdf_rows,
        (
            ("Warehouse", warehouse_code.strip().upper()),
            ("From date", _fmt_date(date_from)),
            ("To date", _fmt_date(date_to)),
        ),
        summary_count=str(len(rows)),
    )
    return f"gr-report-{date_from.isoformat()}-to-{date_to.isoformat()}.pdf", content


ISSUED_DEFAULT_KEYS = ["reservation_no", "line_no", "material_code", "material_description", "issued_qty", "remaining", "uom", "issued_date", "issued_by"]

ISSUED_COLUMN_DEFS: dict[str, tuple[str, Callable[[IssuedReservationReportRowPublic], str]]] = {
    "reservation_no": ("Reservation No", lambda r: r.reservation_no or ""),
    "reservation_date": ("Reservation Date", lambda r: _fmt_date(r.reservation_date)),
    "issue_no": ("Issue Doc No", lambda r: r.issue_no or ""),
    "issue_date": ("Issued Date", lambda r: _fmt_date(r.issue_date)),
    "movement_code": ("Movement Type", lambda r: r.movement_code or ""),
    "line_no": ("Item", lambda r: str(r.line_no)),
    "material_code": ("Material Code", lambda r: r.material_code or ""),
    "material_name": ("Material Name", lambda r: r.material_name or ""),
    "material_description": ("Material Description", lambda r: r.material_description or ""),
    "batch_no": ("Batch No", lambda r: r.batch_no or ""),
    "issued_qty": ("Issued Qty", lambda r: str(r.issued_qty)),
    "remaining": ("Balance Qty", lambda r: str(r.remaining)),
    "uom": ("UOM", lambda r: r.uom or ""),
    "issued_by": ("Issued By", lambda r: r.issued_by or ""),
    "department": ("Department", lambda r: r.department or ""),
    "cost_center": ("Cost Center", lambda r: r.cost_center or ""),
    "recipient": ("Recipient", lambda r: r.recipient or ""),
    "plant": ("Plant", lambda r: r.plant or ""),
    "warehouse": ("Warehouse", lambda r: r.warehouse or ""),
    "from_bin": ("Source Bin", lambda r: r.from_bin or ""),
    "to_bin": ("Dest Bin", lambda r: r.to_bin or ""),
    "status": ("Status", lambda r: r.status or ""),
    "remarks": ("Remarks", lambda r: r.remarks or ""),
}


def list_issued_reservation_report(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
) -> list[IssuedReservationReportRowPublic]:
    if date_from > date_to:
        raise ValueError("From date cannot be later than to date")

    warehouse = warehouse_code.strip().upper()
    reservations = svc._db.scalars(
        select(WarehouseReservation)
        .join(Warehouse, WarehouseReservation.warehouse_id == Warehouse.id)
        .options(
            joinedload(WarehouseReservation.plant),
            selectinload(WarehouseReservation.items).selectinload(WarehouseReservationItem.material),
        )
        .where(
            func.upper(Warehouse.warehouse_code) == warehouse,
            WarehouseReservation.process_type == "ISSUE",
        )
        .order_by(WarehouseReservation.reservation_date.desc(), WarehouseReservation.reservation_number.desc())
    ).unique().all()

    issue_docs = svc._db.scalars(
        select(WarehouseDocument)
        .join(Warehouse, WarehouseDocument.warehouse_id == Warehouse.id)
        .options(joinedload(WarehouseDocument.requested_by))
        .where(
            WarehouseDocument.document_type == "ISSUE_RESERVATION",
            func.upper(Warehouse.warehouse_code) == warehouse,
        )
    ).unique().all()
    issuer_by_reservation: dict[str, tuple[date | None, str, str]] = {}
    for document in issue_docs:
        reservation_no = str(document.external_reference_no or "").strip().upper()
        if not reservation_no:
            meta = document.meta_json if isinstance(document.meta_json, dict) else {}
            reservation_no = str(meta.get("warehouse_reservation_number") or "").strip().upper()
        if not reservation_no:
            continue
        user = document.requested_by
        name = ""
        if user is not None:
            name = user.full_name or user.username or ""
        issued_on = document.posting_date or document.document_date
        previous = issuer_by_reservation.get(reservation_no)
        if previous is not None and previous[0] is not None and (issued_on is None or issued_on < previous[0]):
            continue
        issuer_by_reservation[reservation_no] = (issued_on, name, document.document_no)

    rows: list[IssuedReservationReportRowPublic] = []
    for reservation in reservations:
        res_key = reservation.reservation_number.strip().upper()
        issued_on, issued_by, doc_no = issuer_by_reservation.get(res_key, (None, "", ""))
        issued_items = [item for item in reservation.items if Decimal(item.issued_quantity or 0) > 0]
        if not issued_items:
            continue
        if issued_on is None:
            stamped = [item.updated_at for item in issued_items if item.updated_at]
            issued_on = max(stamped).date() if stamped else reservation.reservation_date
        if issued_on is None or issued_on < date_from or issued_on > date_to:
            continue

        plant_name = reservation.plant.name if reservation.plant else None

        for index, item in enumerate(sorted(issued_items, key=lambda row: row.line_no), start=1):
            material = item.material
            description = ""
            if material is not None:
                description = material.material_description or material.material_name or ""
            if not description:
                description = item.item_text or ""
            rows.append(
                IssuedReservationReportRowPublic(
                    reservation_no=reservation.reservation_number,
                    reservation_date=reservation.reservation_date,
                    issue_no=doc_no or None,
                    issue_date=issued_on,
                    movement_code="ISSUE_RESERVATION",
                    line_no=index,
                    material_code=material.material_code if material else "",
                    material_name=material.material_name if material else None,
                    material_description=description,
                    batch_no=None,
                    issued_qty=item.issued_quantity,
                    remaining=item.open_quantity,
                    uom=item.uom,
                    issued_by=issued_by or None,
                    department=None,
                    cost_center=reservation.external_reference_no,
                    recipient=None,
                    plant=plant_name,
                    warehouse=warehouse_code,
                    from_bin=None,
                    to_bin=None,
                    status=reservation.status,
                    remarks=reservation.remarks,
                )
            )
    return rows


def build_issued_reservation_report_pdf(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
    columns: str | list[str] | None = None,
) -> tuple[str, bytes]:
    rows = list_issued_reservation_report(
        svc,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    selected_keys = _parse_columns(columns, ISSUED_COLUMN_DEFS, ISSUED_DEFAULT_KEYS)
    pdf_headers = [ISSUED_COLUMN_DEFS[k][0] for k in selected_keys]
    pdf_rows = [
        [ISSUED_COLUMN_DEFS[k][1](row) for k in selected_keys]
        for row in rows
    ]
    content = _pdf(
        "Material Issuance Report",
        pdf_headers,
        pdf_rows,
        (
            ("Warehouse", warehouse_code.strip().upper()),
            ("From date", _fmt_date(date_from)),
            ("To date", _fmt_date(date_to)),
        ),
        summary_count=str(len(rows)),
    )
    return f"issued-report-{date_from.isoformat()}-to-{date_to.isoformat()}.pdf", content


PI_DEFAULT_KEYS = ["pi_no", "count_date", "material_code", "material_name", "batch_no", "book_qty", "counted_qty", "difference_qty", "uom", "bin_code", "status"]

PI_COLUMN_DEFS: dict[str, tuple[str, Callable[[PhysicalInventoryReportRowPublic], str]]] = {
    "pi_no": ("Document No.", lambda r: r.pi_no or ""),
    "count_date": ("Count Date", lambda r: _fmt_date(r.count_date)),
    "document_date": ("Doc Date", lambda r: _fmt_date(r.document_date)),
    "line_no": ("Item", lambda r: str(r.line_no)),
    "material_code": ("Material Code", lambda r: r.material_code or ""),
    "material_name": ("Material Description", lambda r: r.material_name or ""),
    "batch_no": ("SR. No. / Batch No.", lambda r: r.batch_no or ""),
    "book_qty": ("System Qty", lambda r: str(r.book_qty)),
    "counted_qty": ("Counted Qty", lambda r: str(r.counted_qty) if r.counted_qty is not None else "—"),
    "difference_qty": ("Variance", lambda r: str(r.difference_qty) if r.difference_qty is not None else "—"),
    "uom": ("UOM", lambda r: r.uom or ""),
    "bin_code": ("Bin Code", lambda r: r.bin_code or ""),
    "storage_location": ("Storage Loc", lambda r: r.storage_location or ""),
    "plant": ("Plant", lambda r: r.plant or ""),
    "warehouse": ("Warehouse", lambda r: r.warehouse or ""),
    "status": ("Status", lambda r: r.status or ""),
    "counted_by": ("Counted By", lambda r: r.counted_by or ""),
    "verified_by": ("Verified By", lambda r: r.verified_by or ""),
    "remarks": ("Remarks", lambda r: r.remarks or ""),
}


def _warehouse_material_qty(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    material_codes: set[str],
) -> dict[str, Decimal]:
    """Total system stock quantity of each material across all bins in the warehouse."""
    if not material_codes:
        return {}
    wh = str(warehouse_code or "").strip().upper()
    total_expr = InventoryQuant.available_qty + InventoryQuant.allocated_qty + InventoryQuant.blocked_qty
    stmt = (
        select(
            Material.material_code,
            func.coalesce(func.sum(total_expr), 0),
        )
        .select_from(InventoryQuant)
        .join(Material, InventoryQuant.material_id == Material.id)
        .join(Warehouse, InventoryQuant.warehouse_id == Warehouse.id)
        .where(
            func.upper(Material.material_code).in_(material_codes),
            total_expr > 0,
        )
        .group_by(Material.material_code)
    )
    if wh:
        stmt = stmt.where(func.upper(Warehouse.warehouse_code) == wh)
    return {
        str(mat_code or "").strip().upper(): Decimal(str(qty or 0))
        for mat_code, qty in svc._db.execute(stmt).all()
        if mat_code
    }


def list_physical_inventory_report(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date | None = None,
    date_to: date | None = None,
    pi_no: str | None = None,
) -> list[PhysicalInventoryReportRowPublic]:
    if date_from and date_to and date_from > date_to:
        raise ValueError("From date cannot be later than to date")

    warehouse = warehouse_code.strip().upper()
    stmt = (
        select(PhysicalInventoryItem)
        .join(PhysicalInventoryItem.document)
        .join(Warehouse, PhysicalInventoryDocument.warehouse_id == Warehouse.id)
        .options(
            joinedload(PhysicalInventoryItem.document).joinedload(PhysicalInventoryDocument.plant),
            joinedload(PhysicalInventoryItem.document).joinedload(PhysicalInventoryDocument.created_by),
            joinedload(PhysicalInventoryItem.document).joinedload(PhysicalInventoryDocument.verified_by),
            joinedload(PhysicalInventoryItem.material),
            joinedload(PhysicalInventoryItem.batch),
            joinedload(PhysicalInventoryItem.bin),
            joinedload(PhysicalInventoryItem.counted_by),
            joinedload(PhysicalInventoryItem.verified_by),
        )
        .where(
            func.upper(Warehouse.warehouse_code) == warehouse,
        )
    )
    if pi_no:
        stmt = stmt.where(func.upper(PhysicalInventoryDocument.pi_no) == pi_no.strip().upper())
    elif date_from and date_to:
        stmt = stmt.where(cast(PhysicalInventoryDocument.created_at, Date).between(date_from, date_to))
    elif date_from:
        stmt = stmt.where(cast(PhysicalInventoryDocument.created_at, Date) >= date_from)
    elif date_to:
        stmt = stmt.where(cast(PhysicalInventoryDocument.created_at, Date) <= date_to)

    stmt = stmt.order_by(
        PhysicalInventoryDocument.created_at.desc(),
        PhysicalInventoryDocument.pi_no.desc(),
    )
    items = svc._db.scalars(stmt).unique().all()
    rows: list[PhysicalInventoryReportRowPublic] = []
    if items:
        for index, item in enumerate(items, start=1):
            doc = item.document
            mat = item.material
            counted = item.final_physical_quantity if item.final_physical_quantity is not None else item.counted_qty
            diff = item.difference if item.difference is not None else (item.variance_qty if item.variance_qty is not None else (
                counted - item.book_qty if counted is not None else None
            ))
            if item.counted_by is not None:
                c_by = item.counted_by.full_name or item.counted_by.username
            elif doc.created_by is not None:
                c_by = doc.created_by.full_name or doc.created_by.username
            else:
                c_by = None
            if item.verified_by is not None:
                v_by = item.verified_by.full_name or item.verified_by.username
            elif doc.verified_by is not None:
                v_by = doc.verified_by.full_name or doc.verified_by.username
            else:
                v_by = None
            rows.append(
                PhysicalInventoryReportRowPublic(
                    pi_no=doc.pi_no,
                    count_date=item.counted_at.date() if item.counted_at else (doc.count_due_date or doc.created_at.date()),
                    document_date=doc.created_at.date(),
                    line_no=index,
                    material_code=mat.material_code if mat else "",
                    material_name=mat.material_name if mat else None,
                    batch_no=item.batch.batch_code if item.batch else None,
                    book_qty=item.book_qty,
                    counted_qty=counted,
                    difference_qty=diff,
                    uom=item.uom,
                    bin_code=item.bin.bin_code if item.bin else None,
                    storage_location=None,
                    plant=doc.plant.name if doc.plant else None,
                    warehouse=warehouse_code,
                    status=item.count_status or doc.status,
                    counted_by=c_by,
                    verified_by=v_by,
                    remarks=item.remarks or doc.remarks,
                )
            )
    else:
        # Fallback to physical_scan_sessions (the active physical inventory workflow)
        scan_stmt = (
            select(PhysicalScanSession)
            .options(selectinload(PhysicalScanSession.lines))
            .where(func.upper(PhysicalScanSession.warehouse_code) == warehouse)
        )
        if pi_no:
            scan_stmt = scan_stmt.where(func.upper(PhysicalScanSession.session_no) == pi_no.strip().upper())
        elif date_from and date_to:
            scan_stmt = scan_stmt.where(cast(PhysicalScanSession.started_at, Date).between(date_from, date_to))
        elif date_from:
            scan_stmt = scan_stmt.where(cast(PhysicalScanSession.started_at, Date) >= date_from)
        elif date_to:
            scan_stmt = scan_stmt.where(cast(PhysicalScanSession.started_at, Date) <= date_to)

        from modules.warehouse.services.physical_scan import _batch_codes_for_scan_lines

        scan_stmt = scan_stmt.order_by(PhysicalScanSession.started_at.desc())
        sessions = svc._db.scalars(scan_stmt).unique().all()
        all_material_codes = {
            str(line.material_code or "").strip().upper()
            for session in sessions
            for line in (session.lines or [])
            if line.material_code
        }
        wh_qty_by_mat = _warehouse_material_qty(
            svc,
            warehouse_code=warehouse,
            material_codes=all_material_codes,
        )
        idx = 1
        for session in sessions:
            lines = session.lines or []
            if not lines:
                rows.append(
                    PhysicalInventoryReportRowPublic(
                        pi_no=session.session_no,
                        count_date=session.started_at.date() if session.started_at else None,
                        document_date=session.started_at.date() if session.started_at else None,
                        line_no=idx,
                        material_code="—",
                        material_name="No lines counted",
                        batch_no=None,
                        book_qty=Decimal("0"),
                        counted_qty=Decimal("0"),
                        difference_qty=Decimal("0"),
                        uom="—",
                        bin_code=None,
                        storage_location=None,
                        plant=session.plant_code,
                        warehouse=session.warehouse_code,
                        status=session.status,
                        counted_by=None,
                        verified_by=None,
                        remarks=session.remarks,
                    )
                )
                idx += 1
                continue
            batch_by_key = _batch_codes_for_scan_lines(
                svc,
                warehouse_code=session.warehouse_code,
                lines=lines,
            )
            grouped_lines: dict[tuple[str, str], dict] = {}
            for line in lines:
                bin_code = str(line.bin_code or "").strip()
                mat_code = str(line.material_code or "").strip()
                bin_key = bin_code.upper()
                mat_key = mat_code.upper()
                key = (bin_key, mat_key)
                qty_val = Decimal(str(line.quantity or 0))
                sn = (line.serial_number or "").strip()

                group = grouped_lines.get(key)
                if group is None:
                    group = {
                        "bin_code": bin_code or line.bin_code,
                        "material_code": mat_code or "—",
                        "material_name": line.material_name or mat_code,
                        "uom": line.uom or "EA",
                        "total_qty": Decimal("0"),
                        "serials": [],
                        "scanned_at": line.scanned_at,
                    }
                    grouped_lines[key] = group

                group["total_qty"] += qty_val
                if sn and sn not in group["serials"]:
                    group["serials"].append(sn)
                if not group["material_name"] and line.material_name:
                    group["material_name"] = line.material_name
                if line.scanned_at and (group["scanned_at"] is None or line.scanned_at > group["scanned_at"]):
                    group["scanned_at"] = line.scanned_at

            for key, group in grouped_lines.items():
                serial_or_batch = (
                    ", ".join(group["serials"])
                    if group["serials"]
                    else (batch_by_key.get(key) or None)
                )
                total_qty = group["total_qty"]
                system_qty = wh_qty_by_mat.get(key[1], Decimal("0"))
                diff_qty = total_qty - system_qty
                scanned_at = group["scanned_at"]
                rows.append(
                    PhysicalInventoryReportRowPublic(
                        pi_no=session.session_no,
                        count_date=scanned_at.date() if scanned_at else (session.started_at.date() if session.started_at else None),
                        document_date=session.started_at.date() if session.started_at else None,
                        line_no=idx,
                        material_code=group["material_code"],
                        material_name=group["material_name"],
                        batch_no=serial_or_batch,
                        book_qty=system_qty,
                        counted_qty=total_qty,
                        difference_qty=diff_qty,
                        uom=group["uom"],
                        bin_code=group["bin_code"],
                        storage_location=None,
                        plant=session.plant_code,
                        warehouse=session.warehouse_code,
                        status=session.status,
                        counted_by=None,
                        verified_by=None,
                        remarks=session.remarks,
                    )
                )
                idx += 1
    return rows


def build_physical_inventory_report_pdf(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date | None = None,
    date_to: date | None = None,
    pi_no: str | None = None,
    columns: str | list[str] | None = None,
) -> tuple[str, bytes]:
    rows = list_physical_inventory_report(
        svc,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
        pi_no=pi_no,
    )
    selected_keys = _parse_columns(columns, PI_COLUMN_DEFS, PI_DEFAULT_KEYS)
    pdf_headers = [PI_COLUMN_DEFS[k][0] for k in selected_keys]
    pdf_rows = [
        [PI_COLUMN_DEFS[k][1](row) for k in selected_keys]
        for row in rows
    ]
    meta_pairs: list[tuple[str, str]] = [
        ("Warehouse", warehouse_code.strip().upper()),
    ]
    if pi_no:
        meta_pairs.append(("PI Document", pi_no.strip().upper()))
    if date_from:
        meta_pairs.append(("From date", _fmt_date(date_from)))
    if date_to:
        meta_pairs.append(("To date", _fmt_date(date_to)))

    content = _pdf(
        "Physical Inventory Report",
        pdf_headers,
        pdf_rows,
        tuple(meta_pairs),
        summary_count=str(len(rows)),
    )
    if pi_no:
        filename = f"pi-report-{pi_no.strip()}.pdf"
    elif date_from and date_to:
        filename = f"pi-report-{date_from.isoformat()}-to-{date_to.isoformat()}.pdf"
    else:
        filename = f"pi-report-{warehouse_code.strip().upper()}.pdf"
    return filename, content

