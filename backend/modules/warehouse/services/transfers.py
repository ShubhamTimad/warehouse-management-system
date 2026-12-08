from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from fastapi import HTTPException, status
from sqlalchemy import func, select

from core.permissions import validate_user_warehouse_access
from modules.errors import ConflictError
from modules.platform.imports.validation import normalize_code
from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    StorageUnit,
    WarehouseDocument,
    WarehouseDocumentItem,
    MaterialSerial,
    WarehouseLabel,
)
from modules.warehouse.schema import (
    BinTransferConfirmRequest,
    BinTransferCreateRequest,
    BinTransferExecuteRequest,
    BinTransferExecuteResult,
    BinTransferBatchExecuteRequest,
    BinTransferBatchExecuteResult,
    BinTransferBatchItemRequest,
    PlantTransferConfirmRequest,
    PlantTransferCreateRequest,
    StorageLocationTransferConfirmRequest,
    StorageLocationTransferCreateRequest,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


SAME_STORAGE_LOCATION_TRANSFER_MESSAGE = (
    "The source bin and destination bin belong to the same storage location. "
    "Please select a bin from a different storage location."
)

DIFFERENT_STORAGE_LOCATION_BIN_TRANSFER_MESSAGE = (
    "Bin-to-bin transfer must remain within the same storage location."
)


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _validate_user_plant_access(
    service: WarehouseOpsService,
    actor_user_id: int,
    plant_id: int | None,
) -> None:
    """
    Validates that the operating user is authorized to perform operations in the given plant.
    Superusers bypass plant restrictions.
    Non-superusers are restricted to their assigned OrgUnits (Plants).
    """
    if plant_id is None or actor_user_id <= 0:
        return
    user = service._db.get(User, actor_user_id)
    if not user or user.is_superuser:
        return
    allowed_plant_ids = {ou.id for ou in (user.org_units or [])}
    for role in (user.roles or []):
        for ou in (role.org_units or []):
            allowed_plant_ids.add(ou.id)
    if allowed_plant_ids and plant_id not in allowed_plant_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied: You do not have permission to operate in Plant ID {plant_id}.",
        )


def execute_bin_transfer(
    service: WarehouseOpsService,
    payload: BinTransferExecuteRequest,
    *,
    actor_user_id: int,
    record_document: bool = True,
) -> BinTransferExecuteResult:
    movement_code = payload.movement_code or "WMSD-311"
    movement_type = service._get_movement_type_by_code(movement_code)
    if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
        None,
        "TRANSFER",
    ):
        raise InvalidWarehouseOperationError(
            f"movement_code {movement_type.movement_code} is not valid for bin-to-bin transfer."
        )

    from_bin = service._get_bin_by_code(payload.from_bin_code)
    to_bin = service._get_bin_by_code(payload.to_bin_code)
    if from_bin.id == to_bin.id:
        raise InvalidWarehouseOperationError(
            "Source bin and destination bin must be different."
        )

    source_context = service._get_bin_context(from_bin.id)
    destination_context = service._get_bin_context(to_bin.id)
    _validate_user_plant_access(service, actor_user_id, source_context.plant.id)
    validate_user_warehouse_access(service._db, actor_user_id, source_context.warehouse.id)
    if source_context.plant.id != destination_context.plant.id:
        raise InvalidWarehouseOperationError(
            "Bin-to-bin transfer must remain within the same plant."
        )
    if source_context.warehouse.id != destination_context.warehouse.id:
        raise InvalidWarehouseOperationError(
            "Bin-to-bin transfer must remain within the same warehouse."
        )
    if source_context.storage_location.id != destination_context.storage_location.id:
        raise InvalidWarehouseOperationError(
            DIFFERENT_STORAGE_LOCATION_BIN_TRANSFER_MESSAGE
        )

    material = service._get_material_by_code(payload.material_code)
    batch = (
        service._get_material_batch_by_code(
            material_id=material.id,
            batch_code=payload.batch_code,
        )
        if payload.batch_code is not None
        else None
    )
    storage_unit = (
        service._get_storage_unit_by_no(payload.su_no)
        if payload.su_no is not None
        else None
    )
    if storage_unit is not None and storage_unit.current_bin_id not in (
        None,
        source_context.bin.id,
    ):
        raise InvalidWarehouseOperationError(
            f"Storage unit {storage_unit.su_no} is not currently located in source bin {source_context.bin.bin_code}."
        )

    resolved_batch_id = batch.id if batch is not None else None
    resolved_storage_unit_id = storage_unit.id if storage_unit is not None else None

    source_quant = service._resolve_bin_transfer_source_quant(
        source_bin_id=source_context.bin.id,
        warehouse_id=source_context.warehouse.id,
        material_id=material.id,
        batch_id=resolved_batch_id,
        storage_unit_id=resolved_storage_unit_id,
        quant_id=getattr(payload, "quant_id", None),
        requested_qty=payload.quantity,
    )
    if Decimal(source_quant.available_qty) < payload.quantity:
        raise ConflictError(
            "Source stock does not have enough available quantity for this transfer."
        )

    resolved_uom = payload.uom or source_quant.uom
    if normalize_code(source_quant.uom) != normalize_code(resolved_uom):
        raise InvalidWarehouseOperationError(
            f"Transfer UOM {resolved_uom} does not match source stock UOM {source_quant.uom}."
        )

    resolved_batch_id = batch.id if batch is not None else source_quant.batch_id
    resolved_storage_unit_id = (
        storage_unit.id if storage_unit is not None else source_quant.storage_unit_id
    )

    source_quant.available_qty = Decimal(source_quant.available_qty) - payload.quantity
    source_quant.last_inventory_date = date.today()

    destination_quant = service._get_or_create_quant(
        context=destination_context,
        material_id=material.id,
        batch_id=resolved_batch_id,
        storage_unit_id=resolved_storage_unit_id,
        supplier_id=source_quant.supplier_id,
        uom=resolved_uom,
    )
    destination_quant.available_qty = Decimal(destination_quant.available_qty) + payload.quantity
    destination_quant.last_inventory_date = date.today()

    posted_at = _utcnow()
    transaction_no = service._generate_number("WHTXN")
    remarks = payload.remarks or (
        f"Bin transfer {material.material_code} from {source_context.bin.bin_code} "
        f"to {destination_context.bin.bin_code}"
    )

    service._db.add(
        InventoryTransaction(
            transaction_no=transaction_no,
            movement_type_id=movement_type.id,
            transaction_type="BIN_TRANSFER",
            reference_document_type="BIN_TRANSFER",
            reference_document_no=transaction_no,
            reference_item_no="1",
            plant_id=source_context.plant.id,
            warehouse_id=source_context.warehouse.id,
            from_bin_id=source_context.bin.id,
            to_bin_id=destination_context.bin.id,
            from_storage_unit_id=resolved_storage_unit_id,
            to_storage_unit_id=resolved_storage_unit_id,
            material_id=material.id,
            batch_id=resolved_batch_id,
            quantity=payload.quantity,
            uom=resolved_uom,
            posting_date=posted_at,
            performed_by=actor_user_id,
            status="POSTED",
            remarks=remarks,
        )
    )

    if resolved_storage_unit_id is not None:
        storage_unit_row = service._db.get(StorageUnit, resolved_storage_unit_id)
        if storage_unit_row is not None:
            remaining_su_qty_in_source = service._db.scalar(
                select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).where(
                    InventoryQuant.storage_unit_id == resolved_storage_unit_id,
                    InventoryQuant.bin_id == source_context.bin.id,
                )
            )
            if Decimal(remaining_su_qty_in_source or 0) <= 0:
                storage_unit_row.current_bin_id = destination_context.bin.id
            storage_unit_row.warehouse_id = destination_context.warehouse.id
            storage_unit_row.status = "STORED"
            storage_unit_row.last_inventory_date = date.today()

    serials_to_update = set()
    if getattr(payload, "serial_numbers", None):
        for sn in payload.serial_numbers:
            if sn and str(sn).strip():
                serials_to_update.add(str(sn).strip())
    if getattr(payload, "serial_number", None):
        sn_clean = str(payload.serial_number).strip()
        if sn_clean:
            serials_to_update.add(sn_clean)

    for sn_clean in serials_to_update:
        ms_stmt = select(MaterialSerial).where(
            (MaterialSerial.serial_number == sn_clean) | (func.upper(MaterialSerial.serial_number) == sn_clean.upper())
        )
        mat_serial = service._db.scalar(ms_stmt)
        if mat_serial is not None:
            mat_serial.bin_id = destination_context.bin.id
            mat_serial.storage_location_id = destination_context.storage_location.id
            mat_serial.warehouse_id = destination_context.warehouse.id
            mat_serial.status = "STORED"
        else:
            # Auto-register unit serial location tracking if newly scanned
            new_ms = MaterialSerial(
                material_id=material.id,
                serial_number=sn_clean,
                batch_id=source_quant.batch_id,
                warehouse_id=destination_context.warehouse.id,
                storage_location_id=destination_context.storage_location.id,
                bin_id=destination_context.bin.id,
                status="STORED",
            )
            service._db.add(new_ms)
        
        _sync_label_bin_for_serial(
            service,
            sn_clean,
            bin_id=destination_context.bin.id,
        )

    service._db.flush()

    batch_code = source_quant.batch.batch_code if source_quant.batch is not None else None
    su_no_value = None
    if resolved_storage_unit_id is not None:
        su_row = service._db.get(StorageUnit, resolved_storage_unit_id)
        if su_row is not None:
            su_no_value = su_row.su_no

    result = BinTransferExecuteResult(
        transaction_no=transaction_no,
        from_bin_code=source_context.bin.bin_code,
        to_bin_code=destination_context.bin.bin_code,
        material_code=material.material_code,
        material_name=material.material_name,
        quantity=payload.quantity,
        uom=resolved_uom,
        batch_code=batch_code,
        su_no=su_no_value,
        warehouse_code=source_context.warehouse.warehouse_code,
        plant_code=source_context.plant.code,
        posted_at=posted_at,
    )

    if record_document:
        batch_payload = BinTransferBatchExecuteRequest(
            from_bin_code=payload.from_bin_code,
            to_bin_code=payload.to_bin_code,
            movement_code=payload.movement_code or "WMSD-311",
            remarks=payload.remarks or "Completed operation",
            items=[
                BinTransferBatchItemRequest(
                    material_code=payload.material_code,
                    quantity=payload.quantity,
                    uom=resolved_uom,
                    batch_code=payload.batch_code,
                    su_no=payload.su_no,
                    quant_id=payload.quant_id,
                    serial_number=payload.serial_number,
                    serial_numbers=payload.serial_numbers,
                )
            ],
        )
        _create_posted_bin_transfer_document(
            service,
            payload=batch_payload,
            results=[result],
            actor_user_id=actor_user_id,
        )
        service._db.commit()

    try:
        from core.redis_cache import invalidate_inventory_caches

        invalidate_inventory_caches()
    except Exception:
        pass
    return result


