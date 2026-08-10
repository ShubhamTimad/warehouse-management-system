from __future__ import annotations

import base64
import uuid
from decimal import Decimal
from io import BytesIO
from typing import TYPE_CHECKING

import qrcode
from qrcode.image.svg import SvgPathImage
from reportlab.graphics import renderSVG
from reportlab.graphics.barcode import createBarcodeDrawing
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from modules.errors import NotFoundError
from modules.warehouse.label_settings import get_warehouse_code_settings
from modules.warehouse.model import InventoryQuant, Material, MaterialBatch, StorageUnit, WarehouseDocument, WarehouseLabel
from modules.warehouse.schema import (
    BarcodeGenerateRequest,
    GeneratedCodePublic,
    MatchedEntityPublic,
    QrCodeGenerateRequest,
    WarehouseCodeEntityRequest,
    WarehouseCodeScanRequest,
    WarehouseCodeScanResponse,
)
from modules.warehouse.service import InvalidWarehouseOperationError

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService

SVG_MIME_TYPE = "image/svg+xml"

QR_ERROR_CORRECTION_MAP = {
    "L": qrcode.constants.ERROR_CORRECT_L,
    "M": qrcode.constants.ERROR_CORRECT_M,
    "Q": qrcode.constants.ERROR_CORRECT_Q,
    "H": qrcode.constants.ERROR_CORRECT_H,
}

TARGET_TYPE_ALIASES = {
    "BIN": "BIN",
    "MATERIAL": "MATERIAL",
    "GOODS_RECEIPT": "GOODS_RECEIPT",
    "GR": "GOODS_RECEIPT",
    "GR_DOCUMENT": "GOODS_RECEIPT",
    "LABEL": "LABEL",
    "GR_LABEL": "LABEL",
    "SU": "SU",
    "STORAGE_UNIT": "SU",
    "BATCH": "BATCH",
    "SERIAL": "SERIAL",
    "RAW": "RAW",
}

SCAN_PROCESS_ALIASES = {
    "PUTAWAY": "PUTAWAY",
    "BIN_TRANSFER": "BIN_TRANSFER",
    "ISSUE": "ISSUE",
    "RETURN": "RETURN",
    "PHYSICAL_INVENTORY": "PHYSICAL_INVENTORY",
    "EMPTY_BIN": "EMPTY_BIN",
}


def _build_data_uri(svg: str) -> str:
    encoded = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f"data:{SVG_MIME_TYPE};base64,{encoded}"


def _format_decimal(value: Decimal | None) -> str:
    if value is None:
        return ""
    rendered = format(value, "f")
    if "." in rendered:
        rendered = rendered.rstrip("0").rstrip(".")
    return rendered or "0"


def _render_barcode_svg(
    *,
    value: str,
    bar_width: float,
    bar_height: float,
    include_human_readable: bool,
) -> GeneratedCodePublic:
    drawing = createBarcodeDrawing(
        "Code128",
        value=value,
        barWidth=float(bar_width),
        barHeight=float(bar_height),
        humanReadable=include_human_readable,
    )
    rendered = renderSVG.drawToString(drawing)
    svg = rendered.decode("utf-8") if isinstance(rendered, bytes) else str(rendered)
    return GeneratedCodePublic(
        kind="BARCODE",
        value=value,
        mime_type=SVG_MIME_TYPE,
        svg=svg,
        data_uri=_build_data_uri(svg),
        width=float(getattr(drawing, "width", 0) or 0) or None,
        height=float(getattr(drawing, "height", 0) or 0) or None,
    )


