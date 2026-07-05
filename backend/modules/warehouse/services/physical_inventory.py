from __future__ import annotations

import uuid
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import select
from sqlalchemy.orm import joinedload

from modules.errors import ConflictError, NotFoundError
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import InventoryQuant, PhysicalInventoryDocument, PhysicalInventoryItem
from modules.warehouse.schema import (
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError, _utcnow

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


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
        status="OPEN",
        freeze_book_qty=payload.freeze_book_qty,
        count_due_date=payload.count_due_date,
        created_by_user_id=actor_user_id,
    )
    service._db.add(document)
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
        item = PhysicalInventoryItem(
            document_id=document.id,
            bin_id=quant.bin_id,
            material_id=quant.material_id,
            batch_id=quant.batch_id,
            storage_unit_id=quant.storage_unit_id,
            book_qty=book_qty,
            counted_qty=None,
            variance_qty=None,
            uom=quant.uom,
            count_status="OPEN",
        )
        service._db.add(item)

    service._db.commit()
    service._db.expire_all()
    return service.list_physical_inventory_document_items(document.id)


def count_physical_inventory_item(
    service: WarehouseOpsService,
    *,
    item_id: uuid.UUID,
    counted_qty: Decimal,
    remarks: str | None,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    item = service._get_pi_item(item_id)
    item.counted_qty = counted_qty
    item.variance_qty = counted_qty - Decimal(item.book_qty)
    item.count_status = "COUNTED"
    item.counted_by_user_id = actor_user_id
    item.counted_at = _utcnow()
    item.remarks = remarks
    if item.document.status == "OPEN":
        item.document.status = "IN_PROGRESS"
    service._db.commit()
    service._db.refresh(item)
    return service._serialize_pi_item(item)


def verify_physical_inventory_item(
    service: WarehouseOpsService,
    *,
    item_id: uuid.UUID,
    remarks: str | None,
    actor_user_id: int,
) -> PhysicalInventoryItemPublic:
    item = service._get_pi_item(item_id)
    if item.counted_qty is None:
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
