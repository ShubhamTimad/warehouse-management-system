from __future__ import annotations

from decimal import Decimal
from io import BytesIO
from typing import TYPE_CHECKING

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy import func, select

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.error_workbook import (
    build_marked_workbook,
    field_from_message,
    workbook_to_base64,
)
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.template_generator import create_template
from modules.platform.imports.validation import normalize_code, required_field
from modules.warehouse.model import Material

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService

MATERIAL_IMPORT_HEADERS = [
    "material_code",
    "material_name",
    "material_description",
    "base_uom",
    "material_group",
    "is_batch_managed",
    "is_serial_managed",
    "reorder_level",
    "shelf_life_days",
    "remarks",
]

MATERIAL_IMPORT_SAMPLE_ROWS = [
    [
        "EP2026",
        "Cable",
        "Copper Cable 4 Sqmm",
        "Mtr",
        "Spare Parts",
        "No",
        "No",
        100,
        "",
        "High quality copper cable",
    ],
    [
        "MAT-RES-01",
        "Polymer Resin",
        "Industrial polymer raw material",
        "KG",
        "Chemicals",
        "Yes",
        "No",
        50,
        365,
        "Batch managed raw material",
    ],
    [
        "MAT-SER-01",
        "Electronic Control Unit",
        "Precision ECU unit",
        "PCS",
        "Electronics",
        "No",
        "Yes",
        20,
        "",
        "Serial tracked control module",
    ],
]

MATERIAL_IMPORT_INSTRUCTIONS = [
    ("material_code", "Yes", "Unique alphanumeric material identifier/SKU (e.g., EP2026, MAT-001)", "EP2026"),
    ("material_name", "Yes", "Display name of the material or product", "Cable"),
    ("material_description", "No", "Detailed technical specification or description", "Copper Cable 4 Sqmm"),
    ("base_uom", "Yes", "Base unit of measure (e.g., Mtr, PC, NOS, KG, LTR, SET)", "Mtr"),
    ("material_group", "No", "Material category or group (e.g., Spare Parts, Chemicals, Packaging)", "Spare Parts"),
    ("is_batch_managed", "No", "Whether lots/batches are tracked: Yes/No, True/False, or 1/0", "No"),
    ("is_serial_managed", "No", "Whether individual serial numbers are tracked: Yes/No, True/False, or 1/0", "No"),
    ("reorder_level", "No", "Minimum inventory threshold to trigger low stock warning", "100"),
    ("shelf_life_days", "No", "Shelf life in days from manufacturing date", "365"),
    ("remarks", "No", "Optional remarks or internal notes", "Standard item"),
]


