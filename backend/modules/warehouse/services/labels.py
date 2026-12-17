from __future__ import annotations

import uuid
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from modules.warehouse.label_settings import (
    get_default_label_technology,
    get_warehouse_code_settings,
    get_reprint_policy_for_label_technology,
    normalize_label_technology,
    normalize_reprint_policy,
)
from modules.warehouse.model import (
    Material,
    QualityInspection,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
)
from modules.warehouse.schema import WarehouseLabelPublic
from modules.warehouse.service import InvalidWarehouseOperationError, _utcnow

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService
    from modules.warehouse.model import WarehouseDocumentItem


ACTIVE_LABEL_STATUS = "ACTIVE"
CANCELLED_LABEL_STATUS = "CANCELLED"


def _label_print_quantity(
    item: WarehouseDocumentItem,
    qi: QualityInspection | None = None,
) -> Decimal:
    """Printable qty: QI accepted amount when inspected, else open/received qty."""
    if qi is not None and qi.accepted_qty is not None:
        return Decimal(str(qi.accepted_qty))
    if item.open_quantity is not None:
        return Decimal(str(item.open_quantity))
    return Decimal(str(item.quantity))


def _mutable_payload(label: WarehouseLabel) -> dict:
    if isinstance(label.qr_payload, dict):
        return dict(label.qr_payload)
    return {}


def _load_labels(
    service: WarehouseOpsService,
    label_ids: list[uuid.UUID],
) -> list[WarehouseLabelPublic]:
    stmt = (
        select(WarehouseLabel)
        .options(
            joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.supplier),
            joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.warehouse),
            joinedload(WarehouseLabel.document_item).joinedload(WarehouseDocumentItem.movement_type),
            joinedload(WarehouseLabel.storage_unit),
            joinedload(WarehouseLabel.material),
            joinedload(WarehouseLabel.batch),
        )
        .where(WarehouseLabel.id.in_(label_ids))
        .order_by(WarehouseLabel.created_at.asc())
    )
    return [service._serialize_label(label) for label in service._db.scalars(stmt).unique().all()]


def _resolve_label_technology(
    label: WarehouseLabel | None = None,
    *,
    requested_label_technology: str | None = None,
) -> str:
    if requested_label_technology is not None:
        return normalize_label_technology(requested_label_technology)
    if label is not None:
        payload = _mutable_payload(label)
        if payload.get("label_technology") is not None:
            return normalize_label_technology(str(payload["label_technology"]))
    return get_default_label_technology()


def _ensure_reprintable_label(label: WarehouseLabel, *, action: str) -> None:
    status = str(label.status).strip().upper()
    # ACTIVE = printed, not yet put away; STORED = put away — both must be reprintable.
    if status not in {ACTIVE_LABEL_STATUS, "STORED"}:
        raise InvalidWarehouseOperationError(
            f"Only active or stored labels can be {action}. Current status is {label.status}."
        )


def _ensure_active_label(label: WarehouseLabel, *, action: str) -> None:
    if str(label.status).strip().upper() != ACTIVE_LABEL_STATUS:
        raise InvalidWarehouseOperationError(
            f"Only active labels can be {action}. Current status is {label.status}."
        )


def _format_label_quantity(value) -> str:
    rendered = format(value, "f")
    if "." in rendered:
        rendered = rendered.rstrip("0").rstrip(".")
    return rendered or "0"


def _build_label_payload(
    *,
    label_no: str,
    document_no: str | None,
    line_no: int | None,
    material_code: str | None,
    material_name: str | None,
    quantity,
    uom: str | None,
    batch_code: str | None,
    su_no: str | None,
    serial_no: str | None = None,
    printer_name: str | None,
    label_technology: str,
    supplier_name: str | None = None,
    posting_date=None,
) -> dict:
    from modules.warehouse.services.label_qr import build_label_qr_text

    settings = get_warehouse_code_settings()
    timestamp = _utcnow()
    qr_value = build_label_qr_text(
        material_code=material_code,
        material_name=material_name,
        quantity=quantity,
        uom=uom,
        supplier_name=supplier_name,
        posting_date=posting_date,
        serial_no=serial_no,
        batch_code=batch_code,
        timestamp=timestamp,
    )
    # Unique barcode value:
    # - Serial-managed: SERIAL NO.: <serial>
    # - Batch / Standard: MATERIAL CODE: <material_code>
    if serial_no and str(serial_no).strip():
        barcode_value = f"SERIAL NO.: {str(serial_no).strip()}"
    elif material_code and str(material_code).strip():
        barcode_value = f"MATERIAL CODE: {str(material_code).strip()}"
    else:
        barcode_value = label_no.strip().upper()

    return {
        "label_no": label_no,
        "document_no": document_no,
        "line_no": line_no,
        "material_code": material_code,
        "material_name": material_name,
        "serial_no": serial_no,
        "is_serial_managed": bool(serial_no),
        "printer_name": printer_name,
        "label_technology": label_technology,
        "print_format": settings.print_format,
        "label_width_mm": settings.label_width_mm,
        "label_height_mm": settings.label_height_mm,
        "barcode_value": barcode_value,
        "qr_value": qr_value,
    }