def execute_bin_transfer_batch(
    service: WarehouseOpsService,
    payload: BinTransferBatchExecuteRequest,
    *,
    actor_user_id: int,
) -> BinTransferBatchExecuteResult:
    results: list[BinTransferExecuteResult] = []
    with service._db.begin_nested():
        for item in payload.items:
            exec_req = BinTransferExecuteRequest(
                from_bin_code=item.from_bin_code or payload.from_bin_code,
                to_bin_code=payload.to_bin_code,
                material_code=item.material_code,
                quantity=item.quantity,
                uom=item.uom,
                batch_code=item.batch_code,
                su_no=item.su_no,
                quant_id=item.quant_id,
                serial_number=item.serial_number,
                serial_numbers=item.serial_numbers,
                movement_code=payload.movement_code or "WMSD-311",
                remarks=payload.remarks,
            )
            res = execute_bin_transfer(
                service,
                exec_req,
                actor_user_id=actor_user_id,
                record_document=False,
            )
            results.append(res)

        document = _create_posted_bin_transfer_document(
            service,
            payload=payload,
            results=results,
            actor_user_id=actor_user_id,
        )

    service._db.commit()

    return BinTransferBatchExecuteResult(
        total_transferred_items=len(results),
        from_bin_code=payload.from_bin_code,
        to_bin_code=payload.to_bin_code,
        document_no=document.document_no if document is not None else None,
        document_id=document.id if document is not None else None,
        transactions=results,
    )