def build_material_import_template(service: WarehouseOpsService) -> bytes:
    workbook = create_template(MATERIAL_IMPORT_HEADERS)
    worksheet = workbook.active
    worksheet.title = "materials"
    for row in MATERIAL_IMPORT_SAMPLE_ROWS:
        worksheet.append(row)

    guide = workbook.create_sheet("instructions")
    guide.append(["column_name", "required", "description", "example"])
    for row in MATERIAL_IMPORT_INSTRUCTIONS:
        guide.append(list(row))

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def import_materials(
    service: WarehouseOpsService,
    rows: list[dict[str, object]],
    *,
    actor_user_id: int | None = None,
) -> ImportResult:
    filtered_rows = [
        row
        for row in rows
        if any(service._clean_optional_text(value) is not None for value in row.values())
    ]
    if not filtered_rows:
        return build_import_result(total_rows=0, success_count=0, errors=[])

    errors: list[ImportRowError] = []
    success_count = 0

    for row_index, row in enumerate(filtered_rows, start=2):
        try:
            with service._db.begin_nested():
                raw_code = service._coalesce_row_value(row, "material_code", "code", "sku")
                material_code = normalize_code(required_field(raw_code, "material_code"))

                raw_name = service._coalesce_row_value(row, "material_name", "material", "name")
                material_name = service._clean_optional_text(raw_name) or material_code

                material_description = service._clean_optional_text(
                    service._coalesce_row_value(row, "material_description", "description")
                )

                raw_uom = service._coalesce_row_value(row, "base_uom", "uom", "unit")
                base_uom = normalize_code(required_field(raw_uom, "base_uom"))

                material_group = service._normalize_optional_code(
                    service._coalesce_row_value(row, "material_group", "group")
                )

                is_batch_managed = service._parse_import_bool(
                    service._coalesce_row_value(row, "is_batch_managed"),
                    default=False,
                )
                is_serial_managed = service._parse_import_bool(
                    service._coalesce_row_value(row, "is_serial_managed"),
                    default=False,
                )

                reorder_level_raw = service._coalesce_row_value(row, "reorder_level")
                reorder_level: Decimal | None = None
                if reorder_level_raw not in (None, ""):
                    try:
                        reorder_level = Decimal(str(reorder_level_raw).strip())
                        if reorder_level < 0:
                            raise ValueError("reorder_level must be a non-negative number")
                    except Exception as exc:
                        raise ValueError("reorder_level must be a valid number") from exc

                shelf_life_raw = service._coalesce_row_value(row, "shelf_life_days")
                shelf_life_days: int | None = None
                if shelf_life_raw not in (None, ""):
                    try:
                        shelf_life_days = int(float(str(shelf_life_raw).strip()))
                        if shelf_life_days < 0:
                            raise ValueError("shelf_life_days must be a non-negative integer")
                    except Exception as exc:
                        raise ValueError("shelf_life_days must be a valid integer") from exc

                # Check if material already exists (upsert)
                existing = service._db.scalar(
                    select(Material).where(func.upper(Material.material_code) == material_code.upper())
                )
                if existing is not None:
                    existing.material_name = material_name
                    if material_description is not None:
                        existing.material_description = material_description
                    existing.base_uom = base_uom
                    if material_group is not None:
                        existing.material_group = material_group
                    existing.is_batch_managed = is_batch_managed
                    existing.is_serial_managed = is_serial_managed
                    if reorder_level is not None:
                        existing.reorder_level = reorder_level
                    if shelf_life_days is not None:
                        existing.shelf_life_days = shelf_life_days
                    existing.is_active = True
                else:
                    new_mat = Material(
                        material_code=material_code,
                        material_name=material_name,
                        material_description=material_description,
                        base_uom=base_uom,
                        material_group=material_group,
                        is_batch_managed=is_batch_managed,
                        is_serial_managed=is_serial_managed,
                        reorder_level=reorder_level,
                        shelf_life_days=shelf_life_days,
                        is_active=True,
                    )
                    service._db.add(new_mat)

                service._db.flush()
                success_count += 1
        except Exception as exc:
            message = str(exc)
            errors.append(
                ImportRowError(
                    row=row_index,
                    field=field_from_message(message, MATERIAL_IMPORT_HEADERS),
                    message=message,
                )
            )

    if success_count > 0:
        service._db.commit()
        from core import redis_cache
        redis_cache.invalidate_master_caches()
    else:
        service._db.rollback()

    result = build_import_result(
        total_rows=len(filtered_rows),
        success_count=success_count,
        errors=errors,
    )
    if errors:
        content = build_marked_workbook(
            MATERIAL_IMPORT_HEADERS,
            filtered_rows,
            [(error.row, error.field, error.message) for error in errors],
        )
        result.error_workbook_base64 = workbook_to_base64(content)
    return result


def export_materials(service: WarehouseOpsService) -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "materials"

    headers = [
        "material_code",
        "material_name",
        "material_description",
        "base_uom",
        "material_group",
        "is_batch_managed",
        "is_serial_managed",
        "reorder_level",
        "shelf_life_days",
        "is_active",
        "created_at",
    ]
    sheet.append(headers)

    header_fill = PatternFill("solid", fgColor="1F4E79")
    header_font = Font(color="FFFFFF", bold=True)
    for col in range(1, len(headers) + 1):
        cell = sheet.cell(1, col)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    materials = service._db.scalars(
        select(Material).order_by(Material.material_code.asc())
    ).all()

    for m in materials:
        sheet.append([
            m.material_code,
            m.material_name,
            m.material_description or "",
            m.base_uom,
            m.material_group or "",
            "Yes" if m.is_batch_managed else "No",
            "Yes" if m.is_serial_managed else "No",
            float(m.reorder_level) if m.reorder_level is not None else "",
            m.shelf_life_days if m.shelf_life_days is not None else "",
            "Active" if m.is_active else "Inactive",
            m.created_at.strftime("%Y-%m-%d %H:%M") if m.created_at else "",
        ])

    for col in sheet.columns:
        max_len = max(len(str(cell.value or "")) for cell in col)
        col_letter = col[0].column_letter
        sheet.column_dimensions[col_letter].width = max(max_len + 3, 14)

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()