def print_labels(
    service: WarehouseOpsService,
    *,
    document_id: uuid.UUID,
    item_ids: list[uuid.UUID],
    copies: int,
    printer_name: str | None,
    actor_user_id: int,
    label_technology: str | None = None,
) -> list[WarehouseLabelPublic]:
    document = service._get_document(document_id)
    selected_ids = set(item_ids)
    items = [item for item in document.items if not selected_ids or item.id in selected_ids]
    if not items:
        raise InvalidWarehouseOperationError("No matching document items found for label printing.")

    # If the warehouse has Quality Inspection enabled, ensure items have been inspected and accepted
    qi_by_item_id: dict[uuid.UUID, QualityInspection] = {}
    if (
        document.document_type == "GOODS_RECEIPT"
        and document.warehouse
        and getattr(document.warehouse, "is_quality_inspection_enabled", False)
    ):
        for item in items:
            qi = service._db.scalar(
                select(QualityInspection).where(QualityInspection.document_item_id == item.id)
            )
            if qi is not None:
                qi_by_item_id[item.id] = qi
                if qi.status == "PENDING":
                    raise InvalidWarehouseOperationError(
                        f"Line {item.line_no} is pending Quality Inspection. Complete inspection before printing labels."
                    )
                if qi.status == "REJECTED" or (qi.accepted_qty is not None and qi.accepted_qty <= 0):
                    raise InvalidWarehouseOperationError(
                        f"Line {item.line_no} was rejected in Quality Inspection and cannot be printed."
                    )

    resolved_label_technology = _resolve_label_technology(
        requested_label_technology=label_technology,
    )
    settings = get_warehouse_code_settings()
    printed_labels: list[WarehouseLabel] = []
    timestamp = _utcnow()
    today_prefix = f"LBL-{timestamp.strftime('%Y%m%d')}-"
    existing_count = service._db.scalar(
        select(func.count(WarehouseLabel.id)).where(
            WarehouseLabel.label_no.like(f"{today_prefix}%")
        )
    ) or 0
    lbl_seq = existing_count + 1

    def _next_label_no() -> str:
        nonlocal lbl_seq
        val = f"{today_prefix}{lbl_seq:04d}"
        lbl_seq += 1
        return val

    for item in items:
        material = item.material or (service._db.get(Material, item.material_id) if item.material_id else None)
        meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        is_item_serial = bool(
            getattr(item, "is_serial_managed", False)
            or (material and material.is_serial_managed)
            or meta.get("is_serial_managed")
        )
        # After QI reject/partial accept, print only accepted qty (not full GR qty).
        printable_qty = _label_print_quantity(item, qi_by_item_id.get(item.id))
        if printable_qty <= 0:
            raise InvalidWarehouseOperationError(
                f"Line {item.line_no} has no accepted quantity to print."
            )
        if is_item_serial:
            # Generate 1 label per accepted serial unit (quantity = 1 each)
            unit_count = max(1, int(printable_qty))
            base_seq = service._db.scalar(select(func.count(WarehouseLabel.id))) or 0
            for unit_idx in range(1, unit_count + 1):
                label_no = _next_label_no()
                serial_no = f"SN-{(base_seq + unit_idx):06d}"
                payload = _build_label_payload(
                    label_no=label_no,
                    document_no=document.document_no,
                    line_no=item.line_no,
                    material_code=item.material.material_code,
                    material_name=item.material.material_name,
                    quantity=1,
                    uom=item.uom,
                    batch_code=item.batch.batch_code if item.batch else None,
                    su_no=item.storage_unit.su_no if item.storage_unit else None,
                    serial_no=serial_no,
                    printer_name=printer_name,
                    label_technology=resolved_label_technology,
                    supplier_name=document.supplier.supplier_name if document.supplier else None,
                    posting_date=document.posting_date or document.document_date,
                )
                label = WarehouseLabel(
                    label_no=label_no,
                    document_id=document.id,
                    document_item_id=item.id,
                    storage_unit_id=item.storage_unit_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    quantity=1,
                    uom=item.uom,
                    print_count=1,
                    status=ACTIVE_LABEL_STATUS,
                    last_printed_at=timestamp,
                    last_printed_by_user_id=actor_user_id,
                    qr_payload=payload,
                )
                printed_labels.append(label)
                service._db.add(label)
                service._record_label_event(
                    label=label,
                    event_type="PRINT",
                    created_by_user_id=actor_user_id,
                    label_technology=resolved_label_technology,
                    print_format=settings.print_format,
                    printer_name=printer_name,
                    barcode_value=payload.get("barcode_value"),
                    qr_value=payload.get("qr_value"),
                    details_json={
                        "document_no": document.document_no,
                        "line_no": item.line_no,
                        "material_code": item.material.material_code,
                        "serial_no": serial_no,
                        "quantity": "1",
                        "uom": item.uom,
                    },
                )
        else:
            # One label record per pack (pack size from the GR line), so each printed
            # label carries its own pack quantity and QR. Lines without a pack size
            # keep the single-record behaviour where copies is the print count.
            from modules.warehouse.services.label_qr import split_into_packs

            _, unit_per_pack = service._extract_packaging(item)
            if unit_per_pack is not None and unit_per_pack > 0:
                pack_quantities = split_into_packs(printable_qty, unit_per_pack)
            else:
                pack_quantities = [printable_qty]
            record_copies = 1 if len(pack_quantities) > 1 else max(1, int(copies))

            for pack_qty in pack_quantities:
                label_no = _next_label_no()
                payload = _build_label_payload(
                    label_no=label_no,
                    document_no=document.document_no,
                    line_no=item.line_no,
                    material_code=item.material.material_code,
                    material_name=item.material.material_name,
                    quantity=pack_qty,
                    uom=item.uom,
                    batch_code=item.batch.batch_code if item.batch else None,
                    su_no=item.storage_unit.su_no if item.storage_unit else None,
                    printer_name=printer_name,
                    label_technology=resolved_label_technology,
                    supplier_name=document.supplier.supplier_name if document.supplier else None,
                    posting_date=document.posting_date or document.document_date,
                )
                label = WarehouseLabel(
                    label_no=label_no,
                    document_id=document.id,
                    document_item_id=item.id,
                    storage_unit_id=item.storage_unit_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    quantity=pack_qty,
                    uom=item.uom,
                    print_count=record_copies,
                    status=ACTIVE_LABEL_STATUS,
                    last_printed_at=timestamp,
                    last_printed_by_user_id=actor_user_id,
                    qr_payload=payload,
                )
                printed_labels.append(label)
                service._db.add(label)
                service._record_label_event(
                    label=label,
                    event_type="PRINT",
                    created_by_user_id=actor_user_id,
                    label_technology=resolved_label_technology,
                    print_format=settings.print_format,
                    printer_name=printer_name,
                    barcode_value=payload.get("barcode_value"),
                    qr_value=payload.get("qr_value"),
                    details_json={
                        "document_no": document.document_no,
                        "line_no": item.line_no,
                        "material_code": item.material.material_code,
                        "batch_code": item.batch.batch_code if item.batch else None,
                        "su_no": item.storage_unit.su_no if item.storage_unit else None,
                        "quantity": _format_label_quantity(pack_qty),
                        "uom": item.uom,
                        "copies": record_copies,
                    },
                )

        service._ensure_putaway_task(
            document=document,
            item=item,
            assigned_to_user_id=actor_user_id,
        )

    service._db.commit()
    return _load_labels(service, [label.id for label in printed_labels])