def _create_posted_bin_transfer_document(
    service: WarehouseOpsService,
    *,
    payload: BinTransferBatchExecuteRequest,
    results: list[BinTransferExecuteResult],
    actor_user_id: int,
) -> WarehouseDocument | None:
    """Persist a posted BIN_TRANSFER document so execute/batch-execute rows appear in list APIs."""
    if not results:
        return None

    from_bin = service._get_bin_by_code(payload.from_bin_code)
    to_bin = service._get_bin_by_code(payload.to_bin_code)
    source_context = service._get_bin_context(from_bin.id)
    destination_context = service._get_bin_context(to_bin.id)
    movement_code = payload.movement_code or "WMSD-311"
    movement_type = service._get_movement_type_by_code(movement_code)

    document_no = service._generate_number("BTR")
    posting_date = date.today()
    document = WarehouseDocument(
        document_no=document_no,
        document_type="BIN_TRANSFER",
        status="POSTED",
        plant_id=source_context.plant.id,
        warehouse_id=source_context.warehouse.id,
        source_system="INTERNAL",
        posting_date=posting_date,
        document_date=posting_date,
        requested_by_user_id=actor_user_id,
        approved_by_user_id=actor_user_id,
        remarks=payload.remarks or "Completed operation",
        meta_json={
            "operation": "bin_to_bin_transfer",
            "from_bin_code": source_context.bin.bin_code,
            "from_bin_name": getattr(source_context.bin, "bin_name", None),
            "to_bin_code": destination_context.bin.bin_code,
            "to_bin_name": getattr(destination_context.bin, "bin_name", None),
            "source_storage_location_code": source_context.storage_location.storage_location_code,
            "destination_storage_location_code": destination_context.storage_location.storage_location_code,
            "created_via": "bin_transfer_batch_execute",
        },
    )
    service._db.add(document)
    service._db.flush()

    bin_context_cache: dict[str, object] = {
        source_context.bin.bin_code.strip().upper(): source_context,
    }
    for line_no, (item, result) in enumerate(zip(payload.items, results, strict=False), start=1):
        line_from_bin_code = (item.from_bin_code or payload.from_bin_code).strip().upper()
        line_source_ctx = bin_context_cache.get(line_from_bin_code)
        if line_source_ctx is None:
            line_from_bin = service._get_bin_by_code(line_from_bin_code)
            line_source_ctx = service._get_bin_context(line_from_bin.id)
            bin_context_cache[line_from_bin_code] = line_source_ctx
        material = service._get_material_by_code(item.material_code)
        batch = (
            service._get_material_batch_by_code(
                material_id=material.id,
                batch_code=item.batch_code or result.batch_code,
            )
            if (item.batch_code or result.batch_code)
            else None
        )
        storage_unit = (
            service._get_storage_unit_by_no(item.su_no or result.su_no)
            if (item.su_no or result.su_no)
            else None
        )
        qty = item.quantity
        uom = item.uom or result.uom
        service._db.add(
            WarehouseDocumentItem(
                document_id=document.id,
                line_no=line_no,
                material_id=material.id,
                batch_id=batch.id if batch is not None else None,
                storage_unit_id=storage_unit.id if storage_unit is not None else None,
                from_bin_id=line_source_ctx.bin.id,
                to_bin_id=destination_context.bin.id,
                from_plant_id=line_source_ctx.plant.id,
                to_plant_id=destination_context.plant.id,
                quantity=qty,
                open_quantity=Decimal("0"),
                processed_quantity=qty,
                uom=uom,
                movement_type_id=movement_type.id,
                status="COMPLETED",
                meta_json={
                    "created_via": "bin_transfer_batch_execute",
                    "transaction_no": result.transaction_no,
                    "from_bin_code": line_source_ctx.bin.bin_code,
                    "serial_number": item.serial_number,
                    "serial_numbers": _normalize_serial_set(item.serial_number, item.serial_numbers),
                },
            )
        )

    service._db.flush()
    return document


def create_bin_transfer_document(
    service: WarehouseOpsService,
    payload: BinTransferCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    movement_code = payload.movement_code or "WMSD-311"
    movement_type = service._get_movement_type_by_code(movement_code)
    if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
        None,
        "TRANSFER",
    ):
        raise InvalidWarehouseOperationError(
            f"movement_code {movement_type.movement_code} is not valid for bin-to-bin transfer."
        )

    document_no = payload.document_no or service._generate_number("BTR")
    existing = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing is not None:
        raise ConflictError("A bin transfer document with this number already exists.")

    requested_warehouse = (
        service._get_warehouse_by_code(payload.warehouse_code)
        if payload.warehouse_code is not None
        else None
    )
    posting_date = payload.posting_date or date.today()
    document_date = payload.document_date or posting_date

    document: WarehouseDocument | None = None
    document_plant_id: int | None = None
    document_warehouse_id: uuid.UUID | None = None

    for line_no, row in enumerate(payload.items, start=1):
        material = service._get_material_by_code(row.material_code)
        from_bin = service._get_bin_by_code(row.from_bin_code)
        to_bin = service._get_bin_by_code(row.to_bin_code)
        if from_bin.id == to_bin.id:
            raise InvalidWarehouseOperationError(
                "Source bin and destination bin must be different."
            )

        source_context = service._get_bin_context(from_bin.id)
        destination_context = service._get_bin_context(to_bin.id)
        _validate_user_plant_access(service, actor_user_id, source_context.plant.id)
        validate_user_warehouse_access(service._db, actor_user_id, source_context.warehouse.id)
        if source_context.plant.id != destination_context.plant.id:
            raise InvalidWarehouseOperationError(
                "Bin-to-bin transfer must remain within the same plant."
            )
        if source_context.warehouse.id != destination_context.warehouse.id:
            raise InvalidWarehouseOperationError(
                "Bin-to-bin transfer must remain within the same warehouse."
            )
        if source_context.storage_location.id != destination_context.storage_location.id:
            raise InvalidWarehouseOperationError(
                DIFFERENT_STORAGE_LOCATION_BIN_TRANSFER_MESSAGE
            )
        if requested_warehouse is not None and requested_warehouse.id != source_context.warehouse.id:
            raise InvalidWarehouseOperationError(
                "The selected bins do not belong to the provided warehouse_code."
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
        if storage_unit is not None and storage_unit.current_bin_id not in (
            None,
            source_context.bin.id,
        ):
            raise InvalidWarehouseOperationError(
                f"Storage unit {storage_unit.su_no} is not currently located in source bin {source_context.bin.bin_code}."
            )

        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=source_context.bin.id,
            warehouse_id=source_context.warehouse.id,
            material_id=material.id,
            batch_id=batch.id if batch is not None else None,
            storage_unit_id=storage_unit.id if storage_unit is not None else None,
        )
        if Decimal(source_quant.available_qty) < row.quantity:
            raise ConflictError(
                "Source stock does not have enough available quantity for this transfer line."
            )
        if normalize_code(source_quant.uom) != row.uom:
            raise InvalidWarehouseOperationError(
                f"Transfer line UOM {row.uom} does not match source stock UOM {source_quant.uom}."
            )

        resolved_batch_id = batch.id if batch is not None else source_quant.batch_id
        resolved_storage_unit_id = (
            storage_unit.id if storage_unit is not None else source_quant.storage_unit_id
        )

        if document is None:
            document = WarehouseDocument(
                document_no=document_no,
                document_type="BIN_TRANSFER",
                status="OPEN",
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                source_system="INTERNAL",
                external_reference_no=payload.external_reference_no,
                posting_date=posting_date,
                document_date=document_date,
                requested_by_user_id=actor_user_id,
                remarks=payload.remarks,
                meta_json={"operation": "bin_to_bin_transfer"},
            )
            service._db.add(document)
            document_plant_id = source_context.plant.id
            document_warehouse_id = source_context.warehouse.id
        elif (
            document_plant_id != source_context.plant.id
            or document_warehouse_id != source_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "All bin transfer items must belong to the same plant and warehouse."
            )

        service._db.add(
            WarehouseDocumentItem(
                document=document,
                line_no=line_no,
                material_id=material.id,
                batch_id=resolved_batch_id,
                storage_unit_id=resolved_storage_unit_id,
                from_bin_id=source_context.bin.id,
                to_bin_id=destination_context.bin.id,
                from_plant_id=source_context.plant.id,
                to_plant_id=destination_context.plant.id,
                quantity=row.quantity,
                open_quantity=row.quantity,
                processed_quantity=Decimal("0"),
                uom=row.uom,
                movement_type_id=movement_type.id,
                item_text=row.item_text,
                status="OPEN",
                meta_json={"created_via": "bin_transfer_api"},
            )
        )

    assert document is not None
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("BIN_TRANSFER",),
    )


