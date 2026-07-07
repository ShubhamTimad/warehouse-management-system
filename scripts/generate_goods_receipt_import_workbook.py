#!/usr/bin/env python3
from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from modules.platform.imports.template_generator import create_template  # noqa: E402
from modules.warehouse.service import (  # noqa: E402
    GOODS_RECEIPT_IMPORT_HEADERS,
    GOODS_RECEIPT_IMPORT_INSTRUCTIONS,
)


@dataclass(frozen=True)
class WarehouseSlot:
    plant_code: str
    warehouse_code: str
    from_bin_code: str | None = None


@dataclass(frozen=True)
class MaterialSpec:
    line_no: int
    material_code: str
    material_name: str
    material_description: str
    base_uom: str
    material_group: str
    is_batch_managed: str
    is_serial_managed: str
    batch_code_suffix: str | None
    su_code_suffix: str
    quantity: int
    item_text: str


def normalize_code(value: str) -> str:
    return value.strip().upper()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate a GR import workbook with valid warehouse master codes and 50 upload-ready GR documents.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=ROOT / "docs" / "goods_receipt_import_50_gr.xlsx",
        help="Output .xlsx path",
    )
    parser.add_argument(
        "--document-count",
        type=int,
        default=50,
        help="Number of GR documents to generate",
    )
    parser.add_argument(
        "--posting-date",
        type=str,
        default=date.today().isoformat(),
        help="Starting posting date in YYYY-MM-DD format",
    )
    parser.add_argument(
        "--primary-plant",
        type=str,
        required=True,
        help="Primary plant code",
    )
    parser.add_argument(
        "--primary-warehouse",
        type=str,
        required=True,
        help="Primary warehouse code",
    )
    parser.add_argument(
        "--primary-bin",
        type=str,
        help="Optional primary receiving/staging bin code. Leave blank for fresh GR upload flow.",
    )
    parser.add_argument(
        "--secondary-plant",
        type=str,
        help="Secondary plant code used for alternating documents",
    )
    parser.add_argument(
        "--secondary-warehouse",
        type=str,
        help="Secondary warehouse code used for alternating documents",
    )
    parser.add_argument(
        "--secondary-bin",
        type=str,
        help="Optional secondary receiving/staging bin code.",
    )
    parser.add_argument(
        "--supplier-code",
        type=str,
        required=True,
        help="Valid supplier code from your database",
    )
    parser.add_argument(
        "--movement-code",
        type=str,
        default="WMSD-101",
        help="Inbound movement type code",
    )
    parser.add_argument(
        "--document-prefix",
        type=str,
        default="WMSD-GR-UPLD",
        help="GR document prefix",
    )
    return parser.parse_args()


def build_slots(args: argparse.Namespace) -> list[WarehouseSlot]:
    primary = WarehouseSlot(
        plant_code=normalize_code(args.primary_plant),
        warehouse_code=normalize_code(args.primary_warehouse),
        from_bin_code=normalize_code(args.primary_bin) if args.primary_bin else None,
    )
    has_secondary = any(
        value is not None
        for value in (args.secondary_plant, args.secondary_warehouse, args.secondary_bin)
    )
    if not has_secondary:
        return [primary]

    if not all((args.secondary_plant, args.secondary_warehouse)):
        raise SystemExit(
            "Secondary slot requires --secondary-plant and --secondary-warehouse together."
        )

    secondary = WarehouseSlot(
        plant_code=normalize_code(args.secondary_plant),
        warehouse_code=normalize_code(args.secondary_warehouse),
        from_bin_code=normalize_code(args.secondary_bin) if args.secondary_bin else None,
    )
    return [primary, secondary]


