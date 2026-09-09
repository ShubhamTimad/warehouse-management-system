from __future__ import annotations

from datetime import date
from decimal import Decimal

from reportlab.lib import colors
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from modules.platform.warehouse.model import Warehouse
from modules.reports.export import ReportDocument, build_pdf
from modules.warehouse.model import WarehouseDocument, WarehouseDocumentItem
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem
from modules.warehouse.schema import GoodsReceiptReportRowPublic, IssuedReservationReportRowPublic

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
            joinedload(WarehouseDocumentItem.document),
            joinedload(WarehouseDocumentItem.material),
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
    rows: list[GoodsReceiptReportRowPublic] = []
    line_by_gr: dict[str, int] = {}
    for item in items:
        document = item.document
        material = item.material
        meta = document.meta_json if isinstance(document.meta_json, dict) else {}
        description = ""
        if material is not None:
            description = material.material_description or material.material_name or ""
        if not description:
            description = item.item_text or ""
        next_line = line_by_gr.get(document.document_no, 0) + 1
        line_by_gr[document.document_no] = next_line
        rows.append(
            GoodsReceiptReportRowPublic(
                po_no=str(meta.get("po_no") or "").strip() or None,
                gr_no=document.document_no,
                gr_date=_gr_date(document),
                line_no=next_line,
                material_code=material.material_code if material else "",
                material_description=description,
                quantity=item.quantity,
                uom=item.uom,
            )
        )
    return rows


def build_goods_receipt_report_pdf(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
) -> tuple[str, bytes]:
    rows = list_goods_receipt_report(
        svc,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    pdf_rows = [
        [
            row.po_no or "",
            row.gr_no,
            _fmt_date(row.gr_date),
            str(row.line_no),
            row.material_code,
            row.material_description,
            str(row.quantity),
            row.uom,
        ]
        for row in rows
    ]
    content = _pdf(
        "Material Receipt Report",
        ["PO No", "GR No", "GR Date", "Item", "Material Code", "Material Description", "Quantity", "UOM"],
        pdf_rows,
        (
            ("Warehouse", warehouse_code.strip().upper()),
            ("From date", _fmt_date(date_from)),
            ("To date", _fmt_date(date_to)),
        ),
        summary_count=str(len(rows)),
    )
    return f"gr-report-{date_from.isoformat()}-to-{date_to.isoformat()}.pdf", content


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
        .options(selectinload(WarehouseReservation.items).selectinload(WarehouseReservationItem.material))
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
    issuer_by_reservation: dict[str, tuple[date | None, str]] = {}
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
        issuer_by_reservation[reservation_no] = (issued_on, name)

    rows: list[IssuedReservationReportRowPublic] = []
    for reservation in reservations:
        issued_on, issued_by = issuer_by_reservation.get(reservation.reservation_number.strip().upper(), (None, ""))
        issued_items = [item for item in reservation.items if Decimal(item.issued_quantity or 0) > 0]
        if not issued_items:
            continue
        if issued_on is None:
            stamped = [item.updated_at for item in issued_items if item.updated_at]
            issued_on = max(stamped).date() if stamped else reservation.reservation_date
        if issued_on is None or issued_on < date_from or issued_on > date_to:
            continue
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
                    line_no=index,
                    material_code=material.material_code if material else "",
                    material_description=description,
                    issued_qty=item.issued_quantity,
                    issued_date=issued_on,
                    issued_by=issued_by or None,
                    remaining=item.open_quantity,
                    uom=item.uom,
                )
            )
    return rows


def build_issued_reservation_report_pdf(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    date_from: date,
    date_to: date,
) -> tuple[str, bytes]:
    rows = list_issued_reservation_report(
        svc,
        warehouse_code=warehouse_code,
        date_from=date_from,
        date_to=date_to,
    )
    pdf_rows = [
        [
            row.reservation_no,
            str(row.line_no),
            row.material_code,
            row.material_description,
            str(row.issued_qty),
            row.uom,
            _fmt_date(row.issued_date),
            row.issued_by or "",
            str(row.remaining),
        ]
        for row in rows
    ]
    content = _pdf(
        "Material Issuance Report",
        ["Reservation No", "Item", "Material Code", "Material Description", "Issued Qty", "UOM", "Issued Date", "Issued By", "Remaining"],
        pdf_rows,
        (
            ("Warehouse", warehouse_code.strip().upper()),
            ("From date", _fmt_date(date_from)),
            ("To date", _fmt_date(date_to)),
        ),
        summary_count=str(len(rows)),
    )
    return f"issued-report-{date_from.isoformat()}-to-{date_to.isoformat()}.pdf", content