def confirm_bin_transfer_document(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: BinTransferConfirmRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("BIN_TRANSFER",))
    _validate_user_plant_access(service, actor_user_id, document.plant_id)
    validate_user_warehouse_access(service._db, actor_user_id, document.warehouse_id)
    document_item_ids = {item.id for item in document.items}
    requested_item_ids = set(payload.item_ids)
    if requested_item_ids - document_item_ids:
        raise InvalidWarehouseOperationError(
            "One or more item_ids do not belong to the selected bin transfer document."
        )

    items = [
        item
        for item in sorted(document.items, key=lambda row: row.line_no)
        if not requested_item_ids or item.id in requested_item_ids
    ]
    if not items:
        raise InvalidWarehouseOperationError(
            "No matching bin transfer items were found for confirmation."
        )

    processed_any = False
    remarks = payload.remarks or "Bin-to-bin transfer confirmed"
    for item in items:
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0:
            continue
        if item.from_bin_id is None or item.to_bin_id is None:
            raise InvalidWarehouseOperationError(
                "Bin transfer item is missing source or destination bin information."
            )

        source_context = service._get_bin_context(item.from_bin_id)
        destination_context = service._get_bin_context(item.to_bin_id)
        if source_context.storage_location.id != destination_context.storage_location.id:
            raise InvalidWarehouseOperationError(
                DIFFERENT_STORAGE_LOCATION_BIN_TRANSFER_MESSAGE
            )
        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=item.from_bin_id,
            warehouse_id=source_context.warehouse.id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
        )
        if Decimal(source_quant.available_qty) < remaining_qty:
            raise ConflictError(
                "Source stock does not have enough available quantity to confirm this transfer."
            )

        source_quant.available_qty = Decimal(source_quant.available_qty) - remaining_qty
        source_quant.last_inventory_date = date.today()

        destination_quant = service._get_or_create_quant(
            context=destination_context,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            supplier_id=source_quant.supplier_id,
            uom=item.uom,
        )
        destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
        destination_quant.last_inventory_date = date.today()

        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=item.movement_type_id,
                transaction_type="BIN_TRANSFER_CONFIRM",
                reference_document_type=document.document_type,
                reference_document_no=document.document_no,
                reference_item_no=str(item.line_no),
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                from_bin_id=item.from_bin_id,
                to_bin_id=item.to_bin_id,
                from_storage_unit_id=item.storage_unit_id,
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
        processed_any = True

        if item.storage_unit_id is not None:
            storage_unit = service._db.get(StorageUnit, item.storage_unit_id)
            if storage_unit is not None:
                remaining_su_qty_in_source = service._db.scalar(
                    select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).where(
                        InventoryQuant.storage_unit_id == item.storage_unit_id,
                        InventoryQuant.bin_id == item.from_bin_id,
                    )
                )
                if Decimal(remaining_su_qty_in_source or 0) <= 0:
                    storage_unit.current_bin_id = item.to_bin_id
                storage_unit.warehouse_id = destination_context.warehouse.id
                storage_unit.status = "STORED"
                storage_unit.last_inventory_date = date.today()

    if not processed_any:
        raise InvalidWarehouseOperationError(
            "No open bin transfer items are available to confirm."
        )

    document.approved_by_user_id = actor_user_id
    if payload.remarks is not None:
        document.remarks = payload.remarks
    service._set_document_status_from_items(document)
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("BIN_TRANSFER",),
    )


