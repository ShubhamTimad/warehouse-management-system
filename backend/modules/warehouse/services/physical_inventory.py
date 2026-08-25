from __future__ import annotations

import json
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    StorageUnit,
)
from modules.warehouse.schema import (
    PhysicalInventoryApproveRequest,
    PhysicalInventoryCancelRequest,
    PhysicalInventoryDiscrepancyRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
    PhysicalInventoryRecountCompleteBinRequest,
    PhysicalInventoryRecountSaveRequest,
    PhysicalInventoryRecountScanBinResponse,
    PhysicalInventoryRejectRequest,
    PhysicalInventorySaveCountsRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, _utcnow

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def _parse_count_history(raw_history: str | None) -> list[dict]:
    if not raw_history:
        return []
    try:
        data = json.loads(raw_history)
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _dump_count_history(history: list[dict]) -> str:
    return json.dumps(history, default=str)


def create_physical_inventory_document(
    service: WarehouseOpsService,
    payload: PhysicalInventoryDocumentCreateRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    warehouse = service._db.get(Warehouse, payload.warehouse_id)
    if warehouse is None:
        raise NotFoundError("Warehouse", str(payload.warehouse_id))
    if warehouse.plant_id != payload.plant_id:
        raise InvalidWarehouseOperationError(
            "The selected warehouse does not belong to the provided plant."
        )

    pi_no = payload.pi_no or service._generate_number("PI")
    existing = service._db.scalar(
        select(PhysicalInventoryDocument).where(PhysicalInventoryDocument.pi_no == pi_no)
    )
    if existing is not None:
        raise ConflictError("A physical inventory document with this number already exists.")

    document = PhysicalInventoryDocument(
        pi_no=pi_no,
        plant_id=payload.plant_id,
        warehouse_id=payload.warehouse_id,
        status="DRAFT",
        freeze_book_qty=payload.freeze_book_qty,
        count_due_date=payload.count_due_date,
        created_by_user_id=actor_user_id,
        remarks=payload.remarks,
    )
    service._db.add(document)
    service._db.flush()

    # Query active inventory quants in the warehouse / selected bins
    stmt = (
        select(InventoryQuant)
        .options(
            joinedload(InventoryQuant.bin),
            joinedload(InventoryQuant.material),
            joinedload(InventoryQuant.batch),
            joinedload(InventoryQuant.storage_unit),
        )
        .where(
            InventoryQuant.plant_id == payload.plant_id,
            InventoryQuant.warehouse_id == payload.warehouse_id,
            InventoryQuant.bin_id.is_not(None),
        )
    )
    if payload.bin_ids:
        stmt = stmt.where(InventoryQuant.bin_id.in_(payload.bin_ids))
    if payload.storage_location_id:
        stmt = stmt.where(InventoryQuant.storage_location_id == payload.storage_location_id)

    stmt = stmt.order_by(InventoryQuant.bin_id.asc(), InventoryQuant.material_id.asc())
    quants = service._db.scalars(stmt).all()

    # Aggregate by (bin_id, material_id, batch_id, storage_unit_id) to snapshot system quantity
    aggregated_quants: dict[tuple, dict] = {}
    for quant in quants:
        book_qty = (
            Decimal(quant.available_qty)
            + Decimal(quant.allocated_qty)
            + Decimal(quant.blocked_qty)
        )
        if book_qty <= 0:
            continue
        key = (quant.bin_id, quant.material_id, quant.batch_id, quant.storage_unit_id)
        if key not in aggregated_quants:
            barcode = (getattr(quant.material, "barcode", None) or quant.material.material_code) if quant.material else None
            aggregated_quants[key] = {
                "bin_id": quant.bin_id,
                "material_id": quant.material_id,
                "batch_id": quant.batch_id,
                "storage_unit_id": quant.storage_unit_id,
                "book_qty": book_qty,
                "uom": quant.uom,
                "barcode": barcode,
            }
        else:
            aggregated_quants[key]["book_qty"] += book_qty

    for entry in aggregated_quants.values():
        item = PhysicalInventoryItem(
            document_id=document.id,
            bin_id=entry["bin_id"],
            material_id=entry["material_id"],
            batch_id=entry["batch_id"],
            storage_unit_id=entry["storage_unit_id"],
            book_qty=entry["book_qty"],
            system_quantity=entry["book_qty"],
            first_physical_quantity=None,
            recount_quantity=None,
            final_physical_quantity=None,
            difference=None,
            counted_qty=None,
            variance_qty=None,
            uom=entry["uom"],
            barcode=entry["barcode"],
            recount_required=False,
            recount_status="NONE",
            is_discrepancy=False,
            count_status="OPEN",
            count_history=_dump_count_history([]),
        )
        service._db.add(item)

    service._db.commit()
    return service._serialize_pi_document(service._get_pi_document(document.id))


def generate_physical_inventory_items(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
) -> list[PhysicalInventoryItemPublic]:
    document = service._get_pi_document(document_id)
    if document.items:
        raise ConflictError("Physical inventory items have already been generated for this document.")

    stmt = (
        select(InventoryQuant)
        .options(
            joinedload(InventoryQuant.bin),
            joinedload(InventoryQuant.material),
            joinedload(InventoryQuant.batch),
            joinedload(InventoryQuant.storage_unit),
        )
        .where(
            InventoryQuant.plant_id == document.plant_id,
            InventoryQuant.warehouse_id == document.warehouse_id,
            InventoryQuant.bin_id.is_not(None),
        )
        .order_by(InventoryQuant.bin_id.asc(), InventoryQuant.material_id.asc())
    )
    quants = service._db.scalars(stmt).all()
    for quant in quants:
        book_qty = (
            Decimal(quant.available_qty)
            + Decimal(quant.allocated_qty)
            + Decimal(quant.blocked_qty)
        )
        if book_qty <= 0:
            continue
        barcode = (getattr(quant.material, "barcode", None) or quant.material.material_code) if quant.material else None
        item = PhysicalInventoryItem(
            document_id=document.id,
            bin_id=quant.bin_id,
            material_id=quant.material_id,
            batch_id=quant.batch_id,
            storage_unit_id=quant.storage_unit_id,
            book_qty=book_qty,
            system_quantity=book_qty,
            first_physical_quantity=None,
            recount_quantity=None,
            final_physical_quantity=None,
            difference=None,
            counted_qty=None,
            variance_qty=None,
            uom=quant.uom,
            barcode=barcode,
            recount_required=False,
            recount_status="NONE",
            is_discrepancy=False,
            count_status="OPEN",
            count_history=_dump_count_history([]),
        )
        service._db.add(item)

    service._db.commit()
    service._db.expire_all()
    return service.list_physical_inventory_document_items(document.id)


def start_counting(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status not in ("DRAFT", "OPEN"):
        raise InvalidWarehouseOperationError(
            f"Cannot start counting for document in status '{document.status}'."
        )

    # If items are empty, generate them now from current live snapshot
    if not document.items:
        generate_physical_inventory_items(service, document_id)
        service._db.refresh(document)

    document.status = "COUNTING"
    service._db.commit()
    return service._serialize_pi_document(document)


def save_physical_counts(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventorySaveCountsRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status in ("APPROVED", "POSTED", "COMPLETED", "CANCELLED"):
        raise InvalidWarehouseOperationError(
            f"Cannot modify physical counts for document in status '{document.status}'."
        )

    item_map = {item.id: item for item in document.items}
    for entry in payload.items:
        item = item_map.get(entry.item_id)
        if item is None:
            raise NotFoundError("PhysicalInventoryItem", str(entry.item_id))

        system_qty = Decimal(item.system_quantity if item.system_quantity is not None else item.book_qty)
        first_qty = Decimal(entry.first_physical_quantity)
        diff = first_qty - system_qty

        item.first_physical_quantity = first_qty
        item.counted_qty = first_qty
        item.final_physical_quantity = first_qty
        item.difference = diff
        item.variance_qty = diff
        item.counted_by_user_id = actor_user_id
        item.counted_at = _utcnow()
        if entry.remarks:
            item.remarks = entry.remarks

        if diff != 0:
            item.recount_required = True
            item.recount_status = "PENDING"
            item.count_status = "RECOUNT_REQUIRED"
        else:
            item.recount_required = False
            item.recount_status = "NONE"
            item.count_status = "COUNTED"

        history = _parse_count_history(item.count_history)
        history.append({
            "type": "FIRST_COUNT",
            "quantity": float(first_qty),
            "system_quantity": float(system_qty),
            "difference": float(diff),
            "counted_serials": entry.counted_serials or [],
            "user_id": actor_user_id,
            "timestamp": _utcnow().isoformat(),
            "remarks": entry.remarks,
        })
        item.count_history = _dump_count_history(history)

    # Check overall document completion
    all_counted = all(
        item.first_physical_quantity is not None or item.counted_qty is not None
        for item in document.items
    )
    any_recount_needed = any(item.recount_required for item in document.items)

    if all_counted:
        if any_recount_needed:
            document.status = "RECOUNT_REQUIRED"
        else:
            document.status = "PENDING_APPROVAL"
    else:
        document.status = "COUNTING"

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def count_physical_inventory_item(
    service: WarehouseOpsService,
    *,
    item_id: uuid.UUID,
    counted_qty: Decimal,
    remarks: str | None,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    item = service._get_pi_item(item_id)
    document = item.document
    if document.status in ("APPROVED", "POSTED", "COMPLETED", "CANCELLED"):
        raise InvalidWarehouseOperationError(
            f"Cannot modify physical counts for document in status '{document.status}'."
        )

    system_qty = Decimal(item.system_quantity if item.system_quantity is not None else item.book_qty)
    first_qty = Decimal(counted_qty)
    diff = first_qty - system_qty

    item.first_physical_quantity = first_qty
    item.counted_qty = first_qty
    item.final_physical_quantity = first_qty
    item.difference = diff
    item.variance_qty = diff
    item.counted_by_user_id = actor_user_id
    item.counted_at = _utcnow()
    item.remarks = remarks

    if diff != 0:
        item.recount_required = True
        item.recount_status = "PENDING"
        item.count_status = "RECOUNT_REQUIRED"
    else:
        item.recount_required = False
        item.recount_status = "NONE"
        item.count_status = "COUNTED"

    history = _parse_count_history(item.count_history)
    history.append({
        "type": "FIRST_COUNT",
        "quantity": float(first_qty),
        "system_quantity": float(system_qty),
        "difference": float(diff),
        "user_id": actor_user_id,
        "timestamp": _utcnow().isoformat(),
        "remarks": remarks,
    })
    item.count_history = _dump_count_history(history)

    all_counted = all(
        i.first_physical_quantity is not None or i.counted_qty is not None
        for i in document.items
    )
    any_recount_needed = any(i.recount_required for i in document.items)

    if all_counted:
        if any_recount_needed:
            document.status = "RECOUNT_REQUIRED"
        else:
            document.status = "PENDING_APPROVAL"
    else:
        document.status = "COUNTING"

    service._db.commit()
    service._db.refresh(item)
    return service._serialize_pi_item(item)


def recount_scan_bin(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    bin_code: str,
) -> PhysicalInventoryRecountScanBinResponse:
    document = service._get_pi_document(document_id)
    clean_code = bin_code.strip().upper()

    bin_row = service._db.scalar(
        select(Bin)
        .join(StorageLocation, Bin.storage_location_id == StorageLocation.id)
        .where(
            StorageLocation.warehouse_id == document.warehouse_id,
            func.upper(Bin.bin_code) == clean_code,
        )
    )
    if bin_row is None:
        raise NotFoundError("Bin", clean_code)

    items = [item for item in document.items if item.bin_id == bin_row.id]
    if not items:
        raise InvalidWarehouseOperationError(
            f"Bin '{bin_row.bin_code}' is not part of physical inventory document {document.pi_no}."
        )

    if document.status == "COUNTING":
        total_items = len(items)
        completed_items = sum(1 for item in items if item.first_physical_quantity is not None or item.counted_qty is not None)
        serialized_materials = [service._serialize_pi_item(item) for item in items]
    else:
        recount_items = [item for item in items if item.recount_required]
        total_items = len(recount_items)
        completed_items = sum(1 for item in recount_items if item.recount_status == "COMPLETED")
        serialized_materials = [
            service._serialize_pi_item(item)
            for item in (recount_items if recount_items else items)
        ]

    return PhysicalInventoryRecountScanBinResponse(
        bin_id=bin_row.id,
        bin_code=bin_row.bin_code,
        total_recount_items=total_items,
        completed_recount_items=completed_items,
        materials=serialized_materials,
    )


def recount_scan_material(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    bin_id: uuid.UUID,
    material_code_or_barcode: str,
) -> PhysicalInventoryItemPublic:
    document = service._get_pi_document(document_id)
    clean_code = material_code_or_barcode.strip().upper()

    # Search among items in this bin for this document
    matched_item = None
    for item in document.items:
        if item.bin_id != bin_id:
            continue
        mat_code = (item.material.material_code or "").strip().upper()
        raw_mat_barcode = getattr(item.material, "barcode", None) or ""
        mat_barcode = (item.barcode or raw_mat_barcode).strip().upper()
        batch_code = (item.batch.batch_code or "").strip().upper() if item.batch else ""
        if clean_code in (mat_code, mat_barcode, batch_code):
            matched_item = item
            break

    if matched_item is None:
        # Check if scanned code is a serial number located in this bin
        matched_serial = service._db.scalar(
            select(MaterialSerial).where(
                func.upper(MaterialSerial.serial_number) == clean_code,
                MaterialSerial.bin_id == bin_id,
            )
        )
        if matched_serial:
            for item in document.items:
                if item.bin_id == bin_id and item.material_id == matched_serial.material_id:
                    matched_item = item
                    break

    if matched_item is None:
        raise InvalidWarehouseOperationError(
            f"Material or Serial '{material_code_or_barcode}' does not belong to the scanned bin in this physical inventory."
        )

    return service._serialize_pi_item(matched_item)


def save_recount(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountSaveRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    item = service._get_pi_item(payload.item_id)
    if item.document_id != document_id:
        raise InvalidWarehouseOperationError("Item does not belong to the specified inventory document.")

    document = item.document
    if document.status in ("APPROVED", "POSTED", "COMPLETED", "CANCELLED"):
        raise InvalidWarehouseOperationError(
            f"Cannot submit recount for document in status '{document.status}'."
        )

    system_qty = Decimal(item.system_quantity if item.system_quantity is not None else item.book_qty)
    recount_qty = Decimal(payload.recount_quantity)
    diff = recount_qty - system_qty

    if document.status == "COUNTING":
        item.first_physical_quantity = recount_qty
        item.counted_qty = recount_qty
        item.final_physical_quantity = recount_qty
        item.difference = diff
        item.variance_qty = diff
        item.counted_by_user_id = actor_user_id
        item.counted_at = _utcnow()
        if diff != 0:
            item.recount_required = True
            item.recount_status = "PENDING"
            item.count_status = "RECOUNT_REQUIRED"
        else:
            item.recount_required = False
            item.recount_status = "NONE"
            item.count_status = "COUNTED"
    else:
        item.recount_quantity = recount_qty
        item.final_physical_quantity = recount_qty
        item.difference = diff
        item.variance_qty = diff
        item.recount_status = "COMPLETED"
        item.count_status = "RECOUNTED"
        item.recounted_by_user_id = actor_user_id
        item.recounted_at = _utcnow()

    if payload.remarks:
        item.remarks = payload.remarks

    history = _parse_count_history(item.count_history)
    history.append({
        "type": "RECOUNT",
        "quantity": float(recount_qty),
        "system_quantity": float(system_qty),
        "difference": float(diff),
        "counted_serials": payload.counted_serials or [],
        "user_id": actor_user_id,
        "timestamp": _utcnow().isoformat(),
        "remarks": payload.remarks,
    })
    item.count_history = _dump_count_history(history)

    service._db.commit()
    service._db.refresh(item)
    return service._serialize_pi_item(item)


def complete_bin_recount(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryRecountCompleteBinRequest,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)

    if document.status == "COUNTING":
        bin_items = [
            item for item in document.items
            if item.bin_id == payload.bin_id
        ]
        total_in_bin = len(bin_items)
        completed_in_bin = sum(
            1 for item in bin_items
            if item.first_physical_quantity is not None or item.counted_qty is not None
        )
        if completed_in_bin < total_in_bin:
            raise InvalidWarehouseOperationError(
                f"{completed_in_bin} of {total_in_bin} materials counted in this bin. Complete Bin is not allowed until all materials in this bin are counted."
            )

        all_items_counted = all(
            item.first_physical_quantity is not None or item.counted_qty is not None
            for item in document.items
        )
        if all_items_counted:
            any_recount_needed = any(item.recount_required for item in document.items)
            if any_recount_needed:
                document.status = "RECOUNT_REQUIRED"
            else:
                document.status = "PENDING_APPROVAL"
        else:
            document.status = "COUNTING"

    else:
        bin_items = [
            item for item in document.items
            if item.bin_id == payload.bin_id and item.recount_required
        ]
        total_recount = len(bin_items)
        completed_recount = sum(1 for item in bin_items if item.recount_status == "COMPLETED")

        if completed_recount < total_recount:
            raise InvalidWarehouseOperationError(
                f"{completed_recount} of {total_recount} materials recounted in this bin. Complete Bin Recount is not allowed."
            )

        all_recount_items = [item for item in document.items if item.recount_required]
        all_recounted = bool(all_recount_items) and all(item.recount_status == "COMPLETED" for item in all_recount_items)
        if all_recounted:
            document.status = "PENDING_APPROVAL"

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def record_discrepancy(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryDiscrepancyRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    document = service._get_pi_document(document_id)
    clean_mat = payload.material_code.strip().upper()

    material = service._db.scalar(
        select(Material).where(
            func.upper(Material.material_code) == clean_mat
        )
    )
    if material is None:
        raise NotFoundError("Material", clean_mat)

    bin_row = service._db.get(Bin, payload.bin_id)
    if bin_row is None:
        raise NotFoundError("Bin", str(payload.bin_id))

    item = PhysicalInventoryItem(
        document_id=document.id,
        bin_id=bin_row.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        book_qty=Decimal(0),
        system_quantity=Decimal(0),
        first_physical_quantity=payload.physical_quantity,
        recount_quantity=None,
        final_physical_quantity=payload.physical_quantity,
        difference=payload.physical_quantity,
        counted_qty=payload.physical_quantity,
        variance_qty=payload.physical_quantity,
        uom=material.base_uom or "EA",
        barcode=getattr(material, "barcode", None) or material.material_code,
        recount_required=False,
        recount_status="NONE",
        is_discrepancy=True,
        count_status="DISCREPANCY",
        counted_by_user_id=actor_user_id,
        counted_at=_utcnow(),
        remarks=payload.remarks or "Physically found discrepancy in bin (not in system stock).",
        count_history=_dump_count_history([{
            "type": "DISCREPANCY",
            "quantity": float(payload.physical_quantity),
            "system_quantity": 0.0,
            "difference": float(payload.physical_quantity),
            "user_id": actor_user_id,
            "timestamp": _utcnow().isoformat(),
            "remarks": payload.remarks,
        }]),
    )
    service._db.add(item)
    service._db.commit()
    service._db.refresh(item)
    return service._serialize_pi_item(item)


def submit_for_approval(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status in ("APPROVED", "POSTED", "COMPLETED", "CANCELLED"):
        raise InvalidWarehouseOperationError(
            f"Cannot submit physical inventory in status '{document.status}' for approval."
        )

    # Validate that all items have final physical quantities
    uncounted = [
        item for item in document.items
        if item.final_physical_quantity is None and item.first_physical_quantity is None
    ]
    if uncounted:
        raise InvalidWarehouseOperationError(
            f"Cannot submit for approval: {len(uncounted)} items have not been counted."
        )

    # Validate that all recount-required items have been recounted
    pending_recounts = [
        item for item in document.items
        if item.recount_required and item.recount_status != "COMPLETED"
    ]
    if pending_recounts:
        raise InvalidWarehouseOperationError(
            f"Cannot submit for approval: {len(pending_recounts)} items are still pending recount."
        )

    document.status = "PENDING_APPROVAL"
    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def approve_physical_inventory(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryApproveRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status != "PENDING_APPROVAL":
        raise InvalidWarehouseOperationError(
            f"Cannot approve document in status '{document.status}'. Expected PENDING_APPROVAL."
        )

    document.status = "APPROVED"
    document.approved_by_user_id = actor_user_id
    document.approved_at = _utcnow()
    if payload.remarks:
        document.remarks = (
            f"{document.remarks or ''}\nApproval note: {payload.remarks}".strip()
        )

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def reject_physical_inventory(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryRejectRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status != "PENDING_APPROVAL":
        raise InvalidWarehouseOperationError(
            f"Cannot reject document in status '{document.status}'. Expected PENDING_APPROVAL."
        )
    if not payload.rejection_reason or not payload.rejection_reason.strip():
        raise InvalidWarehouseOperationError("Rejection reason is required.")

    document.status = "RECOUNT_REQUIRED"
    document.rejected_by_user_id = actor_user_id
    document.rejected_at = _utcnow()
    document.rejection_reason = payload.rejection_reason.strip()

    # Reset recount items so operator can recount again
    for item in document.items:
        if item.recount_required or (item.difference is not None and item.difference != 0):
            item.recount_required = True
            item.recount_status = "PENDING"
            item.count_status = "RECOUNT_REQUIRED"

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def post_stock_adjustment(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status != "APPROVED":
        raise InvalidWarehouseOperationError(
            f"Cannot post stock adjustment for document in status '{document.status}'. Document must be APPROVED."
        )

    gain_mvt = service._db.scalar(
        select(MovementType).where(MovementType.movement_code == "WMSD-701")
    )
    loss_mvt = service._db.scalar(
        select(MovementType).where(MovementType.movement_code == "WMSD-702")
    )

    posted_at = _utcnow()

    for idx, item in enumerate(document.items, 1):
        diff = item.difference
        if diff is None:
            final_qty = item.final_physical_quantity or item.first_physical_quantity
            sys_qty = item.system_quantity if item.system_quantity is not None else item.book_qty
            if final_qty is not None:
                diff = Decimal(final_qty) - Decimal(sys_qty)
            else:
                continue

        diff = Decimal(diff)
        if diff == 0:
            continue

        # CRITICAL RULE: Apply the difference delta to live stock, DO NOT blindly overwrite live available_qty with final_physical_quantity
        if diff > 0:
            # Positive difference -> Gain (Stock In)
            quant = service._db.scalar(
                select(InventoryQuant).where(
                    InventoryQuant.plant_id == document.plant_id,
                    InventoryQuant.warehouse_id == document.warehouse_id,
                    InventoryQuant.bin_id == item.bin_id,
                    InventoryQuant.material_id == item.material_id,
                    InventoryQuant.batch_id == item.batch_id,
                    InventoryQuant.storage_unit_id == item.storage_unit_id,
                )
            )
            if quant is None:
                bin_row = service._db.get(Bin, item.bin_id)
                quant = InventoryQuant(
                    plant_id=document.plant_id,
                    warehouse_id=document.warehouse_id,
                    storage_location_id=bin_row.storage_location_id if bin_row else None,
                    bin_id=item.bin_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    storage_unit_id=item.storage_unit_id,
                    available_qty=diff,
                    allocated_qty=Decimal(0),
                    blocked_qty=Decimal(0),
                    uom=item.uom,
                    last_inventory_date=date.today(),
                )
                service._db.add(quant)
            else:
                quant.available_qty = Decimal(quant.available_qty) + diff
                quant.last_inventory_date = date.today()

            tx_no = service._generate_number("ADJ")
            service._db.add(
                InventoryTransaction(
                    transaction_no=tx_no,
                    movement_type_id=gain_mvt.id if gain_mvt else None,
                    transaction_type="STOCK_ADJUSTMENT",
                    reference_document_type="PHYSICAL_INVENTORY",
                    reference_document_no=document.pi_no,
                    reference_item_no=str(idx),
                    plant_id=document.plant_id,
                    warehouse_id=document.warehouse_id,
                    to_bin_id=item.bin_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    to_storage_unit_id=item.storage_unit_id,
                    quantity=diff,
                    uom=item.uom,
                    posting_date=posted_at,
                    performed_by=actor_user_id,
                    status="POSTED",
                    remarks=f"Physical inventory gain adjustment (+{diff} {item.uom}) for {item.material.material_code} in bin {item.bin.bin_code}",
                )
            )
            service._db.flush()

        elif diff < 0:
            # Negative difference -> Loss (Stock Out)
            abs_diff = abs(diff)
            quant = service._db.scalar(
                select(InventoryQuant).where(
                    InventoryQuant.plant_id == document.plant_id,
                    InventoryQuant.warehouse_id == document.warehouse_id,
                    InventoryQuant.bin_id == item.bin_id,
                    InventoryQuant.material_id == item.material_id,
                    InventoryQuant.batch_id == item.batch_id,
                    InventoryQuant.storage_unit_id == item.storage_unit_id,
                )
            )
            if quant is not None:
                current_avail = Decimal(quant.available_qty)
                quant.available_qty = max(Decimal(0), current_avail - abs_diff)
                quant.last_inventory_date = date.today()

            tx_no = service._generate_number("ADJ")
            service._db.add(
                InventoryTransaction(
                    transaction_no=tx_no,
                    movement_type_id=loss_mvt.id if loss_mvt else None,
                    transaction_type="STOCK_ADJUSTMENT",
                    reference_document_type="PHYSICAL_INVENTORY",
                    reference_document_no=document.pi_no,
                    reference_item_no=str(idx),
                    plant_id=document.plant_id,
                    warehouse_id=document.warehouse_id,
                    from_bin_id=item.bin_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    from_storage_unit_id=item.storage_unit_id,
                    quantity=abs_diff,
                    uom=item.uom,
                    posting_date=posted_at,
                    performed_by=actor_user_id,
                    status="POSTED",
                    remarks=f"Physical inventory loss adjustment (-{abs_diff} {item.uom}) for {item.material.material_code} in bin {item.bin.bin_code}",
                )
            )
            service._db.flush()

    document.status = "COMPLETED"
    document.posted_by_user_id = actor_user_id
    document.posted_at = posted_at

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def cancel_physical_inventory(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PhysicalInventoryCancelRequest,
    *,
    actor_user_id: int,
) -> PhysicalInventoryDocumentPublic:
    document = service._get_pi_document(document_id)
    if document.status in ("POSTED", "COMPLETED"):
        raise InvalidWarehouseOperationError("Cannot cancel completed or posted physical inventory.")

    document.status = "CANCELLED"
    if payload.reason:
        document.remarks = f"{document.remarks or ''}\nCancellation reason: {payload.reason}".strip()

    service._db.commit()
    service._db.refresh(document)
    return service._serialize_pi_document(document)


def verify_physical_inventory_item(
    service: WarehouseOpsService,
    *,
    item_id: uuid.UUID,
    remarks: str | None,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    item = service._get_pi_item(item_id)
    if item.first_physical_quantity is None and item.counted_qty is None:
        raise InvalidWarehouseOperationError("Physical inventory item must be counted before verification.")
    item.count_status = "VERIFIED"
    item.verified_by_user_id = actor_user_id
    item.verified_at = _utcnow()
    if remarks:
        item.remarks = remarks
    if all(line.count_status == "VERIFIED" for line in item.document.items):
        item.document.status = "VERIFIED"
        item.document.verified_by_user_id = actor_user_id
    service._db.commit()
    service._db.refresh(item)
    return service._serialize_pi_item(item)
