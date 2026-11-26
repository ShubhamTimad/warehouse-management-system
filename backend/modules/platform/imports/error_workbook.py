"""Excel workbooks that mark invalid import/export cells in red."""

from __future__ import annotations

import base64
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


_HEADER_FILL = PatternFill("solid", fgColor="1F4E79")
_HEADER_FONT = Font(color="FFFFFF", bold=True)
_ERROR_FILL = PatternFill("solid", fgColor="FFC7CE")
_ERROR_FONT = Font(color="9C0006", bold=True)
_THIN = Border(
    left=Side(style="thin", color="D0D5DD"),
    right=Side(style="thin", color="D0D5DD"),
    top=Side(style="thin", color="D0D5DD"),
    bottom=Side(style="thin", color="D0D5DD"),
)


def _style_header(worksheet, column_count: int) -> None:
    for col in range(1, column_count + 1):
        cell = worksheet.cell(1, col)
        cell.fill = _HEADER_FILL
        cell.font = _HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        worksheet.column_dimensions[get_column_letter(col)].width = 22
    worksheet.row_dimensions[1].height = 22
    worksheet.freeze_panes = "A2"
    worksheet.auto_filter.ref = worksheet.dimensions


def field_from_message(message: str, headers: list[str]) -> str:
    text = (message or "").lower()

    # Check semantic keyword mappings first when finding entity references (e.g., "Material 'XYZ' not found" -> material_code)
    semantic_map = {
        "plant": "plant_code",
        "warehouse": "warehouse_code",
        "supplier": "supplier_code",
        "material": "material_code",
        "movement": "movement_code",
        "storage unit": "su_no",
        "su_no": "su_no",
        "from_bin": "from_bin_code",
        "bin": "from_bin_code",
        "batch": "batch_code",
        "posting date": "posting_date",
        "document date": "document_date",
        "quantity": "quantity",
        "uom": "uom",
        "line": "line_no",
        "document": "document_no",
        "already exists": "document_no",
    }
    for kw, target_header in semantic_map.items():
        if kw in text and target_header in headers:
            return target_header

    # Otherwise prefer longer headers first to avoid substring collisions
    for header in sorted(headers, key=len, reverse=True):
        token = header.lower()
        if token in text:
            return header

    return "general"


def build_marked_workbook(
    headers: list[str],
    rows: list[dict[str, object]],
    errors: list[tuple[int, str, str]],
) -> bytes:
    """Write data plus a separate errors sheet. Bad cells are filled red."""
    workbook = Workbook()
    data_sheet = workbook.active
    data_sheet.title = "data"
    data_sheet.append(headers)

    errors_by_row: dict[int, dict[str, str]] = {}
    for row_number, field, message in errors:
        errors_by_row.setdefault(row_number, {})[field] = message

    for index, row in enumerate(rows, start=2):
        values = [row.get(header, "") for header in headers]
        data_sheet.append(["" if value is None else value for value in values])
        row_errors = errors_by_row.get(index, {})
        for field in row_errors:
            if field not in headers:
                continue
            cell = data_sheet.cell(index, headers.index(field) + 1)
            cell.fill = _ERROR_FILL
            cell.font = _ERROR_FONT

    _style_header(data_sheet, len(headers))

    error_sheet = workbook.create_sheet("errors")
    error_headers = ["row", "column", "current_value", "message"]
    error_sheet.append(error_headers)
    for row_number, field, message in errors:
        source = rows[row_number - 2] if 2 <= row_number <= len(rows) + 1 else {}
        current = source.get(field, "") if isinstance(source, dict) else ""
        error_sheet.append([row_number, field, "" if current is None else current, message])
        excel_row = error_sheet.max_row
        column_cell = error_sheet.cell(excel_row, 2)
        column_cell.fill = _ERROR_FILL
        column_cell.font = _ERROR_FONT
        value_cell = error_sheet.cell(excel_row, 3)
        value_cell.fill = _ERROR_FILL
        value_cell.font = _ERROR_FONT

    _style_header(error_sheet, len(error_headers))
    error_sheet.column_dimensions["D"].width = 70

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def workbook_to_base64(content: bytes) -> str:
    return base64.b64encode(content).decode("ascii")
