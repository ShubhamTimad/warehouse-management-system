from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from modules.errors import ConflictError
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    MaterialBatch,
    StorageUnit,
    WarehouseDocument,
    WarehouseDocumentItem,
)
from modules.warehouse.schema import (
    ReturnConfirmRequest,
    ReturnDocumentCreateRequest,
    SupplierReturnCreateRequest,
    SupplierReturnDispatchRequest,
    WarehouseDocumentPublic,
)
from modules.warehouse.orders.sync import apply_return_confirm_to_order
from modules.warehouse.reservations.sync import apply_return_confirm_to_reservation
from modules.warehouse.service import InvalidWarehouseOperationError

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _validate_return_movement(
    service: WarehouseOpsService,
    movement_code: str | None,
    *,
    operation_name: str,
):
    movement_type = service._get_movement_type_by_code(movement_code or "WMSD-122")
    if movement_type.reference_type not in (None, "RETURN"):
        raise InvalidWarehouseOperationError(
            f"movement_code {movement_type.movement_code} is not valid for {operation_name}."
        )
    return movement_type


def _get_or_create_batch(
    service: WarehouseOpsService,
    *,
    material_id: uuid.UUID,
    batch_code: str | None,
) -> MaterialBatch | None:
    if batch_code is None:
        return None

    batch = service._db.scalar(
        select(MaterialBatch).where(
            MaterialBatch.material_id == material_id,
            MaterialBatch.batch_code == batch_code,
        )
    )
    if batch is not None:
        return batch

    batch = MaterialBatch(
        material_id=material_id,
        batch_code=batch_code,
        is_active=True,
    )
    service._db.add(batch)
    service._db.flush()
    return batch


def _get_or_create_storage_unit(
    service: WarehouseOpsService,
    *,
    su_no: str | None,
    warehouse_id: uuid.UUID,
) -> StorageUnit | None:
    if su_no is None:
        return None

    storage_unit = service._db.scalar(
        select(StorageUnit).where(StorageUnit.su_no == su_no)
    )
    if storage_unit is None:
        storage_unit = StorageUnit(
            su_no=su_no,
            storage_unit_type="PALLET",
            warehouse_id=warehouse_id,
            current_bin_id=None,
            status="CREATED",
            is_locked=False,
        )
        service._db.add(storage_unit)
        service._db.flush()
        return storage_unit

    if storage_unit.warehouse_id not in (None, warehouse_id):
        raise InvalidWarehouseOperationError(
            f"su_no {su_no} already belongs to another warehouse"
        )
    if storage_unit.warehouse_id is None:
        storage_unit.warehouse_id = warehouse_id
    return storage_unit


def create_return_document(
    service: WarehouseOpsService,
    payload: ReturnDocumentCreateRequest,
    *,
    document_type: str,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    prefixes = {
        "RETURN_ORDER": "RET",
        "RETURN_RESERVATION": "RSR",
    }
    document_no = payload.document_no or service._generate_number(prefixes[document_type])
    existing = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing is not None:
        raise ConflictError(f"Return document {document_no} already exists.")

    plant = service._get_plant_by_code(payload.plant_code)
    warehouse = service._get_warehouse_by_code(payload.warehouse_code)
    if warehouse.plant_id != plant.id:
        raise InvalidWarehouseOperationError(
            "warehouse_code does not belong to the selected plant_code"
        )

    movement_type = _validate_return_movement(
        service,
        payload.movement_code,
        operation_name="return document creation",
    )
    posting_date = payload.posting_date or date.today()
    document_date = payload.document_date or posting_date

    document = WarehouseDocument(
        document_no=document_no,
        document_type=document_type,
        status="OPEN",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        source_system="MANUAL",
        external_reference_no=payload.external_reference_no,
        posting_date=posting_date,
        document_date=document_date,
        requested_by_user_id=actor_user_id,
        remarks=payload.remarks,
        meta_json={"source": "return_api", "operation": document_type.lower()},
    )
    service._db.add(document)
    service._db.flush()

    for index, row in enumerate(payload.items, start=1):
        material = service._get_material_by_code(row.material_code)
        destination_bin = service._get_bin_by_code(row.to_bin_code)
        destination_context = service._get_bin_context(destination_bin.id)

        if destination_context.plant.id != plant.id:
            raise InvalidWarehouseOperationError(
                "to_bin_code does not belong to the selected plant_code"
            )
        if destination_context.warehouse.id != warehouse.id:
            raise InvalidWarehouseOperationError(
                "to_bin_code does not belong to the selected warehouse_code"
            )

        batch = _get_or_create_batch(
            service,
            material_id=material.id,
            batch_code=row.batch_code,
        )
        storage_unit = _get_or_create_storage_unit(
            service,
            su_no=row.su_no,
            warehouse_id=warehouse.id,
        )

        service._db.add(
            WarehouseDocumentItem(
                document_id=document.id,
                line_no=index * 10,
                material_id=material.id,
                batch_id=batch.id if batch is not None else None,
                storage_unit_id=storage_unit.id if storage_unit is not None else None,
                from_bin_id=None,
                to_bin_id=destination_bin.id,
                from_plant_id=None,
                to_plant_id=plant.id,
                quantity=row.quantity,
                open_quantity=row.quantity,
                processed_quantity=Decimal("0"),
                uom=row.uom,
                movement_type_id=movement_type.id,
                external_item_ref=str(index * 10),
                item_text=row.item_text,
                status="OPEN",
                meta_json={"created_via": "return_api"},
            )
        )

    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=(document_type,),
    )


