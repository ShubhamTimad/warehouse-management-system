from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.warehouse.model import WarehouseDocument, WarehouseDocumentItem, WarehouseTask
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem


def _status_from_items(items: list) -> str:
    if not items:
        return "OPEN"
    # Any issue closes the order, even when only part of the ordered qty was issued.
    # A later return must not reopen it.
    if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
        return "CLOSED"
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
    actor_user_id: int | None = None,
) -> None:
    """Close the order/reservation and its issue document, not only the list badge."""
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
        if actor_user_id is not None:
            task.confirmed_by_user_id = actor_user_id

    for document in issue_docs:
        for line in list(document.items):
            if Decimal(line.processed_quantity or 0) > Decimal("0"):
                line.status = "COMPLETED"
            else:
                line.status = "CANCELLED"
            line.open_quantity = Decimal("0")
        document.status = "CLOSED"


def _close_order_after_issue(
    db: Session,
    warehouse_order_id: uuid.UUID,
    *,
    current_document_item: WarehouseDocumentItem | None = None,
    actor_user_id: int | None = None,
) -> None:
    warehouse_order = db.scalar(
        select(WarehouseOrder).where(WarehouseOrder.id == warehouse_order_id)
    )
    if warehouse_order is None:
        return
    for item in list(warehouse_order.items):
        item.open_quantity = Decimal("0")
    warehouse_order.status = "CLOSED"
    _close_linked_issue_documents(
        db,
        document_type="ISSUE_ORDER",
        reference_no=warehouse_order.order_number,
        document_id_key="warehouse_order_id",
        parent_id=warehouse_order.id,
        current_document_item=current_document_item,
        actor_user_id=actor_user_id,
    )


def _refresh_order_status(db: Session, warehouse_order_id: uuid.UUID) -> None:
    warehouse_order = db.scalar(
        select(WarehouseOrder).where(WarehouseOrder.id == warehouse_order_id)
    )
    if warehouse_order is None:
        return

    items = list(warehouse_order.items)
    if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
        for item in items:
            item.open_quantity = Decimal("0")
    warehouse_order.status = _status_from_items(items)


def apply_issue_pick_to_order(
    db: Session,
    document_item: WarehouseDocumentItem,
    quantity: Decimal,
    *,
    source_bin_id: uuid.UUID | None = None,
    batch_id: uuid.UUID | None = None,
    storage_unit_id: uuid.UUID | None = None,
    actor_user_id: int | None = None,
) -> None:
    meta = document_item.meta_json or {}
    order_item_id_str = meta.get("warehouse_order_item_id")
    if order_item_id_str is None:
        return

    order_item_id = uuid.UUID(str(order_item_id_str))
    order_item = db.get(WarehouseOrderItem, order_item_id)
    if order_item is None:
        return

    order_item.issued_quantity = Decimal(order_item.issued_quantity) + quantity
    # Partial issue still closes the order and its issue document.
    _close_order_after_issue(
        db,
        order_item.warehouse_order_id,
        current_document_item=document_item,
        actor_user_id=actor_user_id,
    )

    # Consume active stock reservations
    if actor_user_id is not None and source_bin_id is not None:
        from modules.warehouse.orders.stock_reservation_service import (
            consume_stock_reservation_on_pick,
        )

        consume_stock_reservation_on_pick(
            db,
            order_item_id=order_item_id,
            source_bin_id=source_bin_id,
            batch_id=batch_id,
            storage_unit_id=storage_unit_id,
            picked_quantity=quantity,
            actor_user_id=actor_user_id,
        )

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
    # Return records the quantity only. A previously issued order stays closed.
    if Decimal(order_item.issued_quantity or 0) > Decimal("0"):
        order_item.open_quantity = Decimal("0")
    _refresh_order_status(db, order_item.warehouse_order_id)
