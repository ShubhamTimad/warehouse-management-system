from __future__ import annotations

import io
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

BRAND_RED = colors.HexColor("#E1242A")
BRAND_NAVY = colors.HexColor("#1E3A8A")
ROW_ALT = colors.HexColor("#F8FAFC")
def _logo_path() -> Path | None:
    """Docker copies backend/assets only. Local dev also has frontend/public."""
    here = Path(__file__).resolve()
    candidates = (
        here.parents[2] / "assets" / "timad-logo.png",
        here.parents[3] / "frontend" / "public" / "timad-logo.png",
        Path("/app/backend/assets/timad-logo.png"),
    )
    for path in candidates:
        if path.is_file():
            return path
    return None

PDF_MARGIN = 36
PDF_BODY_FONT = 7
PDF_HEADER_FONT = 7.5
PDF_TITLE_FONT = 16
PDF_SUBTITLE_FONT = 9
MIN_COL_WIDTH = 28
MAX_COL_WIDTH = 110

_COMPACT_HEADERS = frozenset({"plant", "status", "scans in period", "scans", "fy status", "sr no", "sr. no", "sr no."})
_MEDIUM_HEADERS = frozenset({"asset code", "rfid code", "rfid", "last verification", "scan time", "created at", "completed at", "verified at", "scanned at"})
_FLEXIBLE_HEADERS = frozenset({"asset name", "order number", "rejection reason", "description", "functional location", "actual location"})


def _header_key(header: str) -> str:
    return header.strip().lower()


def _column_bounds(header: str, available_width: float) -> tuple[float, float]:
    key = _header_key(header)
    if key in _FLEXIBLE_HEADERS:
        return 72, available_width * 0.45
    if key in _COMPACT_HEADERS:
        return 28, 58
    if key in _MEDIUM_HEADERS or "verification" in key or "date" in key:
        return 44, 82
    return MIN_COL_WIDTH, MAX_COL_WIDTH


@dataclass(frozen=True)
class ReportDocument:
    title: str
    subtitle: str
    headers: list[str]
    rows: list[list[str]]
    summary: tuple[tuple[str, str], ...] = ()
    title_line: str = ""
    title_size: float | None = None
    header_fill: colors.Color | None = None
    header_text: colors.Color | None = None
    center_title: bool = False
    summary_count: str = ""


def _safe_cell(value: str | None) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _clean_pdf_text(value: str) -> str:
    text = _safe_cell(value)
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text)
    return escape(text)


def _logo_image():
    """Official TiMAD logo bundled in the backend image."""
    logo_path = _logo_path()
    if logo_path is not None:
        return Image(str(logo_path), width=1.35 * inch, height=0.42 * inch, kind="proportional")
    fallback = ParagraphStyle(
        "LogoFallback",
        fontName="Helvetica-Bold",
        fontSize=14,
        textColor=BRAND_RED,
    )
    return Paragraph("TiMAD", fallback)


def _pdf_styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "ReportTitle",
            parent=base["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=PDF_TITLE_FONT,
            leading=18,
            textColor=colors.HexColor("#111827"),
            spaceAfter=2,
        ),
        "subtitle": ParagraphStyle(
            "ReportSubtitle",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=PDF_SUBTITLE_FONT,
            leading=12,
            textColor=colors.HexColor("#6B7280"),
        ),
        "title_line": ParagraphStyle(
            "ReportTitleLine",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=13,
            textColor=colors.HexColor("#111827"),
        ),
        "header": ParagraphStyle(
            "ReportHeaderCell",
            fontName="Helvetica-Bold",
            fontSize=PDF_HEADER_FONT,
            leading=9,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "cell": ParagraphStyle(
            "ReportBodyCell",
            fontName="Helvetica",
            fontSize=PDF_BODY_FONT,
            leading=9,
            textColor=colors.HexColor("#111827"),
            alignment=TA_LEFT,
            wordWrap="LTR",
        ),
        "summary_label": ParagraphStyle(
            "ReportSummaryLabel",
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#374151"),
            alignment=TA_LEFT,
        ),
        "summary_value": ParagraphStyle(
            "ReportSummaryValue",
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#111827"),
            alignment=TA_LEFT,
        ),
        "empty": ParagraphStyle(
            "ReportEmpty",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=14,
            textColor=colors.HexColor("#6B7280"),
        ),
    }


def _column_weights(headers: list[str], rows: list[list[str]]) -> list[float]:
    weights: list[float] = []
    for idx, header in enumerate(headers):
        key = _header_key(header)
        content_cap = 80 if key == "asset name" else 48
        max_len = len(header)
        for row in rows:
            if idx < len(row):
                cell = _safe_cell(row[idx])
                max_len = max(max_len, min(len(cell), content_cap))
        if key in _FLEXIBLE_HEADERS:
            max_len = max(max_len, 24)
        if key in _COMPACT_HEADERS:
            max_len = min(max_len, 10)
        if key in {"last verification", "scan time", "created at", "completed at"}:
            max_len = max(max_len, 14)
        weights.append(float(max(max_len, 6)))
    return weights