def build_rows(
    *,
    document_count: int,
    posting_date: date,
    slots: list[WarehouseSlot],
    supplier_code: str,
    movement_code: str,
    document_prefix: str,
) -> tuple[list[list[object]], list[MaterialSpec]]:
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    material_specs = [
        MaterialSpec(
            line_no=10,
            material_code=normalize_code(f"AUTO-GR-CHEM-{timestamp}"),
            material_name="Chemical",
            material_description="Chemical in L created automatically during GR import.",
            base_uom="L",
            material_group="CHEM",
            is_batch_managed="Yes",
            is_serial_managed="No",
            batch_code_suffix="CHEM-B10",
            su_code_suffix="CHEM-SU10",
            quantity=25,
            item_text="Chemical import line",
        ),
        MaterialSpec(
            line_no=20,
            material_code=normalize_code(f"AUTO-GR-WIRE-{timestamp}"),
            material_name="Wire",
            material_description="Wire in meter created automatically during GR import.",
            base_uom="M",
            material_group="ELEC",
            is_batch_managed="No",
            is_serial_managed="No",
            batch_code_suffix=None,
            su_code_suffix="WIRE-SU20",
            quantity=120,
            item_text="Wire import line",
        ),
        MaterialSpec(
            line_no=30,
            material_code=normalize_code(f"AUTO-GR-BOLT-{timestamp}"),
            material_name="Bolts",
            material_description="Bolts in EA created automatically during GR import.",
            base_uom="EA",
            material_group="HARD",
            is_batch_managed="No",
            is_serial_managed="No",
            batch_code_suffix=None,
            su_code_suffix="BOLT-SU30",
            quantity=60,
            item_text="Bolts import line",
        ),
    ]
    rows: list[list[object]] = []

    for index in range(document_count):
        slot = slots[index % len(slots)]
        document_no = normalize_code(f"{document_prefix}-{timestamp}-{index + 1:03d}")
        po_reference_no = normalize_code(f"PO-UPLD-{timestamp}-{index + 1:03d}")
        row_posting_date = posting_date + timedelta(days=index % 5)
        remarks = f"Generated GR upload demo document {index + 1:03d}"

        for material_index, spec in enumerate(material_specs):
            quantity = spec.quantity + ((index + material_index) % 4) * (5 if spec.base_uom == "EA" else 10)
            batch_code = f"{document_no}-{spec.batch_code_suffix}" if spec.batch_code_suffix is not None else ""
            su_no = f"{document_no}-{spec.su_code_suffix}"
            rows.append(
                [
                    document_no,
                    row_posting_date.isoformat(),
                    row_posting_date.isoformat(),
                    slot.plant_code,
                    slot.warehouse_code,
                    supplier_code,
                    po_reference_no,
                    spec.line_no,
                    spec.material_code,
                    spec.material_name,
                    spec.material_description,
                    spec.base_uom,
                    spec.material_group,
                    spec.is_batch_managed,
                    spec.is_serial_managed,
                    batch_code,
                    su_no,
                    slot.from_bin_code or "",
                    quantity,
                    spec.base_uom,
                    movement_code,
                    spec.item_text,
                    remarks,
                ]
            )

    return rows, material_specs


def add_instruction_sheet(workbook) -> None:
    guide = workbook.create_sheet("instructions")
    guide.append(["column_name", "required", "description", "example"])
    for row in GOODS_RECEIPT_IMPORT_INSTRUCTIONS:
        guide.append(list(row))
    guide.append([])
    guide.append(
        [
            "sample_note",
            "Info",
            "This sample file uses Chemical in L, Wire in M, and Bolts in EA. from_bin_code is intentionally blank for fresh GR so the flow continues through label print and putaway.",
            "Use the generated material codes or replace them with your own valid material codes.",
        ]
    )


def add_master_data_sheet(
    workbook,
    *,
    slots: list[WarehouseSlot],
    supplier_code: str,
    movement_code: str,
    material_specs: list[MaterialSpec],
) -> None:
    sheet = workbook.create_sheet("master_data")
    sheet.append(["key", "value", "note"])
    for position, slot in enumerate(slots, start=1):
        sheet.append([f"slot_{position}_plant_code", slot.plant_code, "Valid plant code used in generated rows"])
        sheet.append([f"slot_{position}_warehouse_code", slot.warehouse_code, "Valid warehouse code used in generated rows"])
        if slot.from_bin_code:
            sheet.append(
                [
                    f"slot_{position}_from_bin_code",
                    slot.from_bin_code,
                    "Optional receiving/staging bin code. Leave blank for fresh GR upload flow.",
                ]
            )
    sheet.append(["supplier_code", supplier_code, "Valid supplier code used in generated rows"])
    sheet.append(["movement_code", movement_code, "Inbound movement code used in generated rows"])
    for spec in material_specs:
        sheet.append(
            [
                f"material_code_line_{spec.line_no}",
                spec.material_code,
                f"{spec.material_name} in {spec.base_uom}. This material does not need to pre-exist. The importer will auto-create it.",
            ]
        )


def main() -> int:
    args = parse_args()
    if args.document_count < 1:
        raise SystemExit("--document-count must be at least 1.")

    try:
        posting_date = date.fromisoformat(args.posting_date)
    except ValueError as exc:
        raise SystemExit("--posting-date must be in YYYY-MM-DD format.") from exc

    slots = build_slots(args)
    supplier_code = normalize_code(args.supplier_code)
    movement_code = normalize_code(args.movement_code)
    document_prefix = normalize_code(args.document_prefix)

    workbook = create_template(GOODS_RECEIPT_IMPORT_HEADERS)
    worksheet = workbook.active
    worksheet.title = "goods_receipts"

    rows, material_specs = build_rows(
        document_count=args.document_count,
        posting_date=posting_date,
        slots=slots,
        supplier_code=supplier_code,
        movement_code=movement_code,
        document_prefix=document_prefix,
    )
    for row in rows:
        worksheet.append(row)

    add_instruction_sheet(workbook)
    add_master_data_sheet(
        workbook,
        slots=slots,
        supplier_code=supplier_code,
        movement_code=movement_code,
        material_specs=material_specs,
    )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(args.output)
    print(f"Created {args.output}")
    print(f"GR documents: {args.document_count}")
    print(f"Rows: {len(rows)}")
    for spec in material_specs:
        print(f"{spec.material_name}: {spec.material_code} ({spec.base_uom})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