def _render_qr_svg(
    *,
    value: str,
    box_size: int,
    border: int,
    error_correction: str,
) -> GeneratedCodePublic:
    qr = qrcode.QRCode(
        version=None,
        error_correction=QR_ERROR_CORRECTION_MAP[error_correction],
        box_size=box_size,
        border=border,
    )
    qr.add_data(value)
    qr.make(fit=True)
    image = qr.make_image(image_factory=SvgPathImage)
    buffer = BytesIO()
    image.save(buffer)
    svg = buffer.getvalue().decode("utf-8")
    modules_count = qr.modules_count + (border * 2)
    size = float(modules_count * box_size)
    return GeneratedCodePublic(
        kind="QR_CODE",
        value=value,
        mime_type=SVG_MIME_TYPE,
        svg=svg,
        data_uri=_build_data_uri(svg),
        width=size,
        height=size,
    )


def generate_barcode(payload: BarcodeGenerateRequest) -> GeneratedCodePublic:
    return _render_barcode_svg(
        value=payload.value,
        bar_width=float(payload.bar_width),
        bar_height=float(payload.bar_height),
        include_human_readable=payload.include_human_readable,
    )


def generate_qr_code(payload: QrCodeGenerateRequest) -> GeneratedCodePublic:
    return _render_qr_svg(
        value=payload.value,
        box_size=payload.box_size,
        border=payload.border,
        error_correction=payload.error_correction,
    )


def _normalize_target_type(target_type: str) -> str:
    normalized = target_type.strip().upper().replace("-", "_").replace(" ", "_")
    return TARGET_TYPE_ALIASES.get(normalized, normalized)


def _load_document_by_no(service: WarehouseOpsService, document_no: str) -> WarehouseDocument:
    stmt = (
        select(WarehouseDocument)
        .options(joinedload(WarehouseDocument.warehouse))
        .where(WarehouseDocument.document_no == document_no.strip().upper())
    )
    document = service._db.scalar(stmt)
    if document is None:
        raise NotFoundError("WarehouseDocument", document_no.strip().upper())
    return document


def _build_label_qr_value(label: WarehouseLabel) -> str:
    payload = label.qr_payload if isinstance(label.qr_payload, dict) else {}

    mat_code = (
        (label.material.material_code if label.material else None)
        or payload.get("material_code")
        or ""
    ).strip().upper()

    mat_name = (
        (label.material.material_name if label.material else None)
        or payload.get("material_name")
        or payload.get("material_desc")
        or ""
    ).strip()

    serial_no = (
        payload.get("serial_no")
        or payload.get("serial_number")
        or (payload.get("serial_numbers")[0] if isinstance(payload.get("serial_numbers"), list) and payload.get("serial_numbers") else None)
        or (label.storage_unit.su_no if label.storage_unit else None)
        or payload.get("su_no")
        or ""
    )

    batch_code = (
        (label.batch.batch_code if label.batch else None)
        or payload.get("batch_code")
        or ""
    )

    doc_no = (
        (label.document.document_no if label.document else None)
        or payload.get("document_no")
        or payload.get("gr_no")
        or ""
    )

    supplier_name = (
        (label.document.supplier.supplier_name if label.document and label.document.supplier else None)
        or payload.get("supplier_name")
        or payload.get("supplier")
        or ""
    )

    gr_date = (
        (label.document.document_date.strftime("%d/%m/%Y") if label.document and getattr(label.document, "document_date", None) else None)
        or payload.get("gr_date")
        or ""
    )

    label_date = (
        label.created_at.strftime("%d/%m/%Y") if getattr(label, "created_at", None) else (payload.get("date") or payload.get("label_date") or "")
    )

    label_time = (
        label.created_at.strftime("%H:%M") if getattr(label, "created_at", None) else (payload.get("time") or payload.get("label_time") or "")
    )

    qty = str(label.quantity) if label.quantity else (payload.get("quantity") or "")
    uom = label.uom or payload.get("uom") or ""

    lines = [
        f"MATERIAL CODE: {mat_code or '-'}",
        f"MATERIAL DESCRIPTION: {mat_name or '-'}",
        f"QUANTITY: {f'{qty} {uom}'.strip() if qty else '-'}",
        f"SUPPLIER: {supplier_name or '-'}",
        f"GR DATE: {gr_date or '-'}",
        f"GR NO: {doc_no or '-'}",
    ]
    if serial_no:
        lines.append(f"SERIAL NO: {serial_no}")
    elif batch_code:
        lines.append(f"BATCH: {batch_code}")

    if label_date:
        lines.append(f"DATE: {label_date}")
    if label_time:
        lines.append(f"TIME: {label_time}")

    return "\n".join(lines)