def reprint_label(
    service: WarehouseOpsService,
    *,
    label_no: str,
    reason: str,
    copies: int,
    actor_user_id: int,
    reprint_policy: str | None = None,
) -> list[WarehouseLabelPublic]:
    label = service._get_label(label_no.strip().upper())
    _ensure_reprintable_label(label, action="reprinted")

    label_technology = _resolve_label_technology(label)
    configured_policy = get_reprint_policy_for_label_technology(label_technology)
    effective_policy = normalize_reprint_policy(reprint_policy, fallback=configured_policy)
    settings = get_warehouse_code_settings()

    if effective_policy == "KEEP_SAME_CODE":
        label.print_count += copies
        label.last_printed_at = _utcnow()
        label.last_printed_by_user_id = actor_user_id
        label.last_reprint_reason = reason
        payload = _mutable_payload(label)
        payload["label_technology"] = label_technology
        payload["reprint_policy"] = effective_policy
        payload["print_format"] = settings.print_format
        from modules.warehouse.services.code_generation import _build_label_qr_value
        payload["qr_value"] = _build_label_qr_value(label)
        label.qr_payload = payload
        service._record_label_event(
            label=label,
            event_type="REPRINT",
            created_by_user_id=actor_user_id,
            label_technology=label_technology,
            print_format=settings.print_format,
            printer_name=payload.get("printer_name"),
            reprint_policy=effective_policy,
            reason=reason,
            barcode_value=payload.get("barcode_value"),
            qr_value=payload.get("qr_value"),
            details_json={"copies": copies},
        )
        service._db.commit()
        service._db.refresh(label)
        return [service._serialize_label(label)]

    if copies != 1:
        raise InvalidWarehouseOperationError(
            "RFID replacement reprint supports copies=1 because each replacement tag must receive a new label number."
        )

    timestamp = _utcnow()
    old_payload = _mutable_payload(label)
    serial_no = getattr(label, "serial_number", None) or old_payload.get("serial_no")
    replacement_label_no = service._generate_number("LBL")
    new_payload = _build_label_payload(
        label_no=replacement_label_no,
        document_no=label.document.document_no if label.document else old_payload.get("document_no"),
        line_no=label.document_item.line_no if label.document_item else old_payload.get("line_no"),
        material_code=label.material.material_code if label.material else old_payload.get("material_code"),
        material_name=label.material.material_name if label.material else old_payload.get("material_name"),
        quantity=label.quantity,
        uom=label.uom,
        batch_code=label.batch.batch_code if label.batch else None,
        su_no=label.storage_unit.su_no if label.storage_unit else None,
        serial_no=serial_no,
        supplier_name=label.document.supplier.supplier_name if label.document and label.document.supplier else None,
        posting_date=(label.document.posting_date or label.document.document_date) if label.document else None,
        printer_name=old_payload.get("printer_name"),
        label_technology=label_technology,
    )
    new_payload["replaces_label_no"] = label.label_no

    replacement = WarehouseLabel(
        label_no=replacement_label_no,
        document_id=label.document_id,
        document_item_id=label.document_item_id,
        storage_unit_id=label.storage_unit_id,
        material_id=label.material_id,
        batch_id=label.batch_id,
        quantity=label.quantity,
        uom=label.uom,
        print_count=1,
        last_printed_at=timestamp,
        last_printed_by_user_id=actor_user_id,
        last_reprint_reason=reason,
        status=ACTIVE_LABEL_STATUS,
        qr_payload=new_payload,
    )

    old_payload.update(
        {
            "label_technology": label_technology,
            "reprint_policy": effective_policy,
            "print_format": settings.print_format,
            "cancel_reason": reason,
            "cancelled_at": timestamp.isoformat(),
            "cancelled_by_user_id": actor_user_id,
            "replacement_label_no": replacement.label_no,
        }
    )
    label.status = CANCELLED_LABEL_STATUS
    label.last_printed_at = timestamp
    label.last_printed_by_user_id = actor_user_id
    label.last_reprint_reason = reason
    label.qr_payload = old_payload

    service._db.add(replacement)
    service._record_label_event(
        label=replacement,
        event_type="REPRINT",
        created_by_user_id=actor_user_id,
        label_technology=label_technology,
        print_format=settings.print_format,
        printer_name=new_payload.get("printer_name"),
        reprint_policy=effective_policy,
        reason=reason,
        barcode_value=new_payload.get("barcode_value"),
        qr_value=new_payload.get("qr_value"),
        details_json={"replaces_label_no": label.label_no},
    )
    service._db.commit()
    return _load_labels(service, [replacement.id])


def cancel_label(
    service: WarehouseOpsService,
    *,
    label_no: str,
    reason: str,
    actor_user_id: int,
) -> WarehouseLabelPublic:
    label = service._get_label(label_no.strip().upper())
    _ensure_active_label(label, action="cancelled")

    timestamp = _utcnow()
    payload = _mutable_payload(label)
    payload.update(
        {
            "label_technology": _resolve_label_technology(label),
            "print_format": get_warehouse_code_settings().print_format,
            "cancel_reason": reason,
            "cancelled_at": timestamp.isoformat(),
            "cancelled_by_user_id": actor_user_id,
        }
    )
    label.status = CANCELLED_LABEL_STATUS
    label.last_reprint_reason = reason
    label.qr_payload = payload
    service._record_label_event(
        label=label,
        event_type="CANCEL",
        created_by_user_id=actor_user_id,
        label_technology=payload.get("label_technology"),
        print_format=payload.get("print_format"),
        printer_name=payload.get("printer_name"),
        reason=reason,
        barcode_value=payload.get("barcode_value"),
        qr_value=payload.get("qr_value"),
    )
    service._db.commit()
    service._db.refresh(label)
    return service._serialize_label(label)