def create_storage_location_transfer_document(
    service: WarehouseOpsService,
    payload: StorageLocationTransferCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    movement_code = payload.movement_code or "WMSD-311"
    movement_type = service._get_movement_type_by_code(movement_code)
    if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
        None,
        "TRANSFER",
    ):
        raise InvalidWarehouseOperationError(
            f"movement_code {movement_type.movement_code} is not valid for storage-location transfer."
        )

    document_no = payload.document_no or service._generate_number("SLT")
    existing = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing is not None:
        raise ConflictError(
            "A storage location transfer document with this number already exists."
        )

    requested_source_warehouse = (
        service._get_warehouse_by_code(payload.source_warehouse_code)
        if payload.source_warehouse_code is not None
        else None
    )
    requested_destination_warehouse = (
        service._get_warehouse_by_code(payload.destination_warehouse_code)
        if payload.destination_warehouse_code is not None
        else None
    )
    requested_source_storage_location_code = (
        normalize_code(payload.source_storage_location_code)
        if payload.source_storage_location_code is not None
        else None
    )
    requested_destination_storage_location_code = (
        normalize_code(payload.destination_storage_location_code)
        if payload.destination_storage_location_code is not None
        else None
    )
    posting_date = payload.posting_date or date.today()
    document_date = payload.document_date or posting_date

    document: WarehouseDocument | None = None
    source_plant_id: int | None = None
    source_warehouse_id: uuid.UUID | None = None
    source_storage_location_id: uuid.UUID | None = None
    destination_warehouse_id: uuid.UUID | None = None
    destination_storage_location_id: uuid.UUID | None = None

    for line_no, row in enumerate(payload.items, start=1):
        material = service._get_material_by_code(row.material_code)
        from_bin = service._get_bin_by_code(row.from_bin_code)
        to_bin = service._get_bin_by_code(row.to_bin_code)
        if from_bin.id == to_bin.id:
            raise InvalidWarehouseOperationError(
                "Source bin and destination bin must be different."
            )

        source_context = service._get_bin_context(from_bin.id)
        destination_context = service._get_bin_context(to_bin.id)
        _validate_user_plant_access(service, actor_user_id, source_context.plant.id)
        validate_user_warehouse_access(service._db, actor_user_id, source_context.warehouse.id)
        if source_context.plant.id != destination_context.plant.id:
            raise InvalidWarehouseOperationError(
                "Storage-location transfer must remain within the same plant."
            )
        if source_context.storage_location.id == destination_context.storage_location.id:
            raise InvalidWarehouseOperationError(SAME_STORAGE_LOCATION_TRANSFER_MESSAGE)
        if (
            requested_source_warehouse is not None
            and requested_source_warehouse.id != source_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "The selected source bin does not belong to the provided source_warehouse_code."
            )
        if (
            requested_destination_warehouse is not None
            and requested_destination_warehouse.id != destination_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "The selected destination bin does not belong to the provided destination_warehouse_code."
            )
        if (
            requested_source_storage_location_code is not None
            and requested_source_storage_location_code
            != source_context.storage_location.storage_location_code
        ):
            raise InvalidWarehouseOperationError(
                "The selected source bin does not belong to the provided source_storage_location_code."
            )
        if (
            requested_destination_storage_location_code is not None
            and requested_destination_storage_location_code
            != destination_context.storage_location.storage_location_code
        ):
            raise InvalidWarehouseOperationError(
                "The selected destination bin does not belong to the provided destination_storage_location_code."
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
        if storage_unit is not None and storage_unit.current_bin_id not in (
            None,
            source_context.bin.id,
        ):
            raise InvalidWarehouseOperationError(
                f"Storage unit {storage_unit.su_no} is not currently located in source bin {source_context.bin.bin_code}."
            )

        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=source_context.bin.id,
            warehouse_id=source_context.warehouse.id,
            material_id=material.id,
            batch_id=batch.id if batch is not None else None,
            storage_unit_id=storage_unit.id if storage_unit is not None else None,
        )
        if Decimal(source_quant.available_qty) < row.quantity:
            raise ConflictError(
                "Source stock does not have enough available quantity for this transfer line."
            )
        if normalize_code(source_quant.uom) != row.uom:
            raise InvalidWarehouseOperationError(
                f"Transfer line UOM {row.uom} does not match source stock UOM {source_quant.uom}."
            )

        resolved_batch_id = batch.id if batch is not None else source_quant.batch_id
        resolved_storage_unit_id = (
            storage_unit.id if storage_unit is not None else source_quant.storage_unit_id
        )

        if document is None:
            document = WarehouseDocument(
                document_no=document_no,
                document_type="STORAGE_LOCATION_TRANSFER",
                status="OPEN",
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                source_system="INTERNAL",
                external_reference_no=payload.external_reference_no,
                posting_date=posting_date,
                document_date=document_date,
                requested_by_user_id=actor_user_id,
                remarks=payload.remarks,
                meta_json={
                    "operation": "storage_location_to_storage_location_transfer",
                    "source_storage_location_code": source_context.storage_location.storage_location_code,
                    "source_storage_location_name": source_context.storage_location.storage_location_name,
                    "destination_storage_location_code": destination_context.storage_location.storage_location_code,
                    "destination_storage_location_name": destination_context.storage_location.storage_location_name,
                    "destination_warehouse_code": destination_context.warehouse.warehouse_code,
                    "destination_warehouse_name": destination_context.warehouse.warehouse_name,
                },
            )
            service._db.add(document)
            source_plant_id = source_context.plant.id
            source_warehouse_id = source_context.warehouse.id
            source_storage_location_id = source_context.storage_location.id
            destination_warehouse_id = destination_context.warehouse.id
            destination_storage_location_id = destination_context.storage_location.id
        elif (
            source_plant_id != source_context.plant.id
            or source_warehouse_id != source_context.warehouse.id
            or source_storage_location_id != source_context.storage_location.id
        ):
            raise InvalidWarehouseOperationError(
                "All storage location transfer items must belong to the same source plant, warehouse, and storage location."
            )
        elif (
            destination_warehouse_id != destination_context.warehouse.id
            or destination_storage_location_id != destination_context.storage_location.id
        ):
            raise InvalidWarehouseOperationError(
                "All storage location transfer items must belong to the same destination warehouse and storage location."
            )

        service._db.add(
            WarehouseDocumentItem(
                document=document,
                line_no=line_no,
                material_id=material.id,
                batch_id=resolved_batch_id,
                storage_unit_id=resolved_storage_unit_id,
                from_bin_id=source_context.bin.id,
                to_bin_id=destination_context.bin.id,
                from_plant_id=source_context.plant.id,
                to_plant_id=destination_context.plant.id,
                quantity=row.quantity,
                open_quantity=row.quantity,
                processed_quantity=Decimal("0"),
                uom=row.uom,
                movement_type_id=movement_type.id,
                item_text=row.item_text,
                status="OPEN",
                meta_json={
                    "created_via": "storage_location_transfer_api",
                    "source_storage_location_code": source_context.storage_location.storage_location_code,
                    "destination_storage_location_code": destination_context.storage_location.storage_location_code,
                    "destination_warehouse_code": destination_context.warehouse.warehouse_code,
                    "serial_number": getattr(row, "serial_number", None),
                    "serial_numbers": _normalize_serial_set(
                        getattr(row, "serial_number", None),
                        getattr(row, "serial_numbers", None),
                    ),
                },
            )
        )

    if document.meta_json is None:
        document.meta_json = {}
    document_serials = _normalize_serial_set(getattr(payload, "serial_numbers", None))
    if document_serials:
        document.meta_json = {**document.meta_json, "serial_numbers": document_serials}

    assert document is not None
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("STORAGE_LOCATION_TRANSFER",),
    )


