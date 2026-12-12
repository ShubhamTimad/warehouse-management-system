from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.warehouse.model import WarehouseDocument, WarehouseDocumentItem, WarehouseTask
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem


def _status_from_items(items: list) -> str:
    if not items:
        return "OPEN"
    if all(Decimal(item.open_quantity or 0) <= Decimal("0") for item in items):
        return "CLOSED"
    return "OPEN"


def _close_linked_issue_documents(
    db: Session,
    *,
    document_type: str,
    reference_no: str,
    document_id_key: str,
    parent_id: uuid.UUID,
    current_document_item: WarehouseDocumentItem | None = None,
) -> None:
    """Close the reservation and its issue document, not only the list badge."""
    issue_docs = list(
        db.scalars(
            select(WarehouseDocument).where(
                WarehouseDocument.document_type == document_type,
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
                (
                    (WarehouseDocument.external_reference_no == reference_no)
                    | (WarehouseDocument.meta_json[document_id_key].as_string() == str(parent_id))
                ),
            )
        ).all()
    )
    if current_document_item is not None and current_document_item.document not in issue_docs:
        current_document = current_document_item.document
        if current_document is not None and current_document.document_type == document_type:
            issue_docs.append(current_document)

    if not issue_docs:
        return

    issue_doc_ids = [document.id for document in issue_docs]
    tasks = db.scalars(
        select(WarehouseTask).where(
            WarehouseTask.document_id.in_(issue_doc_ids),
            WarehouseTask.task_type == "PICK",
            WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
        )
    ).all()
    for task in tasks:
        if Decimal(task.confirmed_qty or 0) > Decimal("0"):
            task.status = "COMPLETED"
        else:
            task.status = "CANCELLED"

    for document in issue_docs:
        for line in list(document.items):
            if Decimal(line.processed_quantity or 0) > Decimal("0"):
                line.status = "COMPLETED"
            else:
                line.status = "CANCELLED"
            line.open_quantity = Decimal("0")
        document.status = "CLOSED"


def _close_reservation_after_issue(
    db: Session,
    warehouse_reservation_id: uuid.UUID,
    *,
    current_document_item: WarehouseDocumentItem | None = None,
) -> None:
    warehouse_reservation = db.scalar(
        select(WarehouseReservation).where(WarehouseReservation.id == warehouse_reservation_id)
    )
    if warehouse_reservation is None:
        return
    for item in list(warehouse_reservation.items):
        item.open_quantity = Decimal("0")
    warehouse_reservation.status = "CLOSED"
    _close_linked_issue_documents(
        db,
        document_type="ISSUE_RESERVATION",
        reference_no=warehouse_reservation.reservation_number,
        document_id_key="warehouse_reservation_id",
        parent_id=warehouse_reservation.id,
        current_document_item=current_document_item,
    )


def _refresh_reservation_status(db: Session, warehouse_reservation_id: uuid.UUID) -> None:
    warehouse_reservation = db.scalar(
        select(WarehouseReservation).where(WarehouseReservation.id == warehouse_reservation_id)
    )
    if warehouse_reservation is None:
        return

    items = list(warehouse_reservation.items)
    warehouse_reservation.status = _status_from_items(items)


def apply_issue_pick_to_reservation(
    db: Session,
    document_item: WarehouseDocumentItem,
    quantity: Decimal,
    source_bin_id: uuid.UUID | None = None,
) -> None:
    meta = document_item.meta_json or {}
    reservation_item_id = meta.get("warehouse_reservation_item_id")
    if reservation_item_id is None:
        return

    reservation_item = db.get(WarehouseReservationItem, uuid.UUID(str(reservation_item_id)))
    if reservation_item is None:
        return

    reservation_item.issued_quantity = Decimal(reservation_item.issued_quantity) + quantity
    reservation_item.open_quantity = Decimal("0")

    # Decrement allocated_qty on the quant from which stock was picked
    if source_bin_id is not None:
        from modules.warehouse.model import InventoryQuant

        quant = db.scalar(
            select(InventoryQuant).where(
                InventoryQuant.bin_id == source_bin_id,
                InventoryQuant.material_id == reservation_item.material_id,
            )
        )
        if quant is not None:
            quant.allocated_qty = max(Decimal("0"), Decimal(quant.allocated_qty or 0) - quantity)

    _refresh_reservation_status(db, reservation_item.warehouse_reservation_id)
    warehouse_reservation = db.scalar(
        select(WarehouseReservation).where(
            WarehouseReservation.id == reservation_item.warehouse_reservation_id
        )
    )
    if warehouse_reservation is not None and warehouse_reservation.status == "CLOSED":
        _close_linked_issue_documents(
            db,
            document_type="ISSUE_RESERVATION",
            reference_no=warehouse_reservation.reservation_number,
            document_id_key="warehouse_reservation_id",
            parent_id=warehouse_reservation.id,
            current_document_item=document_item,
        )
    from core import redis_cache

    redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")


def apply_return_confirm_to_reservation(
    db: Session,
    document_item: WarehouseDocumentItem,
    quantity: Decimal,
) -> None:
    meta = document_item.meta_json or {}
    reservation_item_id = meta.get("warehouse_reservation_item_id")
    if reservation_item_id is None:
        return

    reservation_item = db.get(WarehouseReservationItem, uuid.UUID(str(reservation_item_id)))
    if reservation_item is None:
        return

    reservation_item.returned_quantity = Decimal(reservation_item.returned_quantity) + quantity
    # Return records the quantity only. A previously issued reservation stays closed.
    if Decimal(reservation_item.issued_quantity or 0) > Decimal("0"):
        reservation_item.open_quantity = Decimal("0")
    _refresh_reservation_status(db, reservation_item.warehouse_reservation_id)
    from core import redis_cache

    redis_cache.delete_prefix(f"{redis_cache.CACHE_PREFIX}:reservations:")
