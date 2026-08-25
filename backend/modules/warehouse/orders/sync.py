from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.warehouse.model import WarehouseDocumentItem
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem


def _refresh_order_status(db: Session, warehouse_order_id: uuid.UUID) -> None:
    warehouse_order = db.scalar(
        select(WarehouseOrder).where(WarehouseOrder.id == warehouse_order_id)
    )
    if warehouse_order is None:
        return

    items = list(warehouse_order.items)
    if not items:
        warehouse_order.status = "OPEN"
        return
    if all(item.open_quantity <= Decimal("0") for item in items):
        warehouse_order.status = "CLOSED"
        return
    if any(
        (Decimal(item.issued_quantity) - Decimal(item.returned_quantity)) > Decimal("0")
        or Decimal(item.returned_quantity) > Decimal("0")
        for item in items
    ):
        warehouse_order.status = "PARTIAL"
        return
    warehouse_order.status = "OPEN"


def apply_issue_pick_to_order(
    db: Session,
    document_item: WarehouseDocumentItem,
    quantity: Decimal,
) -> None:
    meta = document_item.meta_json or {}
    order_item_id = meta.get("warehouse_order_item_id")
    if order_item_id is None:
        return

    order_item = db.get(WarehouseOrderItem, uuid.UUID(str(order_item_id)))
    if order_item is None:
        return

    order_item.issued_quantity = Decimal(order_item.issued_quantity) + quantity
    net_issued = max(
        Decimal("0"),
        Decimal(order_item.issued_quantity) - Decimal(order_item.returned_quantity),
    )
    order_item.open_quantity = max(Decimal("0"), Decimal(order_item.quantity) - net_issued)
    _refresh_order_status(db, order_item.warehouse_order_id)


def apply_return_confirm_to_order(
    db: Session,
    document_item: WarehouseDocumentItem,
    quantity: Decimal,
) -> None:
    meta = document_item.meta_json or {}
    order_item_id = meta.get("warehouse_order_item_id")
    if order_item_id is None:
        return

    order_item = db.get(WarehouseOrderItem, uuid.UUID(str(order_item_id)))
    if order_item is None:
        return

    order_item.returned_quantity = Decimal(order_item.returned_quantity) + quantity
    net_issued = max(
        Decimal("0"),
        Decimal(order_item.issued_quantity) - Decimal(order_item.returned_quantity),
    )
    order_item.open_quantity = max(Decimal("0"), Decimal(order_item.quantity) - net_issued)
    _refresh_order_status(db, order_item.warehouse_order_id)