def confirm_return_document(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: ReturnConfirmRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(
        document_id,
        ("RETURN_ORDER", "RETURN_RESERVATION"),
    )
    document_item_ids = {item.id for item in document.items}
    requested_item_ids = set(payload.item_ids)
    if requested_item_ids - document_item_ids:
        raise InvalidWarehouseOperationError(
            "One or more item_ids do not belong to the selected return document."
        )

    items = [
        item
        for item in sorted(document.items, key=lambda row: row.line_no)
        if not requested_item_ids or item.id in requested_item_ids
    ]
    if not items:
        raise InvalidWarehouseOperationError(
            "No matching return items were found for confirmation."
        )

    processed_any = False
    remarks = payload.remarks or "Return confirmed"
    for item in items:
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0:
            continue
        if item.to_bin_id is None:
            raise InvalidWarehouseOperationError(
                "Return item is missing destination bin information."
            )

        destination_context = service._get_bin_context(item.to_bin_id)
        destination_quant = service._get_or_create_quant(
            context=destination_context,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            supplier_id=document.supplier_id,
            uom=item.uom,
        )
        destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
        destination_quant.last_inventory_date = date.today()

        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=item.movement_type_id,
                transaction_type="RETURN_CONFIRM",
                reference_document_type=document.document_type,
                reference_document_no=document.document_no,
                reference_item_no=str(item.line_no),
                plant_id=destination_context.plant.id,
                warehouse_id=destination_context.warehouse.id,
                from_bin_id=None,
                to_bin_id=item.to_bin_id,
                from_storage_unit_id=None,
                to_storage_unit_id=item.storage_unit_id,
                material_id=item.material_id,
                batch_id=item.batch_id,
                quantity=remaining_qty,
                uom=item.uom,
                posting_date=_utcnow(),
                performed_by=actor_user_id,
                status="POSTED",
                remarks=remarks,
            )
        )

        item.processed_quantity = Decimal(item.processed_quantity) + remaining_qty
        service._set_item_status_from_progress(item)
        apply_return_confirm_to_order(service._db, item, remaining_qty)
        apply_return_confirm_to_reservation(service._db, item, remaining_qty)
        processed_any = True

        if item.storage_unit_id is not None:
            storage_unit = service._db.get(StorageUnit, item.storage_unit_id)
            if storage_unit is not None:
                storage_unit.current_bin_id = item.to_bin_id
                storage_unit.warehouse_id = destination_context.warehouse.id
                storage_unit.status = "STORED"
                storage_unit.last_inventory_date = date.today()

    if not processed_any:
        raise InvalidWarehouseOperationError(
            "No open return items are available to confirm."
        )

    document.approved_by_user_id = actor_user_id
    if payload.remarks is not None:
        document.remarks = payload.remarks
    service._set_document_status_from_items(document)
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=(document.document_type,),
    )


