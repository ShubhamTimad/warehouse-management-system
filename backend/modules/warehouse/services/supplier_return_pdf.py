from __future__ import annotations

import io
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    HRFlowable,
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from modules.errors import NotFoundError
from modules.reports.export import _logo_path
from modules.warehouse.model import QualityInspection, WarehouseDocument, WarehouseDocumentItem
from modules.warehouse.service import WarehouseOpsService


class _NumberedCanvas(canvas.Canvas):
    """Two-pass canvas to compute and render total page count and footer."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_page_footer(num_pages)
            super().showPage()
        super().save()

    def _draw_page_footer(self, total_pages: int):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))

        now_str = datetime.now(timezone.utc).strftime("%d/%m/%Y %H:%M UTC")
        page_str = f"Page {self._pageNumber} of {total_pages}"

        # Footer divider line
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(36, 32, 559, 32)

        # Left: System name
        self.drawString(36, 20, "TiMAD Warehouse Management System — Supplier Return Order")
        # Center: Page number
        self.drawCentredString(297.5, 20, page_str)
        # Right: Generation timestamp
        self.drawRightString(559, 20, f"Generated: {now_str}")

        self.restoreState()


def _safe_text(value: str | None) -> str:
    if value is None:
        return "—"
    s = str(value).strip()
    return escape(s) if s else "—"


def _format_date(val) -> str:
    if val is None:
        return "—"
    if isinstance(val, str):
        return val[:10]
    if hasattr(val, "strftime"):
        return val.strftime("%d/%m/%Y")
    return str(val)


def _format_qty(val: Decimal | float | int | None) -> str:
    if val is None:
        return "0"
    num = float(val)
    if num.is_integer():
        return str(int(num))
    return f"{num:,.3f}"


def build_supplier_return_pdf(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
) -> tuple[str, bytes]:
    """Generates a professional Return Order to Supplier PDF document."""
    doc = service._get_document_by_types(document_id, ("SUPPLIER_RETURN",))
    if doc is None:
        raise NotFoundError(f"Supplier return document {document_id} not found.")

    # Find all linked quality inspections
    qis = list(
        service._db.scalars(
            select(QualityInspection)
            .options(
                selectinload(QualityInspection.document),
                selectinload(QualityInspection.rejection_bin),
            )
            .where(QualityInspection.supplier_return_document_id == doc.id)
            .order_by(QualityInspection.inspection_no.asc())
        ).all()
    )
    qi = qis[0] if qis else None

    meta = doc.meta_json or {}
    qi_doc = next((q.document for q in qis if q.document is not None), None)
    qi_meta = (qi_doc.meta_json if (qi_doc and isinstance(qi_doc.meta_json, dict)) else {})

    po_number = (
        meta.get("po_no")
        or meta.get("po_number")
        or qi_meta.get("po_no")
        or (qi_doc.external_reference_no if qi_doc else None)
        or "—"
    )
    gr_document_no = (
        meta.get("gr_document_no")
        or (qi_doc.document_no if qi_doc else None)
        or doc.external_reference_no
        or "—"
    )
    all_qi_nos = ", ".join(dict.fromkeys(q.inspection_no for q in qis if q.inspection_no))
    inspection_no = meta.get("inspection_no") or all_qi_nos or "—"
    all_reasons = "; ".join(
        dict.fromkeys(
            q.rejection_reason.strip()
            for q in qis
            if q.rejection_reason and q.rejection_reason.strip()
        )
    )
    rejection_reason = (
        meta.get("rejection_reason")
        or all_reasons
        or doc.remarks
        or "Quality Rejection / Specification Failure"
    )
    rejection_bin = (
        meta.get("blocked_bin_code")
        or meta.get("rejection_bin_code")
        or (qi.rejection_bin.bin_code if (qi and qi.rejection_bin) else None)
        or "QA-REJECT"
    )
    supplier_name = doc.supplier.supplier_name if doc.supplier else "—"
    supplier_code = doc.supplier.supplier_code if doc.supplier else "—"
    supplier_display = f"{supplier_code} - {supplier_name}" if doc.supplier else "—"

    plant_code = doc.plant.code if doc.plant else "—"
    plant_name = doc.plant.name if doc.plant else "—"
    warehouse_code = doc.warehouse.warehouse_code if doc.warehouse else "—"
    warehouse_name = doc.warehouse.warehouse_name if doc.warehouse else "—"

    created_by_name = doc.requested_by.full_name if doc.requested_by else (doc.requested_by.username if doc.requested_by else "QA Operator")
    approved_by_name = doc.approved_by.full_name if doc.approved_by else (doc.approved_by.username if doc.approved_by else "Warehouse In-Charge")

    return_date = _format_date(doc.posting_date or doc.document_date or doc.created_at)
    status_label = str(doc.status or "OPEN").upper()

    buf = io.BytesIO()
    pdf = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=32,
        bottomMargin=42,
    )

    base_styles = getSampleStyleSheet()
    styles = {
        "title": ParagraphStyle(
            "DocTitle",
            parent=base_styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#0F172A"),
            spaceAfter=2,
        ),
        "subtitle": ParagraphStyle(
            "DocSubtitle",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#64748B"),
        ),
        "badge_open": ParagraphStyle(
            "BadgeOpen",
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=colors.HexColor("#1E40AF"),
            alignment=TA_CENTER,
        ),
        "badge_dispatched": ParagraphStyle(
            "BadgeDispatched",
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=colors.HexColor("#15803D"),
            alignment=TA_CENTER,
        ),
        "section_heading": ParagraphStyle(
            "SectionHeading",
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.HexColor("#1E3A8A"),
            spaceAfter=4,
        ),
        "meta_label": ParagraphStyle(
            "MetaLabel",
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.HexColor("#475569"),
        ),
        "meta_val": ParagraphStyle(
            "MetaVal",
            fontName="Helvetica",
            fontSize=8,
            leading=10,
            textColor=colors.HexColor("#0F172A"),
        ),
        "th": ParagraphStyle(
            "TableHead",
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "th_r": ParagraphStyle(
            "TableHeadRight",
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "th_c": ParagraphStyle(
            "TableHeadCenter",
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9,
            textColor=colors.white,
            alignment=TA_CENTER,
        ),
        "td": ParagraphStyle(
            "TableData",
            fontName="Helvetica",
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor("#1E293B"),
            alignment=TA_LEFT,
        ),
        "td_c": ParagraphStyle(
            "TableDataCenter",
            fontName="Helvetica",
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor("#1E293B"),
            alignment=TA_CENTER,
        ),
        "td_mono": ParagraphStyle(
            "TableDataMono",
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor("#0F172A"),
            alignment=TA_LEFT,
        ),
        "td_r": ParagraphStyle(
            "TableDataRight",
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor("#0F172A"),
            alignment=TA_RIGHT,
        ),
        "notes": ParagraphStyle(
            "NotesBody",
            fontName="Helvetica",
            fontSize=7.5,
            leading=10,
            textColor=colors.HexColor("#475569"),
        ),
        "sign_title": ParagraphStyle(
            "SignTitle",
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.HexColor("#334155"),
            alignment=TA_CENTER,
        ),
        "sign_name": ParagraphStyle(
            "SignName",
            fontName="Helvetica",
            fontSize=7.5,
            leading=9,
            textColor=colors.HexColor("#64748B"),
            alignment=TA_CENTER,
        ),
    }

    available_width = 595.27 - 72  # ~523 pt

    story = []

    # 1. TOP HEADER: Logo & Company Information
    logo_file = _logo_path()
    if logo_file is not None:
        logo_img = Image(str(logo_file), width=1.4 * inch, height=0.42 * inch, kind="proportional")
    else:
        logo_img = Paragraph("<b>TiMAD WMS</b>", styles["title"])

    company_info = [
        Paragraph("<b>TiMAD Warehouse Solutions</b>", ParagraphStyle("CName", fontName="Helvetica-Bold", fontSize=9, leading=11, textColor=colors.HexColor("#0F172A"), alignment=TA_RIGHT)),
        Paragraph("Industrial Logistics & Materials Division", ParagraphStyle("CSub", fontName="Helvetica", fontSize=7.5, leading=9.5, textColor=colors.HexColor("#64748B"), alignment=TA_RIGHT)),
        Paragraph(f"Plant: {plant_code} | Warehouse: {warehouse_code}", ParagraphStyle("CLoc", fontName="Helvetica", fontSize=7.5, leading=9.5, textColor=colors.HexColor("#64748B"), alignment=TA_RIGHT)),
    ]

    header_table = Table(
        [[logo_img, company_info]],
        colWidths=[available_width * 0.45, available_width * 0.55],
    )
    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ])
    )
    story.append(header_table)
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#E2E8F0"), spaceAfter=8, spaceBefore=4))

    # 2. DOCUMENT TITLE
    story.append(Paragraph("RETURN ORDER TO SUPPLIER", styles["title"]))
    # story.append(Paragraph("Material Return Authorization & Goods Return Note (RTV)", styles["subtitle"]))
    story.append(Spacer(1, 6))

    # 3. METADATA & TRACEABILITY CARD (2 COLUMNS)
    meta_left = [
        [Paragraph("Return Document No:", styles["meta_label"]), Paragraph(f"<b>{_safe_text(doc.document_no)}</b>", styles["meta_val"])],
        [Paragraph("Return / Posting Date:", styles["meta_label"]), Paragraph(_safe_text(return_date), styles["meta_val"])],
        [Paragraph("Supplier:", styles["meta_label"]), Paragraph(f"<b>{_safe_text(supplier_display)}</b>", styles["meta_val"])],
        [Paragraph("Reason for Return:", styles["meta_label"]), Paragraph(_safe_text(rejection_reason), styles["meta_val"])],
        [Paragraph("Status:", styles["meta_label"]), Paragraph("<b>QA Reject</b>", styles["meta_val"])],
    ]

    meta_right = [
        [Paragraph("PO Number:", styles["meta_label"]), Paragraph(f"<b>{_safe_text(po_number)}</b>", styles["meta_val"])],
        [Paragraph("GR Document:", styles["meta_label"]), Paragraph(_safe_text(gr_document_no), styles["meta_val"])],
        [Paragraph("Quality Inspection Ref:", styles["meta_label"]), Paragraph(_safe_text(inspection_no), styles["meta_val"])],
        [Paragraph("Plant & Warehouse:", styles["meta_label"]), Paragraph(f"{_safe_text(plant_code)} / {_safe_text(warehouse_code)}", styles["meta_val"])],
        [Paragraph("Prepared / Inspected By:", styles["meta_label"]), Paragraph(_safe_text(created_by_name), styles["meta_val"])],
    ]

    left_subtable = Table(meta_left, colWidths=[available_width * 0.21, available_width * 0.27])
    left_subtable.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ("LEFTPADDING", (0, 0), (-1, -1), 2),
            ("RIGHTPADDING", (0, 0), (-1, -1), 2),
        ])
    )

    right_subtable = Table(meta_right, colWidths=[available_width * 0.22, available_width * 0.26])
    right_subtable.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ("LEFTPADDING", (0, 0), (-1, -1), 2),
            ("RIGHTPADDING", (0, 0), (-1, -1), 2),
        ])
    )

    meta_card = Table(
        [[left_subtable, right_subtable]],
        colWidths=[available_width * 0.50, available_width * 0.50],
    )
    meta_card.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
            ("ROUNDEDCORNERS", [6, 6, 6, 6]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(meta_card)
    story.append(Spacer(1, 10))

    # 4. RETURN LINE ITEMS TABLE
    story.append(Paragraph("Return Line Items", styles["section_heading"]))

    item_headers = [
        Paragraph("#", styles["th"]),
        Paragraph("Material Code", styles["th"]),
        Paragraph("Material Description", styles["th"]),
        Paragraph("Batch / Lot", styles["th"]),
        Paragraph("Qty", styles["th"]),
        Paragraph("UOM", styles["th"]),
        Paragraph("Status", styles["th"]),
    ]

    sorted_items = sorted(doc.items, key=lambda x: x.line_no)
    table_rows = [item_headers]

    total_return_qty = Decimal("0")
    for idx, item in enumerate(sorted_items, start=1):
        line_num = str(item.line_no or idx * 10)
        mat_code = item.material.material_code if item.material else "—"
        mat_name = item.material.material_name if item.material else (item.item_text or "—")
        batch_code = item.batch.batch_code if item.batch else (meta.get("batch_code") or "—")
        qty = Decimal(str(item.quantity or 0))
        total_return_qty += qty
        uom_str = str(item.uom or "EA")
        line_status = str(item.status or doc.status or "OPEN").upper()

        row_cells = [
            Paragraph(line_num, styles["td"]),
            Paragraph(f"<b>{_safe_text(mat_code)}</b>", styles["td_mono"]),
            Paragraph(_safe_text(mat_name), styles["td"]),
            Paragraph(_safe_text(batch_code), styles["td"]),
            Paragraph(f"<b>{_format_qty(qty)}</b>", styles["td_mono"]),
            Paragraph(_safe_text(uom_str), styles["td"]),
            Paragraph(_safe_text(line_status), styles["td"]),
        ]
        table_rows.append(row_cells)

    # Total row
    unique_uoms = list(dict.fromkeys(str(it.uom or "EA") for it in sorted_items))
    total_uom = unique_uoms[0] if len(unique_uoms) == 1 else ""
    summary_cells = [
        Paragraph(f"<b>TOTAL ({len(sorted_items)} line item{'s' if len(sorted_items) != 1 else ''})</b>", styles["td_mono"]),
        "",
        "",
        "",
        Paragraph(f"<b>{_format_qty(total_return_qty)}</b>", styles["td_mono"]),
        Paragraph(f"<b>{total_uom}</b>", styles["td_mono"]),
        "",
    ]
    table_rows.append(summary_cells)

    col_w = [
        available_width * 0.05,  # #
        available_width * 0.16,  # Material Code
        available_width * 0.34,  # Description
        available_width * 0.19,  # Batch
        available_width * 0.08,  # Qty
        available_width * 0.07,  # UOM
        available_width * 0.11,  # Status
    ]

    items_table = Table(table_rows, colWidths=col_w, repeatRows=1)
    t_style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),  # Navy header
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]

    # Alternating row colors
    for r in range(1, len(table_rows) - 1):
        if r % 2 == 0:
            t_style.append(("BACKGROUND", (0, r), (-1, r), colors.HexColor("#F8FAFC")))

    # Summary row style
    last_row_idx = len(table_rows) - 1
    t_style.extend([
        ("SPAN", (0, last_row_idx), (3, last_row_idx)),
        ("BACKGROUND", (0, last_row_idx), (-1, last_row_idx), colors.HexColor("#F1F5F9")),
        ("LINEABOVE", (0, last_row_idx), (-1, last_row_idx), 1, colors.HexColor("#94A3B8")),
    ])

    items_table.setStyle(TableStyle(t_style))
    story.append(items_table)
    story.append(Spacer(1, 12))

    # 5. NOTES & INSTRUCTIONS BOX
    notes_block = [
        Paragraph("<b>Terms & Instructions:</b>", styles["meta_label"]),
        Paragraph("1. Material listed above has failed incoming quality inspection or specification tolerance and is rejected.", styles["notes"]),
        Paragraph("2. Please issue corresponding credit note or send conforming replacement material referencing this Return Order No.", styles["notes"]),
        Paragraph("3. This is an authentic system-generated Return Order authorized by warehouse operations.", styles["notes"]),
    ]
    notes_table = Table([[notes_block]], colWidths=[available_width])
    notes_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ("ROUNDEDCORNERS", [4, 4, 4, 4]),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ])
    )
    story.append(notes_table)
    story.append(Spacer(1, 16))

    # 6. SIGNATURE & AUTHORIZATION BLOCK (3 SIGNATURE COLUMNS)
    sig_w = (available_width - 24) / 3

    sig_col1 = [
        Paragraph("<b>Prepared / Inspected By</b>", styles["sign_title"]),
        Spacer(1, 24),
        HRFlowable(width="80%", thickness=0.75, color=colors.HexColor("#94A3B8"), spaceAfter=3),
        Paragraph(f"<b>{_safe_text(created_by_name)}</b>", styles["sign_name"]),
        Paragraph("QA / Warehouse Inspector", styles["sign_name"]),
        Paragraph(f"Date: {_safe_text(return_date)}", styles["sign_name"]),
    ]

    sig_col2 = [
        Paragraph("<b>Approved By</b>", styles["sign_title"]),
        Spacer(1, 24),
        HRFlowable(width="80%", thickness=0.75, color=colors.HexColor("#94A3B8"), spaceAfter=3),
        Paragraph(f"<b>{_safe_text(approved_by_name)}</b>", styles["sign_name"]),
        Paragraph("Warehouse In-Charge / Manager", styles["sign_name"]),
        Paragraph("Date: ____ / ____ / ________", styles["sign_name"]),
    ]

    sig_col3 = [
        Paragraph("<b>Received By (Vendor / Carrier)</b>", styles["sign_title"]),
        Spacer(1, 24),
        HRFlowable(width="80%", thickness=0.75, color=colors.HexColor("#94A3B8"), spaceAfter=3),
        Paragraph("Signature & Official Stamp", styles["sign_name"]),
        Paragraph("Date: ____ / ____ / ________", styles["sign_name"]),
    ]

    sig_table = Table(
        [[sig_col1, sig_col2, sig_col3]],
        colWidths=[sig_w, sig_w, sig_w],
    )
    sig_table.setStyle(
        TableStyle([
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FAFAFA")),
            ("ROUNDEDCORNERS", [4, 4, 4, 4]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ])
    )

    story.append(KeepTogether([sig_table]))

    pdf.build(story, canvasmaker=_NumberedCanvas)

    filename = f"{doc.document_no}-return-order.pdf"
    return filename, buf.getvalue()