def confirm_storage_location_transfer_document(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: StorageLocationTransferConfirmRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("STORAGE_LOCATION_TRANSFER",))
    _validate_user_plant_access(service, actor_user_id, document.plant_id)
    validate_user_warehouse_access(service._db, actor_user_id, document.warehouse_id)
    document_item_ids = {item.id for item in document.items}
    requested_item_ids = set(payload.item_ids)
    if requested_item_ids - document_item_ids:
        raise InvalidWarehouseOperationError(
            "One or more item_ids do not belong to the selected storage location transfer document."
        )

    items = [
        item
        for item in sorted(document.items, key=lambda row: row.line_no)
        if not requested_item_ids or item.id in requested_item_ids
    ]
    if not items:
        raise InvalidWarehouseOperationError(
            "No matching storage location transfer items were found for confirmation."
        )

    processed_any = False
    remarks = payload.remarks or "Storage-location transfer confirmed"
    for item in items:
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0:
            continue
        if item.from_bin_id is None or item.to_bin_id is None:
            raise InvalidWarehouseOperationError(
                "Storage location transfer item is missing source or destination bin information."
            )

        source_context = service._get_bin_context(item.from_bin_id)
        destination_context = service._get_bin_context(item.to_bin_id)
        if source_context.plant.id != destination_context.plant.id:
            raise InvalidWarehouseOperationError(
                "Storage location transfer confirmation requires source and destination bins in the same plant."
            )
        if source_context.storage_location.id == destination_context.storage_location.id:
            raise InvalidWarehouseOperationError(SAME_STORAGE_LOCATION_TRANSFER_MESSAGE)

        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=item.from_bin_id,
            warehouse_id=source_context.warehouse.id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
        )
        if Decimal(source_quant.available_qty) < remaining_qty:
            raise ConflictError(
                "Source stock does not have enough available quantity to confirm this storage location transfer."
            )

        source_quant.available_qty = Decimal(source_quant.available_qty) - remaining_qty
        source_quant.last_inventory_date = date.today()

        destination_quant = service._get_or_create_quant(
            context=destination_context,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            supplier_id=source_quant.supplier_id,
            uom=item.uom,
        )
        destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
        destination_quant.last_inventory_date = date.today()

        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=item.movement_type_id,
                transaction_type="STORAGE_LOC_TRANSFER_CONFIRM",
                reference_document_type=document.document_type,
                reference_document_no=document.document_no,
                reference_item_no=str(item.line_no),
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                from_bin_id=item.from_bin_id,
                to_bin_id=item.to_bin_id,
                from_storage_unit_id=item.storage_unit_id,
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

        item_meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        item_serials = _normalize_serial_set(
            item_meta.get("serial_numbers"),
            item_meta.get("serial_number"),
        )
        if item_serials:
            _mark_serials_received_to_bin(
                service,
                item_serials,
                destination_context=destination_context,
                material_id=item.material_id,
                batch_id=item.batch_id,
            )

        item.processed_quantity = Decimal(item.processed_quantity) + remaining_qty
        service._set_item_status_from_progress(item)
        processed_any = True

        if item.storage_unit_id is not None:
            storage_unit = service._db.get(StorageUnit, item.storage_unit_id)
            if storage_unit is not None:
                remaining_su_qty_in_source = service._db.scalar(
                    select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).where(
                        InventoryQuant.storage_unit_id == item.storage_unit_id,
                        InventoryQuant.bin_id == item.from_bin_id,
                    )
                )
                if Decimal(remaining_su_qty_in_source or 0) <= 0:
                    storage_unit.current_bin_id = item.to_bin_id
                storage_unit.warehouse_id = destination_context.warehouse.id
                storage_unit.status = "STORED"
                storage_unit.last_inventory_date = date.today()

    if not processed_any:
        raise InvalidWarehouseOperationError(
            "No open storage location transfer items are available to confirm."
        )

    document.approved_by_user_id = actor_user_id
    if payload.remarks is not None:
        document.remarks = payload.remarks
    doc_meta = document.meta_json if isinstance(document.meta_json, dict) else {}
    applied_on_items = {
        sn
        for row in document.items
        for sn in _normalize_serial_set(
            (row.meta_json or {}).get("serial_numbers") if isinstance(row.meta_json, dict) else None,
            (row.meta_json or {}).get("serial_number") if isinstance(row.meta_json, dict) else None,
        )
    }
    leftover_serials = [
        sn for sn in _normalize_serial_set(doc_meta.get("serial_numbers")) if sn not in applied_on_items
    ]
    if leftover_serials:
        dest_item = next((row for row in document.items if row.to_bin_id), None)
        if dest_item is not None and dest_item.to_bin_id is not None:
            _mark_serials_received_to_bin(
                service,
                leftover_serials,
                destination_context=service._get_bin_context(dest_item.to_bin_id),
                material_id=dest_item.material_id,
                batch_id=dest_item.batch_id,
            )
    service._set_document_status_from_items(document)
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("STORAGE_LOCATION_TRANSFER",),
    )


def _normalize_serial_set(*groups) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for group in groups:
        if not group:
            continue
        values = group if isinstance(group, (list, tuple, set)) else [group]
        for raw in values:
            sn = str(raw or "").strip().upper()
            if not sn or sn in seen:
                continue
            seen.add(sn)
            out.append(sn)
    return out


def _lookup_material_serial(service: WarehouseOpsService, serial_number: str) -> MaterialSerial | None:
    sn = serial_number.strip().upper()
    return service._db.scalar(
        select(MaterialSerial).where(func.upper(MaterialSerial.serial_number) == sn)
    )


def _sync_label_bin_for_serial(
    service: WarehouseOpsService,
    serial_number: str,
    *,
    bin_id: uuid.UUID | None,
) -> None:
    sn = serial_number.strip().upper()
    lbl_row = service._db.scalar(
        select(WarehouseLabel).where(func.upper(WarehouseLabel.label_no) == sn)
    )
    if lbl_row is None:
        for candidate in service._db.scalars(
            select(WarehouseLabel).where(WarehouseLabel.qr_payload.is_not(None)).limit(300)
        ):
            payload = candidate.qr_payload if isinstance(candidate.qr_payload, dict) else {}
            payload_sn = str(payload.get("serial_no") or payload.get("serial_number") or "").strip().upper()
            if payload_sn == sn:
                lbl_row = candidate
                break
    if lbl_row is not None:
        lbl_row.current_bin_id = bin_id


def _mark_serials_in_transit_from_bin(
    service: WarehouseOpsService,
    serial_numbers: list[str],
    *,
    source_bin_id: uuid.UUID,
    material_id: uuid.UUID | None = None,
) -> list[str]:
    """Remove serials from source bin at plant/WH transfer dispatch."""
    applied: list[str] = []
    for sn_clean in serial_numbers:
        mat_serial = _lookup_material_serial(service, sn_clean)
        if mat_serial is None:
            continue
        if material_id is not None and mat_serial.material_id != material_id:
            continue
        if mat_serial.bin_id is not None and mat_serial.bin_id != source_bin_id:
            raise InvalidWarehouseOperationError(
                f"Serial {sn_clean} is not in the source bin for this transfer line."
            )
        mat_serial.bin_id = None
        mat_serial.status = "IN_TRANSIT"
        _sync_label_bin_for_serial(service, sn_clean, bin_id=None)
        applied.append(sn_clean)
    return applied


def _mark_serials_received_to_bin(
    service: WarehouseOpsService,
    serial_numbers: list[str],
    *,
    destination_context,
    material_id: uuid.UUID | None = None,
    batch_id: uuid.UUID | None = None,
) -> None:
    """Place in-transit serials into destination bin on plant/WH transfer confirm."""
    for sn_clean in serial_numbers:
        mat_serial = _lookup_material_serial(service, sn_clean)
        if mat_serial is None:
            if material_id is None:
                continue
            mat_serial = MaterialSerial(
                material_id=material_id,
                serial_number=sn_clean,
                batch_id=batch_id,
                warehouse_id=destination_context.warehouse.id,
                storage_location_id=destination_context.storage_location.id,
                bin_id=destination_context.bin.id,
                status="STORED",
            )
            service._db.add(mat_serial)
        else:
            if material_id is not None and mat_serial.material_id != material_id:
                continue
            mat_serial.bin_id = destination_context.bin.id
            mat_serial.storage_location_id = destination_context.storage_location.id
            mat_serial.warehouse_id = destination_context.warehouse.id
            mat_serial.status = "STORED"
        _sync_label_bin_for_serial(
            service, sn_clean, bin_id=destination_context.bin.id
        )


