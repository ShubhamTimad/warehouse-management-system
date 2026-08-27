from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.warehouse.model import WarehouseDocumentItem
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem


def _refresh_reservation_status(db: Session, warehouse_reservation_id: uuid.UUID) -> None:
    warehouse_reservation = db.scalar(
        select(WarehouseReservation).where(WarehouseReservation.id == warehouse_reservation_id)
    )
    if warehouse_reservation is None:
        return

    items = list(warehouse_reservation.items)
    if not items:
        warehouse_reservation.status = "OPEN"
        return
    if all(item.open_quantity <= Decimal("0") for item in items):
        warehouse_reservation.status = "CLOSED"
        return
    if any(
        (Decimal(item.issued_quantity) - Decimal(item.returned_quantity)) > Decimal("0")
        or Decimal(item.returned_quantity) > Decimal("0")
        for item in items
    ):
        warehouse_reservation.status = "PARTIAL"
        return
    warehouse_reservation.status = "OPEN"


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
    net_issued = max(
        Decimal("0"),
        Decimal(reservation_item.issued_quantity) - Decimal(reservation_item.returned_quantity),
    )
    reservation_item.open_quantity = max(Decimal("0"), Decimal(reservation_item.quantity) - net_issued)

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
    net_issued = max(
        Decimal("0"),
        Decimal(reservation_item.issued_quantity) - Decimal(reservation_item.returned_quantity),
    )
    reservation_item.open_quantity = max(Decimal("0"), Decimal(reservation_item.quantity) - net_issued)
    _refresh_reservation_status(db, reservation_item.warehouse_reservation_id)