def _resolve_entity_code_value(
    service: WarehouseOpsService,
    payload: WarehouseCodeEntityRequest,
    *,
    code_kind: str,
) -> str:
    target_type = _normalize_target_type(payload.target_type)

    if target_type == "RAW":
        if payload.value is None or not payload.value.strip():
            raise ValueError("value is required when target_type is RAW")
        return payload.value.strip()

    if target_type == "BIN":
        bin_code = payload.bin_code or payload.value
        if bin_code is None:
            raise ValueError("bin_code is required when target_type is BIN")
        bin_ = service._get_bin_by_code(bin_code)
        if code_kind == "QR_CODE":
            from modules.platform.rack.model import Rack
            from modules.platform.storage_location.model import StorageLocation
            from modules.platform.warehouse.model import Warehouse
            from modules.platform.org_units.model import OrgUnit

            rack = service._db.get(Rack, bin_.rack_id) if getattr(bin_, "rack_id", None) else None
            sloc_id = getattr(bin_, "storage_location_id", None) or (rack.storage_location_id if rack else None)
            sloc = service._db.get(StorageLocation, sloc_id) if sloc_id else None
            wh = service._db.get(Warehouse, sloc.warehouse_id) if sloc and getattr(sloc, "warehouse_id", None) else None
            plant = service._db.get(OrgUnit, wh.plant_id) if wh and getattr(wh, "plant_id", None) else None

            lines = [
                f"BIN: {bin_.bin_code.strip().upper()}",
                f"Name: {bin_.bin_name}",
            ]
            if rack:
                lines.append(f"Rack: {rack.rack_code} ({rack.rack_name})")
            if sloc:
                lines.append(f"Storage Loc: {sloc.storage_location_code} ({sloc.storage_location_name})")
            if wh:
                lines.append(f"Warehouse: {wh.warehouse_code} ({wh.warehouse_name})")
            if plant:
                lines.append(f"Plant: {plant.code} ({plant.name})")
            return "\n".join(lines)
        return bin_.bin_code.strip().upper()

    if target_type == "STORAGE_LOCATION":
        storage_location_code = payload.storage_location_code or payload.value
        if storage_location_code is None:
            raise ValueError("storage_location_code is required when target_type is STORAGE_LOCATION")
        location = service._get_storage_location_by_code(storage_location_code)
        if code_kind == "QR_CODE":
            from modules.platform.warehouse.model import Warehouse
            from modules.platform.org_units.model import OrgUnit

            wh = service._db.get(Warehouse, location.warehouse_id) if getattr(location, "warehouse_id", None) else None
            plant = service._db.get(OrgUnit, wh.plant_id) if wh and getattr(wh, "plant_id", None) else None

            lines = [
                f"STORAGE LOCATION: {location.storage_location_code.strip().upper()}",
                f"Name: {location.storage_location_name}",
            ]
            if wh:
                lines.append(f"Warehouse: {wh.warehouse_code} ({wh.warehouse_name})")
            if plant:
                lines.append(f"Plant: {plant.code} ({plant.name})")
            return "\n".join(lines)
        return location.storage_location_code.strip().upper()

    if target_type == "RACK":
        rack_code = payload.rack_code or payload.value
        if rack_code is None:
            raise ValueError("rack_code is required when target_type is RACK")
        if code_kind == "QR_CODE":
            from modules.platform.rack.model import Rack
            from modules.platform.storage_location.model import StorageLocation
            from modules.platform.warehouse.model import Warehouse
            from modules.platform.org_units.model import OrgUnit

            stmt = select(Rack).where(Rack.rack_code == rack_code.strip().upper())
            rack = service._db.scalars(stmt).first()
            if rack:
                sloc = service._db.get(StorageLocation, rack.storage_location_id) if getattr(rack, "storage_location_id", None) else None
                wh = service._db.get(Warehouse, sloc.warehouse_id) if sloc and getattr(sloc, "warehouse_id", None) else None
                plant = service._db.get(OrgUnit, wh.plant_id) if wh and getattr(wh, "plant_id", None) else None

                lines = [
                    f"RACK: {rack.rack_code.strip().upper()}",
                    f"Name: {rack.rack_name}",
                ]
                if sloc:
                    lines.append(f"Storage Loc: {sloc.storage_location_code} ({sloc.storage_location_name})")
                if wh:
                    lines.append(f"Warehouse: {wh.warehouse_code} ({wh.warehouse_name})")
                if plant:
                    lines.append(f"Plant: {plant.code} ({plant.name})")
                return "\n".join(lines)
        return rack_code.strip().upper()

    if target_type == "MATERIAL":
        material_code = payload.material_code or payload.value
        if material_code is None:
            raise ValueError("material_code is required when target_type is MATERIAL")
        material = service._get_material_by_code(material_code)
        if code_kind == "QR_CODE":
            lines = [
                f"MATERIAL: {material.material_code.strip().upper()}",
                f"Material Name: {material.material_name}",
            ]
            if getattr(material, "description", None):
                lines.append(f"Description: {material.description}")
            if getattr(material, "base_uom", None):
                lines.append(f"UOM: {material.base_uom}")
            return "\n".join(lines)
        return material.material_code.strip().upper()

    if target_type == "GOODS_RECEIPT":
        document_no = payload.document_no or payload.value
        if document_no is None:
            raise ValueError("document_no is required when target_type is GOODS_RECEIPT")
        document = _load_document_by_no(service, document_no)
        if code_kind == "QR_CODE":
            lines = [
                f"GR DOCUMENT: {document.document_no.strip().upper()}",
                f"Status: {document.status}",
            ]
            if getattr(document, "supplier", None):
                lines.append(f"Supplier: {document.supplier.supplier_name}")
            return "\n".join(lines)
        return document.document_no.strip().upper()

    if target_type == "LABEL":
        label_no = payload.label_no or payload.value
        if label_no is None:
            raise ValueError("label_no is required when target_type is LABEL")
        label = service._get_label(label_no.strip().upper())
        if code_kind == "QR_CODE":
            return _build_label_qr_value(label)
        return label.label_no.strip().upper()

    if target_type == "SU":
        su_no = payload.su_no or payload.value
        if su_no is None:
            raise ValueError("su_no is required when target_type is SU")
        storage_unit = service._get_storage_unit_by_no(su_no)
        if code_kind == "QR_CODE":
            lines = [f"SU: {storage_unit.su_no.strip().upper()}"]
            if getattr(storage_unit, "material", None):
                lines.append(f"Material Code: {storage_unit.material.material_code}")
                lines.append(f"Material Name: {storage_unit.material.material_name}")
            return "\n".join(lines)
        return storage_unit.su_no.strip().upper()

    if target_type == "BATCH":
        if payload.material_code is None:
            raise ValueError("material_code is required when target_type is BATCH")
        batch_code = payload.batch_code or payload.value
        if batch_code is None:
            raise ValueError("batch_code is required when target_type is BATCH")
        material = service._get_material_by_code(payload.material_code)
        batch = service._get_material_batch_by_code(material_id=material.id, batch_code=batch_code)
        if code_kind == "QR_CODE":
            lines = [
                f"BATCH: {batch.batch_code.strip().upper()}",
                f"Material Code: {material.material_code.strip().upper()}",
                f"Material Name: {material.material_name}",
            ]
            if getattr(batch, "manufacture_date", None):
                lines.append(f"Mfg Date: {batch.manufacture_date}")
            if getattr(batch, "expiry_date", None):
                lines.append(f"Expiry Date: {batch.expiry_date}")
            return "\n".join(lines)
        return batch.batch_code.strip().upper()

    if target_type == "SERIAL":
        if payload.material_code is None:
            raise ValueError("material_code is required when target_type is SERIAL")
        serial_no = payload.serial_no or payload.value
        if serial_no is None:
            raise ValueError("serial_no is required when target_type is SERIAL")
        material = service._get_material_by_code(payload.material_code)
        if code_kind == "QR_CODE":
            lines = [
                f"SERIAL NO: {serial_no.strip().upper()}",
                f"Material Code: {material.material_code.strip().upper()}",
                f"Material Name: {material.material_name}",
            ]
            if payload.batch_code:
                lines.append(f"Batch No: {payload.batch_code.strip().upper()}")
            return "\n".join(lines)
        return serial_no.strip().upper()

    raise ValueError(f"Unsupported target_type {payload.target_type!r}")