def create_plant_transfer_document(
    service: WarehouseOpsService,
    payload: PlantTransferCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    movement_code = payload.movement_code or "WMSD-351"
    movement_type = service._get_movement_type_by_code(movement_code)
    if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
        None,
        "TRANSFER",
    ):
        raise InvalidWarehouseOperationError(
            f"movement_code {movement_type.movement_code} is not valid for plant-to-plant transfer."
        )

    document_no = payload.document_no or service._generate_number("PTR")
    existing = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing is not None:
        raise ConflictError("A plant transfer document with this number already exists.")

    requested_source_warehouse = (
        service._get_warehouse_by_code(payload.source_warehouse_code)
        if payload.source_warehouse_code is not None
        else None
    )
    requested_destination_warehouse = (
        service._get_warehouse_by_code(payload.destination_warehouse_code)
        if payload.destination_warehouse_code is not None
        else None
    )
    requested_destination_plant = (
        service._db.scalar(
            select(OrgUnit).where(
                OrgUnit.code == payload.destination_plant_code,
                OrgUnit.type == "PLANT",
            )
        )
        if payload.destination_plant_code is not None
        else None
    )
    posting_date = payload.posting_date or date.today()
    document_date = payload.document_date or posting_date

    document: WarehouseDocument | None = None
    source_plant_id: int | None = None
    source_warehouse_id: uuid.UUID | None = None
    destination_plant_id: int | None = None
    destination_warehouse_id: uuid.UUID | None = None
    pending_top_serials = set(_normalize_serial_set(payload.serial_numbers))
    document_serials: list[str] = []

    for line_no, row in enumerate(payload.items, start=1):
        material = service._get_material_by_code(row.material_code)
        from_bin = service._get_bin_by_code(row.from_bin_code)
        to_bin = service._get_bin_by_code(row.to_bin_code) if row.to_bin_code else None
        if to_bin is not None and from_bin.id == to_bin.id:
            raise InvalidWarehouseOperationError(
                "Source bin and destination bin must be different."
            )

        source_context = service._get_bin_context(from_bin.id)
        _validate_user_plant_access(service, actor_user_id, source_context.plant.id)
        validate_user_warehouse_access(service._db, actor_user_id, source_context.warehouse.id)
        destination_context = (
            service._get_bin_context(to_bin.id) if to_bin is not None else None
        )

        if (
            requested_source_warehouse is not None
            and requested_source_warehouse.id != source_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "The selected source bin does not belong to the provided source_warehouse_code."
            )
        if (
            destination_context is not None
            and requested_destination_warehouse is not None
            and requested_destination_warehouse.id != destination_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "The selected destination bin does not belong to the provided destination_warehouse_code."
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
        if storage_unit is not None and storage_unit.current_bin_id not in (
            None,
            source_context.bin.id,
        ):
            raise InvalidWarehouseOperationError(
                f"Storage unit {storage_unit.su_no} is not currently located in source bin {source_context.bin.bin_code}."
            )

        source_quant = service._resolve_bin_transfer_source_quant(
            source_bin_id=source_context.bin.id,
            warehouse_id=source_context.warehouse.id,
            material_id=material.id,
            batch_id=batch.id if batch is not None else None,
            storage_unit_id=storage_unit.id if storage_unit is not None else None,
        )
        if Decimal(source_quant.available_qty) < row.quantity:
            raise ConflictError(
                "Source stock does not have enough available quantity for this transfer line."
            )
        if normalize_code(source_quant.uom) != row.uom:
            raise InvalidWarehouseOperationError(
                f"Transfer line UOM {row.uom} does not match source stock UOM {source_quant.uom}."
            )

        resolved_batch_id = batch.id if batch is not None else source_quant.batch_id
        resolved_storage_unit_id = (
            storage_unit.id if storage_unit is not None else source_quant.storage_unit_id
        )

        # ── DISPATCH: immediately deduct available_qty from source bin ──────────
        # Stock moves to "in-transit" the moment the transfer order is created.
        # The destination quant is credited only when the receiver confirms receipt.
        source_quant.available_qty = Decimal(source_quant.available_qty) - row.quantity
        source_quant.last_inventory_date = date.today()

        # Claim top-level serials that belong to this material + source bin
        claimed_top: list[str] = []
        for sn in list(pending_top_serials):
            mat_serial = _lookup_material_serial(service, sn)
            if mat_serial is None:
                continue
            if mat_serial.material_id != material.id:
                continue
            if mat_serial.bin_id is not None and mat_serial.bin_id != source_context.bin.id:
                continue
            claimed_top.append(sn)
            pending_top_serials.discard(sn)

        item_serials = _normalize_serial_set(
            row.serial_number,
            row.serial_numbers,
            claimed_top,
        )
        for sn in item_serials:
            if _lookup_material_serial(service, sn) is None:
                raise InvalidWarehouseOperationError(
                    f"Serial {sn} was not found in material serial master."
                )
        applied_serials = _mark_serials_in_transit_from_bin(
            service,
            item_serials,
            source_bin_id=source_context.bin.id,
            material_id=material.id,
        )
        document_serials.extend(applied_serials)

        # Record the outbound leg as an inventory transaction so the movement history
        # in the source bin stock view shows the dispatch event immediately.
        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=movement_type.id,
                transaction_type="WAREHOUSE_TRANSFER_DISPATCH",
                reference_document_type="PLANT_TRANSFER",
                reference_document_no=document_no,
                reference_item_no=str(line_no),
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                from_bin_id=source_context.bin.id,
                to_bin_id=None,
                from_storage_unit_id=resolved_storage_unit_id,
                to_storage_unit_id=None,
                material_id=material.id,
                batch_id=resolved_batch_id,
                quantity=row.quantity,
                uom=row.uom,
                posting_date=_utcnow(),
                performed_by=actor_user_id,
                status="POSTED",
                remarks=f"Dispatched to warehouse transfer {document_no}",
            )
        )
        # ────────────────────────────────────────────────────────────────────────

        target_wh = (
            destination_context.warehouse
            if destination_context is not None
            else requested_destination_warehouse
        )
        target_plant = (
            destination_context.plant
            if destination_context is not None
            else requested_destination_plant
            or getattr(target_wh, "plant", None)
            or source_context.plant
        )

        is_inter_plant = bool(
            requested_destination_plant
            or (target_plant and target_plant.id != source_context.plant.id)
        )
        operation_type = "plant_transfer" if is_inter_plant else "warehouse_transfer"

        if document is None:
            document = WarehouseDocument(
                document_no=document_no,
                document_type="PLANT_TRANSFER",
                status="OPEN",
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                source_system="INTERNAL",
                external_reference_no=payload.external_reference_no,
                posting_date=posting_date,
                document_date=document_date,
                requested_by_user_id=actor_user_id,
                remarks=payload.remarks,
                meta_json={
                    "operation": operation_type,
                    "transfer_type": "PLANT" if is_inter_plant else "WAREHOUSE",
                    "destination_plant_code": target_plant.code if target_plant else source_context.plant.code,
                    "destination_plant_name": target_plant.name if target_plant else source_context.plant.name,
                    "destination_warehouse_code": target_wh.warehouse_code if target_wh else None,
                    "destination_warehouse_name": target_wh.warehouse_name if target_wh else None,
                },
            )
            service._db.add(document)
            source_plant_id = source_context.plant.id
            source_warehouse_id = source_context.warehouse.id
            destination_plant_id = target_plant.id if target_plant else None
            destination_warehouse_id = target_wh.id if target_wh else None
        elif (
            source_plant_id != source_context.plant.id
            or source_warehouse_id != source_context.warehouse.id
        ):
            raise InvalidWarehouseOperationError(
                "All transfer items must belong to the same source plant and warehouse."
            )
        elif destination_warehouse_id and target_wh and destination_warehouse_id != target_wh.id:
            raise InvalidWarehouseOperationError(
                "All transfer items must belong to the same destination warehouse."
            )

        service._db.add(
            WarehouseDocumentItem(
                document=document,
                line_no=line_no,
                material_id=material.id,
                batch_id=resolved_batch_id,
                storage_unit_id=resolved_storage_unit_id,
                from_bin_id=source_context.bin.id,
                to_bin_id=to_bin.id if to_bin is not None else None,
                from_plant_id=source_context.plant.id,
                to_plant_id=target_plant.id if target_plant else source_context.plant.id,
                quantity=row.quantity,
                open_quantity=row.quantity,
                processed_quantity=Decimal("0"),
                uom=row.uom,
                movement_type_id=movement_type.id,
                item_text=row.item_text,
                status="OPEN",
                meta_json={
                    "created_via": "plant_transfer_api",
                    "destination_warehouse_code": target_wh.warehouse_code if target_wh else None,
                    "serial_numbers": applied_serials,
                },
            )
        )

    assert document is not None

    if pending_top_serials:
        raise InvalidWarehouseOperationError(
            "Serial(s) could not be matched to transfer materials/source bins: "
            + ", ".join(sorted(pending_top_serials))
        )

    if document_serials:
        meta = dict(document.meta_json or {})
        meta["serial_numbers"] = _normalize_serial_set(document_serials)
        document.meta_json = meta

    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("PLANT_TRANSFER",),
    )