def _column_widths(headers: list[str], rows: list[list[str]], available_width: float) -> list[float]:
    weights = _column_weights(headers, rows)
    bounds = [_column_bounds(header, available_width) for header in headers]
    mins = [lo for lo, _ in bounds]
    maxs = [hi for _, hi in bounds]
    total_weight = sum(weights) or 1.0

    widths = [mins[i] + (available_width - sum(mins)) * (weights[i] / total_weight) for i in range(len(headers))]

    for _ in range(12):
        for i in range(len(widths)):
            widths[i] = max(mins[i], min(maxs[i], widths[i]))
        delta = available_width - sum(widths)
        if abs(delta) < 0.5:
            break
        growable = [
            (i, weights[i])
            for i in range(len(widths))
            if delta > 0 and widths[i] < maxs[i] - 0.5
        ]
        if not growable:
            if delta < 0:
                scale = available_width / sum(widths)
                widths = [w * scale for w in widths]
            break
        grow_weight = sum(w for _, w in growable)
        for i, weight in growable:
            share = delta * (weight / grow_weight)
            widths[i] = min(maxs[i], widths[i] + share)

    remainder = available_width - sum(widths)
    if abs(remainder) > 0.5:
        flex_indices = [i for i, header in enumerate(headers) if _header_key(header) in _FLEXIBLE_HEADERS]
        if flex_indices:
            flex_weight = sum(weights[i] for i in flex_indices) or 1.0
            for i in flex_indices:
                widths[i] += remainder * (weights[i] / flex_weight)
        elif widths:
            widths[0] += remainder

    return widths


def _pdf_header_block(document: ReportDocument, styles: dict[str, ParagraphStyle], width: float) -> Table:
    logo = _logo_image()
    title_size = document.title_size or PDF_TITLE_FONT
    title_align = TA_CENTER if document.center_title else TA_LEFT
    title_style = ParagraphStyle(
        "ReportTitleSized",
        parent=styles["title"],
        fontSize=title_size,
        leading=title_size + 2,
        spaceAfter=1,
        alignment=title_align,
    )
    title_line_style = ParagraphStyle(
        "ReportTitleLineAligned",
        parent=styles["title_line"],
        alignment=title_align,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitleAligned",
        parent=styles["subtitle"],
        alignment=title_align,
    )
    meta_rows = [[Paragraph(_clean_pdf_text(document.title), title_style)]]
    if document.title_line:
        meta_rows.append([Paragraph(_clean_pdf_text(document.title_line), title_line_style)])
    if document.subtitle:
        meta_rows.append([Paragraph(_clean_pdf_text(document.subtitle), subtitle_style)])
    side_width = 1.55 * inch
    title_width = width - (side_width * 2) if document.center_title else width - side_width
    meta = Table(
        meta_rows,
        colWidths=[title_width],
    )
    meta.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    if document.center_title:
        header = Table([[logo, meta, ""]], colWidths=[side_width, title_width, side_width])
    else:
        header = Table([[logo, meta]], colWidths=[side_width, width - side_width])
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    return header


def _pdf_data_table(
    document: ReportDocument,
    styles: dict[str, ParagraphStyle],
    available_width: float,
) -> Table:
    col_widths = _column_widths(document.headers, document.rows, available_width)
    header_fill = document.header_fill or BRAND_NAVY
    header_text = document.header_text or colors.white
    header_style = ParagraphStyle(
        "ReportHeaderCellColored",
        parent=styles["header"],
        textColor=header_text,
    )
    header_row = [Paragraph(_clean_pdf_text(h), header_style) for h in document.headers]
    body_rows = [
        [Paragraph(_clean_pdf_text(cell), styles["cell"]) for cell in row]
        for row in document.rows
    ]
    table = Table([header_row, *body_rows], colWidths=col_widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), header_fill),
                ("TEXTCOLOR", (0, 0), (-1, 0), header_text),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROW_ALT]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def _draw_page_frame(canvas, doc) -> None:
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#E5E7EB"))
    canvas.setLineWidth(0.5)
    canvas.line(PDF_MARGIN, 28, doc.pagesize[0] - PDF_MARGIN, 28)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#6B7280"))
    canvas.drawString(PDF_MARGIN, 16, "TiMAD — Confidential")
    canvas.drawRightString(doc.pagesize[0] - PDF_MARGIN, 16, f"Page {canvas.getPageNumber()}")
    canvas.restoreState()