def generate_entity_barcode(
    service: WarehouseOpsService,
    payload: WarehouseCodeEntityRequest,
) -> GeneratedCodePublic:
    settings = get_warehouse_code_settings(db=service._db)
    value = _resolve_entity_code_value(service, payload, code_kind="BARCODE")
    return _render_barcode_svg(
        value=value,
        bar_width=settings.barcode_bar_width,
        bar_height=settings.barcode_bar_height,
        include_human_readable=settings.barcode_include_human_readable,
    )


def generate_entity_qr_code(
    service: WarehouseOpsService,
    payload: WarehouseCodeEntityRequest,
) -> GeneratedCodePublic:
    settings = get_warehouse_code_settings(db=service._db)
    value = _resolve_entity_code_value(service, payload, code_kind="QR_CODE")
    return _render_qr_svg(
        value=value,
        box_size=settings.qr_box_size,
        border=settings.qr_border,
        error_correction=settings.qr_error_correction,
    )


def _parse_scan_value(scan_value: str) -> tuple[str | None, str | None]:
    raw = scan_value.strip()
    if not raw:
        return None, None

    import re

    # 1. Regex search for key fields inside raw string (whether multi-line or space-separated)
    ser_match = re.search(r'SERIAL\s*NO?\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE) or re.search(r'SERIAL\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if ser_match:
        return "SERIAL", ser_match.group(1).strip().upper()

    bin_match = re.search(r'BIN\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if bin_match:
        return "BIN", bin_match.group(1).strip().upper()

    mat_match = re.search(r'MATERIAL\s*CODE\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE) or re.search(r'MATERIAL\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if mat_match:
        return "MATERIAL", mat_match.group(1).strip().upper()

    sloc_match = re.search(r'STORAGE\s*LOCATION\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE) or re.search(r'SLOC\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if sloc_match:
        return "STORAGE_LOCATION", sloc_match.group(1).strip().upper()

    rack_match = re.search(r'RACK\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if rack_match:
        return "RACK", rack_match.group(1).strip().upper()

    lbl_match = re.search(r'LABEL\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if lbl_match:
        return "LABEL", lbl_match.group(1).strip().upper()

    batch_match = re.search(r'BATCH\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if batch_match:
        return "BATCH", batch_match.group(1).strip().upper()

    gr_match = re.search(r'GR\s*NO?\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE) or re.search(r'GR\s*DOCUMENT\s*:\s*([^\s\n\r|]+)', raw, re.IGNORECASE)
    if gr_match:
        return "DOCUMENT", gr_match.group(1).strip().upper()

    if "|SER|" in raw:
        return "SERIAL_QR", raw

    parts = [part.strip() for part in raw.split("|")]
    head = parts[0].upper() if parts else ""

    if len(parts) >= 2 and head == "BIN":
        return "BIN", parts[1].upper()
    if len(parts) >= 2 and head == "SLOC":
        return "STORAGE_LOCATION", parts[1].upper()
    if len(parts) >= 3 and head == "STYPE":
        return "STORAGE_TYPE", f"{parts[1].upper()}|{parts[2].upper()}"
    if len(parts) >= 2 and head == "MAT":
        return "MATERIAL", parts[1].upper()
    if len(parts) >= 2 and head == "GR":
        return "DOCUMENT", parts[1].upper()
    if len(parts) >= 2 and head == "SU":
        return "SU", parts[1].upper()
    if len(parts) >= 2 and head == "LBL":
        return "LABEL", parts[1].upper()
    if len(parts) >= 3 and head == "BAT":
        return "BATCH", f"{parts[1].upper()}|{parts[2].upper()}"
    if len(parts) >= 3 and head == "SER":
        return "SERIAL", f"{parts[1].upper()}|{parts[2]}"
    if len(parts) >= 2:
        return "MATERIAL_QR", raw
    return None, raw.upper()


def _validate_generic_match(
    service: WarehouseOpsService,
    *,
    scan_type: str,
    scan_value: str,
) -> tuple[bool, MatchedEntityPublic | None, str]:
    if scan_type == "AUTO":
        for fallback_type in (
            "BIN",
            "STORAGE_LOCATION",
            "STORAGE_TYPE",
            "SU",
            "MATERIAL",
            "DOCUMENT",
            "LABEL",
            "BATCH",
        ):
            valid, matched, message = _validate_generic_match(
                service,
                scan_type=fallback_type,
                scan_value=scan_value.upper(),
            )
            if valid:
                return valid, matched, message
        return False, None, "No matching entity found."

    if scan_type == "BIN":
        try:
            bin_ = service._get_bin_by_code(scan_value)
        except NotFoundError:
            return False, None, "Bin not found."
        return True, MatchedEntityPublic(type="bin", id=str(bin_.id), code=bin_.bin_code, description=bin_.bin_name), "Bin validated."

    if scan_type == "STORAGE_LOCATION":
        try:
            location = service._get_storage_location_by_code(scan_value)
        except NotFoundError:
            return False, None, "Storage location not found."
        return (
            True,
            MatchedEntityPublic(
                type="storage_location",
                id=str(location.id),
                code=location.storage_location_code,
                description=location.storage_location_name,
            ),
            "Storage location validated.",
        )

    if scan_type == "SU":
        su = service._db.scalar(select(StorageUnit).where(StorageUnit.su_no == scan_value))
        if su is None:
            return False, None, "Storage unit not found."
        return True, MatchedEntityPublic(type="storage_unit", id=str(su.id), code=su.su_no, description=su.status), "Storage unit validated."

    if scan_type == "MATERIAL":
        material = service._db.scalar(select(Material).where(Material.material_code == scan_value))
        if material is None:
            return False, None, "Material not found."
        return True, MatchedEntityPublic(type="material", id=str(material.id), code=material.material_code, description=material.material_name), "Material validated."

    if scan_type == "DOCUMENT":
        document = service._db.scalar(select(WarehouseDocument).where(WarehouseDocument.document_no == scan_value))
        if document is None:
            return False, None, "Warehouse document not found."
        return True, MatchedEntityPublic(type="warehouse_document", id=str(document.id), code=document.document_no, description=document.document_type), "Warehouse document validated."

    if scan_type == "LABEL":
        label = service._db.scalar(select(WarehouseLabel).where(WarehouseLabel.label_no == scan_value))
        if label is None:
            return False, None, "Warehouse label not found."
        return True, MatchedEntityPublic(type="warehouse_label", id=str(label.id), code=label.label_no, description=label.status), "Warehouse label validated."

    if scan_type == "BATCH":
        if "|" in scan_value:
            material_code, batch_code = scan_value.split("|", 1)
            material = service._db.scalar(select(Material).where(Material.material_code == material_code))
            if material is None:
                return False, None, "Material for the scanned batch was not found."
            batch = service._db.scalar(
                select(MaterialBatch).where(
                    MaterialBatch.material_id == material.id,
                    MaterialBatch.batch_code == batch_code,
                )
            )
        else:
            batch = service._db.scalar(select(MaterialBatch).where(MaterialBatch.batch_code == scan_value))
            material = None
            if batch is not None:
                material = service._db.scalar(select(Material).where(Material.id == batch.material_id))
        if batch is None:
            return False, None, "Batch not found."
        return (
            True,
            MatchedEntityPublic(
                type="material_batch",
                id=str(batch.id),
                code=batch.batch_code,
                description=material.material_name if material is not None else None,
            ),
            "Batch validated.",
        )

    if scan_type == "SERIAL":
        if "|" not in scan_value:
            return False, None, "Serial scan requires material context."
        material_code, serial_no = scan_value.split("|", 1)
        material = service._db.scalar(select(Material).where(Material.material_code == material_code))
        if material is None:
            return False, None, "Material for the scanned serial was not found."
        return (
            True,
            MatchedEntityPublic(
                type="serial",
                id=f"{material.id}:{serial_no}",
                code=serial_no,
                description=material.material_name,
            ),
            "Serial validated.",
        )

    if scan_type == "MATERIAL_QR":
        parsed_type, parsed_code = _parse_scan_value(scan_value)
        if parsed_type != "MATERIAL_QR":
            return False, None, "Unsupported QR payload."
        parts = [part.strip() for part in scan_value.split("|")]
        if len(parts) < 2:
            return False, None, "Unsupported QR payload."
        material_code = parts[1].upper()
        material = service._db.scalar(select(Material).where(Material.material_code == material_code))
        if material is None:
            return False, None, "Material for the scanned QR was not found."
        return True, MatchedEntityPublic(type="material", id=str(material.id), code=material.material_code, description=material.material_name), "Material QR validated."

    return False, None, "Unsupported scan type."


def _validate_process_constraints(
    service: WarehouseOpsService,
    *,
    payload: WarehouseCodeScanRequest,
    matched: MatchedEntityPublic | None,
) -> tuple[bool, str]:
    process_type = SCAN_PROCESS_ALIASES.get(payload.process_type, payload.process_type)

    if matched is None:
        return False, "No matching entity found."

    if process_type == "EMPTY_BIN" and matched.type == "bin":
        positive_quant = service._db.scalar(
            select(InventoryQuant.id).where(
                InventoryQuant.bin_id == uuid.UUID(matched.id),
                InventoryQuant.available_qty > 0,
            ).limit(1)
        )
        if positive_quant is not None:
            return False, "The scanned bin is not empty."
        return True, "Empty bin validated."

    if process_type == "PHYSICAL_INVENTORY" and payload.document_id is not None:
        document = service._get_pi_document(payload.document_id)
        if matched.type == "bin" and any(item.bin_id == uuid.UUID(matched.id) for item in document.items):
            return True, "Physical inventory bin validated."
        if matched.type == "material" and any(item.material_id == uuid.UUID(matched.id) for item in document.items):
            return True, "Physical inventory material validated."
        if matched.type == "storage_unit" and any(item.storage_unit_id == uuid.UUID(matched.id) for item in document.items):
            return True, "Physical inventory storage unit validated."
        return False, "The scanned code does not belong to the selected physical inventory document."

    if payload.material_code and matched.type in {"material", "material_batch"}:
        if matched.type == "material" and matched.code != payload.material_code:
            return False, "The scanned material does not match the selected material."
        if matched.type == "material_batch":
            material = service._get_material_by_code(payload.material_code)
            batch = service._get_material_batch_by_code(material_id=material.id, batch_code=payload.batch_code or matched.code or "")
            if str(batch.id) != matched.id:
                return False, "The scanned batch does not match the selected material."

    if payload.bin_code and matched.type == "bin" and matched.code != payload.bin_code:
        return False, "The scanned bin does not match the selected bin."

    if payload.su_no and matched.type == "storage_unit" and matched.code != payload.su_no:
        return False, "The scanned storage unit does not match the selected storage unit."

    if payload.warehouse_code and matched.type == "bin":
        bin_ = service._get_bin_by_code(matched.code or "")
        warehouse_code = bin_.storage_location.warehouse.warehouse_code
        if warehouse_code != payload.warehouse_code:
            return False, "The scanned bin does not belong to the selected warehouse."

    return True, f"{matched.type.replace('_', ' ').title()} validated."


def validate_scanned_code(
    service: WarehouseOpsService,
    *,
    payload: WarehouseCodeScanRequest,
    actor_user_id: int | None,
) -> WarehouseCodeScanResponse:
    process_type = SCAN_PROCESS_ALIASES.get(payload.process_type, payload.process_type)
    parsed_type, parsed_code = _parse_scan_value(payload.scan_value)
    effective_scan_type = payload.scan_type if payload.scan_type != "AUTO" else (parsed_type or "AUTO")

    if process_type == "PUTAWAY" and payload.task_id is not None:
        delegated_scan_type = effective_scan_type
        if delegated_scan_type == "AUTO":
            normalized_value = payload.scan_value.strip().upper()
            try:
                service._get_bin_by_code(normalized_value)
            except NotFoundError:
                try:
                    service._get_storage_unit_by_no(normalized_value)
                except NotFoundError:
                    try:
                        service._get_material_by_code(normalized_value)
                    except NotFoundError:
                        delegated_scan_type = "MATERIAL_QR"
                    else:
                        delegated_scan_type = "MATERIAL"
                else:
                    delegated_scan_type = "SU"
            else:
                delegated_scan_type = "BIN"
        valid, matched, message, task = service.scan_task(
            task_id=payload.task_id,
            scan_type=delegated_scan_type,
            scan_value=payload.scan_value,
            actor_user_id=actor_user_id or 0,
        )
        return WarehouseCodeScanResponse(
            valid=valid,
            process_type=process_type,
            scan_type=delegated_scan_type,
            parsed_type=parsed_type,
            parsed_code=parsed_code,
            matched_entity=matched,
            message=message,
            task=task,
        )

    match_type = effective_scan_type if effective_scan_type != "AUTO" else (parsed_type or "AUTO")
    match_value = parsed_code if parsed_code is not None else payload.scan_value.strip().upper()
    valid, matched, message = _validate_generic_match(
        service,
        scan_type=match_type,
        scan_value=match_value,
    )
    if valid:
        valid, message = _validate_process_constraints(service, payload=payload, matched=matched)

    service._record_code_scan_history(
        process_type=process_type,
        scan_type=match_type,
        scan_value=payload.scan_value.strip(),
        is_valid=valid,
        scanned_by_user_id=actor_user_id,
        message=message,
        parsed_type=parsed_type,
        parsed_code=parsed_code,
        matched_entity=matched,
        task_id=payload.task_id,
        document_id=payload.document_id,
        context_json={
            "warehouse_code": payload.warehouse_code,
            "bin_code": payload.bin_code,
            "material_code": payload.material_code,
            "su_no": payload.su_no,
            "batch_code": payload.batch_code,
        },
    )
    service._db.commit()
    return WarehouseCodeScanResponse(
        valid=valid,
        process_type=process_type,
        scan_type=match_type,
        parsed_type=parsed_type,
        parsed_code=parsed_code,
        matched_entity=matched,
        message=message,
        task=None,
    )
