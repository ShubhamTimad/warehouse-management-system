from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.warehouse.model import InventoryTransaction, WarehouseDocument
from modules.warehouse.schema import (
    BinMovementPublic,
    MaterialMovementHistoryPublic,
    MaterialMovementLinePublic,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService

_BIN_TRANSFER_TYPES = frozenset({"BIN_TRANSFER", "BIN_TRANSFER_CONFIRM", "PLANT_TRANSFER_CONFIRM"})
_STORAGE_LOCATION_TRANSFER_TYPES = frozenset({"STORAGE_LOC_TRANSFER_CONFIRM"})
_ISSUE_ORDER_REF_TYPES = frozenset({"ISSUE_ORDER"})
_ISSUE_RESERVATION_REF_TYPES = frozenset({"ISSUE_RESERVATION"})
_RETURN_ORDER_REF_TYPES = frozenset({"RETURN_ORDER"})
_RETURN_RESERVATION_REF_TYPES = frozenset({"RETURN_RESERVATION"})


def _storage_location_code(bin: Bin | None) -> str | None:
    if bin is None or bin.storage_location is None:
        return None
    storage_location = bin.storage_location
    return storage_location.storage_location_code if storage_location is not None else None


def _resolve_master(
    reference_document_type: str | None,
    external_reference_no: str | None,
) -> tuple[str | None, str | None]:
    if not external_reference_no:
        return None, None
    if reference_document_type in _ISSUE_ORDER_REF_TYPES | _RETURN_ORDER_REF_TYPES:
        return "WAREHOUSE_ORDER", external_reference_no
    if reference_document_type in _ISSUE_RESERVATION_REF_TYPES | _RETURN_RESERVATION_REF_TYPES:
        return "WAREHOUSE_RESERVATION", external_reference_no
    return None, None


def _serialize_transaction(
    txn: InventoryTransaction,
    *,
    document_lookup: dict[str, WarehouseDocument],
) -> MaterialMovementLinePublic:
    document = document_lookup.get(txn.reference_document_no or "")
    master_type, master_number = _resolve_master(
        txn.reference_document_type,
        document.external_reference_no if document is not None else None,
    )

    return MaterialMovementLinePublic(
        id=txn.id,
        transaction_no=txn.transaction_no,
        transaction_type=txn.transaction_type,
        reference_document_type=txn.reference_document_type,
        reference_document_no=txn.reference_document_no,
        reference_item_no=txn.reference_item_no,
        master_type=master_type,
        master_number=master_number,
        from_bin_code=txn.from_bin.bin_code if txn.from_bin is not None else None,
        to_bin_code=txn.to_bin.bin_code if txn.to_bin is not None else None,
        from_storage_location_code=_storage_location_code(txn.from_bin),
        to_storage_location_code=_storage_location_code(txn.to_bin),
        quantity=txn.quantity,
        uom=txn.uom,
        batch_code=txn.batch.batch_code if txn.batch is not None else None,
        su_no=txn.from_storage_unit.su_no if txn.from_storage_unit is not None else (
            txn.to_storage_unit.su_no if txn.to_storage_unit is not None else None
        ),
        movement_code=txn.movement_type.movement_code if txn.movement_type is not None else None,
        status=txn.status,
        posted_at=txn.posting_date,
        performed_by_username=txn.performer.username if txn.performer is not None else None,
        remarks=txn.remarks,
    )


def _categorize_transaction(txn: InventoryTransaction) -> str | None:
    if txn.transaction_type in _BIN_TRANSFER_TYPES:
        return "bin_transfers"
    if txn.transaction_type in _STORAGE_LOCATION_TRANSFER_TYPES:
        return "storage_location_transfers"
    if txn.transaction_type == "PICK_CONFIRM":
        if txn.reference_document_type in _ISSUE_ORDER_REF_TYPES:
            return "issue_orders"
        if txn.reference_document_type in _ISSUE_RESERVATION_REF_TYPES:
            return "issue_reservations"
        return None
    if txn.transaction_type == "RETURN_CONFIRM":
        if txn.reference_document_type in _RETURN_ORDER_REF_TYPES:
            return "return_orders"
        if txn.reference_document_type in _RETURN_RESERVATION_REF_TYPES:
            return "return_reservations"
        return None
    return None


def list_bin_movements(
    service: WarehouseOpsService,
    bin_code: str,
    *,
    offset: int = 0,
    limit: int = 200,
) -> list[BinMovementPublic]:
    normalized = str(bin_code or "").strip().upper()
    if not normalized:
        return []

    bin_row = service._db.scalar(
        select(Bin).where(func.upper(Bin.bin_code) == normalized)
    )
    if bin_row is None:
        return []

    stmt = (
        select(InventoryTransaction)
        .options(
            joinedload(InventoryTransaction.material),
            joinedload(InventoryTransaction.from_bin),
            joinedload(InventoryTransaction.to_bin),
            joinedload(InventoryTransaction.performer),
        )
        .where(
            or_(
                InventoryTransaction.from_bin_id == bin_row.id,
                InventoryTransaction.to_bin_id == bin_row.id,
            )
        )
        .order_by(InventoryTransaction.posting_date.desc(), InventoryTransaction.transaction_no.desc())
        .offset(offset)
        .limit(limit)
    )
    transactions = service._db.scalars(stmt).unique().all()

    reference_document_nos = {
        txn.reference_document_no.strip()
        for txn in transactions
        if txn.reference_document_no
    }
    document_lookup: dict[str, WarehouseDocument] = {}
    if reference_document_nos:
        documents = service._db.scalars(
            select(WarehouseDocument).where(WarehouseDocument.document_no.in_(reference_document_nos))
        ).all()
        document_lookup = {document.document_no: document for document in documents}

    rows: list[BinMovementPublic] = []
    for txn in transactions:
        document = document_lookup.get((txn.reference_document_no or "").strip())
        rows.append(
            BinMovementPublic(
                id=txn.id,
                transaction_no=txn.transaction_no,
                transaction_type=txn.transaction_type,
                reference_document_type=txn.reference_document_type,
                reference_document_no=txn.reference_document_no,
                master_number=document.external_reference_no if document is not None else None,
                material_code=txn.material.material_code if txn.material is not None else None,
                material_name=txn.material.material_name if txn.material is not None else None,
                from_bin_code=txn.from_bin.bin_code if txn.from_bin is not None else None,
                to_bin_code=txn.to_bin.bin_code if txn.to_bin is not None else None,
                quantity=txn.quantity,
                uom=txn.uom,
                posted_at=txn.posting_date,
                performed_by_username=txn.performer.username if txn.performer is not None else None,
                remarks=txn.remarks,
            )
        )
    return rows


def list_material_movement_history(
    service: WarehouseOpsService,
    material_code: str,
    *,
    offset: int = 0,
    limit: int = 200,
) -> MaterialMovementHistoryPublic:
    material = service._get_material_by_code(material_code)
    stmt = (
        select(InventoryTransaction)
        .options(
            joinedload(InventoryTransaction.movement_type),
            joinedload(InventoryTransaction.batch),
            joinedload(InventoryTransaction.from_bin)
            .joinedload(Bin.storage_location),
            joinedload(InventoryTransaction.to_bin)
            .joinedload(Bin.storage_location),
            joinedload(InventoryTransaction.from_storage_unit),
            joinedload(InventoryTransaction.to_storage_unit),
            joinedload(InventoryTransaction.performer),
        )
        .where(InventoryTransaction.material_id == material.id)
        .order_by(InventoryTransaction.posting_date.desc(), InventoryTransaction.transaction_no.desc())
        .offset(offset)
        .limit(limit)
    )
    transactions = service._db.scalars(stmt).unique().all()

    reference_document_nos = {
        txn.reference_document_no.strip().upper()
        for txn in transactions
        if txn.reference_document_no
    }
    document_lookup: dict[str, WarehouseDocument] = {}
    if reference_document_nos:
        documents = service._db.scalars(
            select(WarehouseDocument).where(WarehouseDocument.document_no.in_(reference_document_nos))
        ).all()
        document_lookup = {document.document_no: document for document in documents}

    history = MaterialMovementHistoryPublic()
    for txn in transactions:
        category = _categorize_transaction(txn)
        if category is None:
            continue
        line = _serialize_transaction(txn, document_lookup=document_lookup)
        getattr(history, category).append(line)

    return history