def build_xlsx(document: ReportDocument) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Report"

    ws.append([document.title])
    ws.append([document.subtitle])
    ws["A1"].font = Font(bold=True, size=14)
    ws["A2"].font = Font(size=10)

    if document.summary:
        ws.append([])
        for label, value in document.summary:
            ws.append([label, value])
        for row_idx in range(4, 4 + len(document.summary)):
            ws[f"A{row_idx}"].font = Font(bold=True)

    ws.append([])
    ws.append(document.headers)
    header_row = ws.max_row
    xlsx_header_fill = PatternFill("solid", fgColor="1E3A8A")
    xlsx_header_font = Font(bold=True, color="FFFFFF")
    for cell in ws[header_row]:
        cell.font = xlsx_header_font
        cell.fill = xlsx_header_fill

    for row in document.rows:
        ws.append([_safe_cell(v) for v in row])

    for col_idx, header in enumerate(document.headers, start=1):
        key = _header_key(header)
        max_len = len(header)
        for row in document.rows:
            if col_idx - 1 < len(row):
                max_len = max(max_len, len(_safe_cell(row[col_idx - 1])))
        if key in _FLEXIBLE_HEADERS:
            width_cap = 64
        elif key in _COMPACT_HEADERS:
            width_cap = 16
        else:
            width_cap = 48
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max_len + 2, width_cap)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _pdf_summary_block(
    document: ReportDocument,
    styles: dict[str, ParagraphStyle],
    available_width: float,
) -> Table | None:
    if not document.summary:
        return None
    count_text = (document.summary_count or "").strip()
    label_w = available_width * 0.18
    value_w = available_width * 0.32
    count_label_w = available_width * 0.14
    count_value_w = available_width - label_w - value_w - count_label_w
    rows = []
    for index, (label, value) in enumerate(document.summary):
        if index == 0 and count_text:
            rows.append(
                [
                    Paragraph(_clean_pdf_text(label), styles["summary_label"]),
                    Paragraph(_clean_pdf_text(value), styles["summary_value"]),
                    Paragraph("COUNT", styles["summary_label"]),
                    Paragraph(_clean_pdf_text(count_text), styles["summary_value"]),
                ]
            )
        elif count_text:
            rows.append(
                [
                    Paragraph(_clean_pdf_text(label), styles["summary_label"]),
                    Paragraph(_clean_pdf_text(value), styles["summary_value"]),
                    "",
                    "",
                ]
            )
        else:
            rows.append(
                [
                    Paragraph(_clean_pdf_text(label), styles["summary_label"]),
                    Paragraph(_clean_pdf_text(value), styles["summary_value"]),
                ]
            )
    if count_text:
        table = Table(rows, colWidths=[label_w, value_w, count_label_w, count_value_w])
        span_commands = [("SPAN", (1, row_idx), (3, row_idx)) for row_idx in range(1, len(rows))]
    else:
        table = Table(rows, colWidths=[available_width * 0.32, available_width * 0.68])
        span_commands = []
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F3F4F6")),
                ("BACKGROUND", (1, 0), (1, -1), colors.white),
                ("BACKGROUND", (2, 0), (2, 0), colors.HexColor("#F3F4F6")) if count_text else ("BACKGROUND", (1, 0), (1, 0), colors.white),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#374151")),
                ("TEXTCOLOR", (1, 0), (1, -1), colors.HexColor("#111827")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                *span_commands,
            ]
        )
    )
    return table


def build_pdf(document: ReportDocument) -> bytes:
    buf = io.BytesIO()
    page_size = landscape(A4) if len(document.headers) > 4 else A4
    pdf = SimpleDocTemplate(
        buf,
        pagesize=page_size,
        leftMargin=PDF_MARGIN,
        rightMargin=PDF_MARGIN,
        topMargin=PDF_MARGIN,
        bottomMargin=42,
    )
    styles = _pdf_styles()
    available_width = page_size[0] - pdf.leftMargin - pdf.rightMargin

    story = [
        _pdf_header_block(document, styles, available_width),
        Spacer(1, 14),
    ]

    summary_table = _pdf_summary_block(document, styles, available_width)
    if summary_table is not None:
        story.extend([summary_table, Spacer(1, 12)])

    if not document.rows:
        story.append(Paragraph("No records found for the selected filters.", styles["empty"]))
    else:
        story.append(_pdf_data_table(document, styles, available_width))

    pdf.build(story, onFirstPage=_draw_page_frame, onLaterPages=_draw_page_frame)
    return buf.getvalue()


def report_filename(report_key: str, fmt: str) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    ext = "xlsx" if fmt == "xlsx" else "pdf"
    return f"{report_key}_{stamp}.{ext}"


def content_type_for_format(fmt: str) -> str:
    if fmt == "xlsx":
        return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    return "application/pdf"