def create_supplier_return_document(
    service: WarehouseOpsService,
    payload: SupplierReturnCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document_no = payload.document_no or service._generate_number("SRET")
    existing = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing is not None:
        raise ConflictError(f"Supplier return document {document_no} already exists.")

    plant = service._get_plant_by_code(payload.plant_code)
    warehouse = service._get_warehouse_by_code(payload.warehouse_code)
    if warehouse.plant_id != plant.id:
        raise InvalidWarehouseOperationError(
            "warehouse_code does not belong to the selected plant_code"
        )

    supplier = service._get_supplier_by_code(payload.supplier_code)
    movement_type = _validate_return_movement(
        service,
        payload.movement_code,
        operation_name="supplier return creation",
    )
    posting_date = payload.posting_date or date.today()
    document_date = payload.document_date or posting_date

    document = WarehouseDocument(
        document_no=document_no,
        document_type="SUPPLIER_RETURN",
        status="OPEN",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        source_system="MANUAL",
        external_reference_no=payload.external_reference_no,
        posting_date=posting_date,
        document_date=document_date,
        supplier_id=supplier.id,
        requested_by_user_id=actor_user_id,
        remarks=payload.remarks,
        meta_json={"source": "supplier_return_api", "operation": "supplier_return"},
    )
    service._db.add(document)
    service._db.flush()

    for index, row in enumerate(payload.items, start=1):
        material = service._get_material_by_code(row.material_code)
        source_bin = service._get_bin_by_code(row.from_bin_code)
        source_context = service._get_bin_context(source_bin.id)

        if source_context.plant.id != plant.id:
            raise InvalidWarehouseOperationError(
                "from_bin_code does not belong to the selected plant_code"
            )
        if source_context.warehouse.id != warehouse.id:
            raise InvalidWarehouseOperationError(
                "from_bin_code does not belong to the selected warehouse_code"
            )

        batch = (
            service._get_material_batch_by_code(
                material_id=material.id,
                batch_code=row.batch_code,
            )
            if row.batch_code is not None
            else None
        )
        storage_unit = (
            service._get_storage_unit_by_no(row.su_no)
            if row.su_no is not None
            else None
        )
        if storage_unit is not None and storage_unit.current_bin_id not in (None, source_bin.id):
            raise InvalidWarehouseOperationError(
                f"Storage unit {storage_unit.su_no} is not currently located in source bin {source_context.bin.bin_code}."
            )

        service._db.add(
            WarehouseDocumentItem(
                document_id=document.id,
                line_no=index * 10,
                material_id=material.id,
                batch_id=batch.id if batch is not None else None,
                storage_unit_id=storage_unit.id if storage_unit is not None else None,
                from_bin_id=source_bin.id,
                to_bin_id=None,
                from_plant_id=plant.id,
                to_plant_id=None,
                quantity=row.quantity,
                open_quantity=row.quantity,
                processed_quantity=Decimal("0"),
                uom=row.uom,
                movement_type_id=movement_type.id,
                external_item_ref=str(index * 10),
                item_text=row.item_text,
                status="OPEN",
                meta_json={"created_via": "supplier_return_api"},
            )
        )

    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("SUPPLIER_RETURN",),
    )


def dispatch_supplier_return_document(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: SupplierReturnDispatchRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("SUPPLIER_RETURN",))
    document_item_ids = {item.id for item in document.items}
    requested_item_ids = set(payload.item_ids)
    if requested_item_ids - document_item_ids:
        raise InvalidWarehouseOperationError(
            "One or more item_ids do not belong to the selected supplier return document."
        )

    items = [
        item
        for item in sorted(document.items, key=lambda row: row.line_no)
        if not requested_item_ids or item.id in requested_item_ids
    ]
    if not items:
        raise InvalidWarehouseOperationError(
            "No matching supplier return items were found for dispatch."
        )

    processed_any = False
    remarks = payload.remarks or "Supplier return dispatched"
    for item in items:
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0:
            continue
        if item.from_bin_id is None:
            raise InvalidWarehouseOperationError(
                "Supplier return item is missing source bin information."
            )

        source_context = service._get_bin_context(item.from_bin_id)
        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=item.from_bin_id,
            warehouse_id=source_context.warehouse.id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
        )
        if Decimal(source_quant.available_qty) < remaining_qty:
            raise ConflictError(
                "Source stock does not have enough available quantity to dispatch this supplier return."
            )

        source_quant.available_qty = Decimal(source_quant.available_qty) - remaining_qty
        source_quant.last_inventory_date = date.today()

        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=item.movement_type_id,
                transaction_type="SUPPLIER_RETURN_DISPATCH",
                reference_document_type=document.document_type,
                reference_document_no=document.document_no,
                reference_item_no=str(item.line_no),
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                from_bin_id=item.from_bin_id,
                to_bin_id=None,
                from_storage_unit_id=item.storage_unit_id,
                to_storage_unit_id=None,
                material_id=item.material_id,
                batch_id=item.batch_id,
                quantity=remaining_qty,
                uom=item.uom,
                posting_date=_utcnow(),
                performed_by=actor_user_id,
                status="POSTED",
                remarks=remarks,
            )
        )

        item.processed_quantity = Decimal(item.processed_quantity) + remaining_qty
        service._set_item_status_from_progress(item)
        processed_any = True

        if item.storage_unit_id is not None:
            storage_unit = service._db.get(StorageUnit, item.storage_unit_id)
            if storage_unit is not None:
                remaining_su_qty_in_warehouse = service._db.scalar(
                    select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).where(
                        InventoryQuant.storage_unit_id == item.storage_unit_id,
                        InventoryQuant.warehouse_id == source_context.warehouse.id,
                    )
                )
                if Decimal(remaining_su_qty_in_warehouse or 0) <= 0:
                    storage_unit.current_bin_id = None
                    storage_unit.warehouse_id = None
                    storage_unit.status = "ISSUED"
                storage_unit.last_inventory_date = date.today()

    if not processed_any:
        raise InvalidWarehouseOperationError(
            "No open supplier return items are available to dispatch."
        )

    document.approved_by_user_id = actor_user_id
    if payload.remarks is not None:
        document.remarks = payload.remarks
    service._set_document_status_from_items(document)
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("SUPPLIER_RETURN",),
    )