def confirm_plant_transfer_document(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: PlantTransferConfirmRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("PLANT_TRANSFER",))
    document_item_ids = {item.id for item in document.items}
    requested_item_ids = set(payload.item_ids)
    if requested_item_ids - document_item_ids:
        raise InvalidWarehouseOperationError(
            "One or more item_ids do not belong to the selected plant transfer document."
        )

    items = [
        item
        for item in sorted(document.items, key=lambda row: row.line_no)
        if not requested_item_ids or item.id in requested_item_ids
    ]
    if not items:
        raise InvalidWarehouseOperationError(
            "No matching plant transfer items were found for confirmation."
        )

    dest_bin_override = None
    if payload.to_bin_code:
        dest_bin_override = service._get_bin_by_code(payload.to_bin_code)

    processed_any = False
    remarks = payload.remarks or "Transfer confirmed"
    for item in items:
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0:
            continue
        target_to_bin_id = item.to_bin_id or (dest_bin_override.id if dest_bin_override else None)
        if item.from_bin_id is None or target_to_bin_id is None:
            raise InvalidWarehouseOperationError(
                "Transfer item is missing source or destination bin information."
            )

        source_context = service._get_bin_context(item.from_bin_id)
        destination_context = service._get_bin_context(target_to_bin_id)
        _validate_user_plant_access(service, actor_user_id, destination_context.plant.id)
        validate_user_warehouse_access(service._db, actor_user_id, destination_context.warehouse.id)

        source_quant = service._resolve_bin_transfer_source_quant(
            include_empty=True,
            source_bin_id=item.from_bin_id,
            warehouse_id=source_context.warehouse.id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
        )

        # Stock was already deducted from source_quant at dispatch time.
        # On confirm/receipt we only credit the destination bin.
        destination_quant = service._get_or_create_quant(
            context=destination_context,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            supplier_id=source_quant.supplier_id,
            uom=item.uom,
        )
        destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
        destination_quant.last_inventory_date = date.today()

        item_meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        item_serials = _normalize_serial_set(item_meta.get("serial_numbers"))
        if not item_serials:
            doc_meta = document.meta_json if isinstance(document.meta_json, dict) else {}
            # Fallback: document-level serials that match this material
            for sn in _normalize_serial_set(doc_meta.get("serial_numbers")):
                mat_serial = _lookup_material_serial(service, sn)
                if mat_serial is not None and mat_serial.material_id == item.material_id:
                    item_serials.append(sn)
        if item_serials:
            _mark_serials_received_to_bin(
                service,
                item_serials,
                destination_context=destination_context,
                material_id=item.material_id,
                batch_id=item.batch_id,
            )
            # Persist destination bin on the line when confirmed via override
            if item.to_bin_id is None:
                item.to_bin_id = destination_context.bin.id

        service._db.add(
            InventoryTransaction(
                transaction_no=service._generate_number("WHTXN"),
                movement_type_id=item.movement_type_id,
                transaction_type="PLANT_TRANSFER_CONFIRM",
                reference_document_type=document.document_type,
                reference_document_no=document.document_no,
                reference_item_no=str(item.line_no),
                plant_id=source_context.plant.id,
                warehouse_id=source_context.warehouse.id,
                from_bin_id=item.from_bin_id,
                to_bin_id=destination_context.bin.id,
                from_storage_unit_id=item.storage_unit_id,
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
        processed_any = True

        if item.storage_unit_id is not None:
            storage_unit = service._db.get(StorageUnit, item.storage_unit_id)
            if storage_unit is not None:
                remaining_su_qty_in_source = service._db.scalar(
                    select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).where(
                        InventoryQuant.storage_unit_id == item.storage_unit_id,
                        InventoryQuant.bin_id == item.from_bin_id,
                    )
                )
                if Decimal(remaining_su_qty_in_source or 0) <= 0:
                    storage_unit.current_bin_id = item.to_bin_id
                storage_unit.warehouse_id = destination_context.warehouse.id
                storage_unit.status = "STORED"
                storage_unit.last_inventory_date = date.today()

    if not processed_any:
        raise InvalidWarehouseOperationError(
            "No open plant transfer items are available to confirm."
        )

    document.approved_by_user_id = actor_user_id
    if payload.remarks is not None:
        document.remarks = payload.remarks
    service._set_document_status_from_items(document)
    service._db.commit()
    return service.get_document_public(
        document.id,
        allowed_types=("PLANT_TRANSFER",),
    )
