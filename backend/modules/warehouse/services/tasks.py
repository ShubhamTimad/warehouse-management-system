from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import case, delete, func, or_, select
from sqlalchemy.orm import joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseTask,
    WarehouseTaskScan,
    WarehouseLabel,
    MaterialSerial,
)
from modules.warehouse.orders.sync import apply_issue_pick_to_order
from modules.warehouse.reservations.sync import apply_issue_pick_to_reservation
from modules.warehouse.schema import (
    MatchedEntityPublic,
    PutawayDocumentSummaryPublic,
    WarehouseTaskPublic,
)
from modules.warehouse.service import (
    ISSUE_DOCUMENT_TYPES,
    PUTAWAY_DOCUMENT_TYPES,
    InvalidWarehouseOperationError,
    _utcnow,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def list_putaway_summary(
    service: WarehouseOpsService,
    *,
    search: str | None = None,
    status_filter: str | None = None,
    material_code: str | None = None,
    supplier_code: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    sort_by: str | None = None,
    sort_order: str | None = None,
    offset: int = 0,
    limit: int = 30,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> list[PutawayDocumentSummaryPublic]:
    if permitted_warehouse_ids is not None and len(permitted_warehouse_ids) == 0:
        return []

    active_item_ids = select(WarehouseLabel.document_item_id).where(
        WarehouseLabel.document_item_id.is_not(None),
        WarehouseLabel.status == "ACTIVE",
    )
    in_progress_flag = func.max(
        case(
            (
                or_(
                    WarehouseTask.status == "IN_PROGRESS",
                    WarehouseTask.confirmed_qty > 0,
                ),
                1,
            ),
            else_=0,
        )
    )
    stmt = (
        select(
            WarehouseDocument.id.label("document_id"),
            WarehouseDocument.document_no.label("document_no"),
            WarehouseDocument.created_at.label("created_at"),
            Supplier.supplier_code.label("supplier_code"),
            Supplier.supplier_name.label("supplier_name"),
            func.count(WarehouseTask.id).label("line_count"),
            in_progress_flag.label("in_progress_flag"),
        )
        .join(WarehouseDocument, WarehouseDocument.id == WarehouseTask.document_id)
        .outerjoin(Supplier, Supplier.id == WarehouseDocument.supplier_id)
        .outerjoin(Material, Material.id == WarehouseTask.material_id)
        .where(
            WarehouseTask.task_type == "PUTAWAY",
            WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
            WarehouseTask.planned_qty > WarehouseTask.confirmed_qty,
            WarehouseTask.document_item_id.in_(active_item_ids),
        )
    )
    if permitted_warehouse_ids is not None:
        stmt = stmt.where(WarehouseTask.warehouse_id.in_(permitted_warehouse_ids))
    if status_filter and status_filter.strip().lower() not in {"all", ""}:
        stmt = stmt.where(WarehouseTask.status == status_filter.strip().upper())
    if material_code and material_code.strip():
        stmt = stmt.where(Material.material_code == material_code.strip().upper())
    if supplier_code and supplier_code.strip():
        stmt = stmt.where(Supplier.supplier_code == supplier_code.strip().upper())
    doc_date_expr = func.coalesce(
        WarehouseDocument.posting_date,
        WarehouseDocument.document_date,
        func.date(WarehouseDocument.created_at),
    )
    if date_from is not None:
        stmt = stmt.where(doc_date_expr >= date_from)
    if date_to is not None:
        stmt = stmt.where(doc_date_expr <= date_to)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                WarehouseDocument.document_no.ilike(term),
                Supplier.supplier_code.ilike(term),
                Supplier.supplier_name.ilike(term),
                Material.material_code.ilike(term),
                Material.material_name.ilike(term),
            )
        )

    stmt = stmt.group_by(
        WarehouseDocument.id,
        WarehouseDocument.document_no,
        WarehouseDocument.created_at,
        Supplier.supplier_code,
        Supplier.supplier_name,
    )

    is_desc = (sort_order or "").strip().lower() == "desc"
    sort_key = (sort_by or "").strip().lower()
    if sort_key in {"gr_no", "document_no"}:
        order_col = WarehouseDocument.document_no.desc() if is_desc else WarehouseDocument.document_no.asc()
        stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
    elif sort_key == "supplier":
        order_col = Supplier.supplier_code.desc() if is_desc else Supplier.supplier_code.asc()
        stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
    elif sort_key == "material":
        order_col = func.min(Material.material_code).desc() if is_desc else func.min(Material.material_code).asc()
        stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
    else:
        stmt = stmt.order_by(WarehouseDocument.created_at.desc())

    rows = service._db.execute(stmt.offset(offset).limit(limit)).all()
    return [
        PutawayDocumentSummaryPublic(
            document_id=row.document_id,
            document_no=row.document_no,
            status="IN_PROGRESS" if int(row.in_progress_flag or 0) > 0 else "OPEN",
            supplier_code=row.supplier_code,
            supplier_name=row.supplier_name,
            line_count=int(row.line_count),
            created_at=row.created_at,
        )
        for row in rows
    ]


def list_putaway_tasks_by_document(
    service: WarehouseOpsService,
    *,
    document_id: uuid.UUID,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> list[WarehouseTaskPublic]:
    if permitted_warehouse_ids is not None and len(permitted_warehouse_ids) == 0:
        return []

    active_item_ids = select(WarehouseLabel.document_item_id).where(
        WarehouseLabel.document_id == document_id,
        WarehouseLabel.document_item_id.is_not(None),
        WarehouseLabel.status == "ACTIVE",
    )
    stmt = (
        select(WarehouseTask)
        .options(
            joinedload(WarehouseTask.document).joinedload(WarehouseDocument.supplier),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.material),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.batch),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.storage_unit),
            joinedload(WarehouseTask.warehouse),
            joinedload(WarehouseTask.from_bin),
            joinedload(WarehouseTask.to_bin),
            joinedload(WarehouseTask.material),
            joinedload(WarehouseTask.batch),
            joinedload(WarehouseTask.storage_unit),
            selectinload(WarehouseTask.scans),
        )
        .where(
            WarehouseTask.task_type == "PUTAWAY",
            WarehouseTask.document_id == document_id,
            WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
            WarehouseTask.planned_qty > WarehouseTask.confirmed_qty,
            WarehouseTask.document_item_id.in_(active_item_ids),
        )
        .order_by(WarehouseTask.created_at.asc())
    )
    if permitted_warehouse_ids is not None:
        stmt = stmt.where(WarehouseTask.warehouse_id.in_(permitted_warehouse_ids))
    task_rows = service._db.scalars(stmt).all()
    return [
        service._serialize_task(
            task,
            scans=sorted(
                (scan for scan in (task.scans or []) if scan.is_valid),
                key=lambda scan: scan.scanned_at,
            ),
        )
        for task in task_rows
    ]


def sync_putaway_tasks(
    service: WarehouseOpsService,
    *,
    assigned_to_user_id: int | None = None,
    offset: int = 0,
    limit: int = 500,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
    printed_only: bool = False,
) -> list[WarehouseTaskPublic]:
    if permitted_warehouse_ids is not None and len(permitted_warehouse_ids) == 0:
        return []

    if offset == 0:
        doc_stmt = (
            select(WarehouseDocument)
            .options(
                joinedload(WarehouseDocument.warehouse),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.material),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.batch),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.storage_unit),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.from_bin),
            )
            .where(
                WarehouseDocument.document_type.in_(PUTAWAY_DOCUMENT_TYPES),
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
            )
            .order_by(WarehouseDocument.created_at.desc())
            .limit(limit)
        )
        if permitted_warehouse_ids is not None:
            doc_stmt = doc_stmt.where(WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
        documents = service._db.scalars(doc_stmt).all()

        changed = False
        for document in documents:
            for item in document.items:
                if item.status not in {"OPEN", "IN_PROGRESS"}:
                    continue
                task = service._ensure_putaway_task(
                    document=document,
                    item=item,
                    assigned_to_user_id=assigned_to_user_id,
                )
                if task is not None:
                    changed = True

        if changed:
            service._db.commit()

    stmt = (
        select(WarehouseTask)
        .options(
            joinedload(WarehouseTask.document).joinedload(WarehouseDocument.supplier),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.material),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.batch),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.storage_unit),
            joinedload(WarehouseTask.warehouse),
            joinedload(WarehouseTask.from_bin),
            joinedload(WarehouseTask.to_bin),
            joinedload(WarehouseTask.material),
            joinedload(WarehouseTask.batch),
            joinedload(WarehouseTask.storage_unit),
            selectinload(WarehouseTask.scans),
        )
        .where(WarehouseTask.task_type == "PUTAWAY")
        .order_by(WarehouseTask.created_at.desc())
    )
    if permitted_warehouse_ids is not None:
        stmt = stmt.where(WarehouseTask.warehouse_id.in_(permitted_warehouse_ids))
    if printed_only:
        active_item_ids = select(WarehouseLabel.document_item_id).where(
            WarehouseLabel.document_item_id.is_not(None),
            WarehouseLabel.status == "ACTIVE",
        )
        stmt = stmt.where(
            WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
            WarehouseTask.planned_qty > WarehouseTask.confirmed_qty,
            WarehouseTask.document_item_id.in_(active_item_ids),
        )
    stmt = stmt.offset(offset).limit(limit)
    tasks = service._db.scalars(stmt).all()
    doc_ids = {task.document_id for task in tasks if task.document_id is not None}
    total_items_by_doc: dict[uuid.UUID, int] = {}
    if doc_ids:
        count_rows = service._db.execute(
            select(WarehouseDocumentItem.document_id, func.count(WarehouseDocumentItem.id))
            .where(WarehouseDocumentItem.document_id.in_(doc_ids))
            .group_by(WarehouseDocumentItem.document_id)
        ).all()
        total_items_by_doc = {doc_id: int(count) for doc_id, count in count_rows}
    return [
        service._serialize_task(
            task,
            total_items=total_items_by_doc.get(task.document_id) if task.document_id else None,
            scans=sorted(
                (scan for scan in (task.scans or []) if scan.is_valid),
                key=lambda scan: scan.scanned_at,
            ),
        )
        for task in tasks
    ]


def create_issue_tasks(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    assigned_to_user_id: int | None = None,
    priority: str = "MEDIUM",
    due_at: datetime | None = None,
) -> list[WarehouseTaskPublic]:
    document = service._get_document_by_types(document_id, ISSUE_DOCUMENT_TYPES)
    active_task_item_ids = set(
        service._db.scalars(
            select(WarehouseTask.document_item_id).where(
                WarehouseTask.document_id == document.id,
                WarehouseTask.task_type == "PICK",
                WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
                WarehouseTask.document_item_id.is_not(None),
            )
        ).all()
    )

    created_tasks: list[WarehouseTask] = []
    for item in sorted(document.items, key=lambda row: row.line_no):
        remaining_qty = service._remaining_document_quantity(item)
        if remaining_qty <= 0 or item.id in active_task_item_ids:
            continue
        task = WarehouseTask(
            task_no=service._generate_number("WHTASK"),
            task_type="PICK",
            status="OPEN",
            document_id=document.id,
            document_item_id=item.id,
            warehouse_id=document.warehouse_id,
            from_bin_id=item.from_bin_id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            planned_qty=remaining_qty,
            confirmed_qty=Decimal("0"),
            uom=item.uom,
            assigned_to_user_id=assigned_to_user_id,
            priority=priority,
            due_at=due_at,
        )
        service._db.add(task)
        service._db.flush()
        created_tasks.append(task)

    if created_tasks:
        service._db.commit()

    open_tasks = service._db.scalars(
        select(WarehouseTask)
        .options(
            joinedload(WarehouseTask.document),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.material),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.batch),
            joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.storage_unit),
            joinedload(WarehouseTask.warehouse),
            joinedload(WarehouseTask.from_bin),
            joinedload(WarehouseTask.to_bin),
            joinedload(WarehouseTask.material),
            joinedload(WarehouseTask.batch),
            joinedload(WarehouseTask.storage_unit),
        )
        .where(
            WarehouseTask.document_id == document.id,
            WarehouseTask.task_type == "PICK",
            WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
        )
        .order_by(WarehouseTask.created_at.asc())
    ).unique().all()
    if not open_tasks:
        raise InvalidWarehouseOperationError(
            "No open issue lines are available to generate pick tasks."
        )
    return [service._serialize_task(task) for task in open_tasks]


def scan_task(
    service: WarehouseOpsService,
    *,
    task_id: uuid.UUID,
    scan_type: str,
    scan_value: str,
    actor_user_id: int,
) -> tuple[bool, MatchedEntityPublic | None, str, WarehouseTaskPublic]:
    from modules.warehouse.services.code_generation import _parse_scan_value

    # Skip loading historical scans here — serialize queries them directly when needed.
    task = service._get_task(task_id, load_scans=False)
    normalized_type = scan_type.strip().upper()
    
    parsed_type, parsed_code = _parse_scan_value(scan_value)
    if parsed_code is not None:
        normalized_value = parsed_code.strip()
        if parsed_type == "SERIAL" and normalized_type in {"MATERIAL_QR", "SERIAL_QR"}:
            normalized_type = "SERIAL_QR"
        elif parsed_type == "MATERIAL" and normalized_type == "MATERIAL_QR":
            normalized_type = "MATERIAL_QR"
        elif parsed_type == "BIN" and normalized_type == "BIN":
            normalized_type = "BIN"
    else:
        normalized_value = scan_value.strip()

    is_valid = False
    matched: MatchedEntityPublic | None = None
    message = "No matching entity found"

    if normalized_type == "SU":
        stmt = select(StorageUnit).where(StorageUnit.su_no == normalized_value.upper())
        storage_unit = service._db.scalar(stmt)
        if storage_unit is not None:
            is_valid = True
            matched = MatchedEntityPublic(
                type="storage_unit",
                id=str(storage_unit.id),
                code=storage_unit.su_no,
                description=storage_unit.status,
            )
    elif normalized_type == "BIN":
        # Single query with warehouse id — avoid lazy-loading storage_location.
        bin_row = service._db.execute(
            select(Bin, StorageLocation.warehouse_id)
            .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
            .where(Bin.bin_code == normalized_value.upper())
        ).first()
        if bin_row is not None:
            bin_, bin_warehouse_id = bin_row
            if task.task_type == "PUTAWAY" and task.warehouse_id is not None:
                if bin_warehouse_id != task.warehouse_id:
                    message = "Destination bin must belong to the same warehouse as the selected GR."
                else:
                    is_valid = True
            else:
                is_valid = True
            if is_valid:
                matched = MatchedEntityPublic(
                    type="bin",
                    id=str(bin_.id),
                    code=bin_.bin_code,
                    description=bin_.bin_name,
                )
    elif normalized_type == "MATERIAL":
        stmt = select(Material).where(Material.material_code == normalized_value.upper())
        material = service._db.scalar(stmt)
        if material is not None:
            is_valid = True
            matched = MatchedEntityPublic(
                type="material",
                id=str(material.id),
                code=material.material_code,
                description=material.material_name,
            )
    elif normalized_type == "DOCUMENT":
        stmt = select(WarehouseDocument).where(WarehouseDocument.document_no == normalized_value.upper())
        document = service._db.scalar(stmt)
        if document is not None:
            is_valid = True
            matched = MatchedEntityPublic(
                type="warehouse_document",
                id=str(document.id),
                code=document.document_no,
                description=document.document_type,
            )
    elif normalized_type == "MATERIAL_QR":
        is_valid, matched, message = service._validate_putaway_material_scan(task, normalized_value)
    elif normalized_type == "SERIAL_QR":
        is_valid, matched, message = service._validate_putaway_serial_scan(task, normalized_value)

    if matched is not None and normalized_type in {"SU", "BIN", "MATERIAL", "DOCUMENT"}:
        message = f"{matched.type.replace('_', ' ').title()} validated"

    if normalized_type == "MATERIAL_QR":
        service._db.execute(
            delete(WarehouseTaskScan).where(
                WarehouseTaskScan.task_id == task.id,
                WarehouseTaskScan.scan_type == "MATERIAL_QR",
            )
        )
    elif normalized_type == "BIN" and task.task_type == "PUTAWAY":
        service._db.execute(
            delete(WarehouseTaskScan).where(
                WarehouseTaskScan.task_id == task.id,
                WarehouseTaskScan.scan_type == "BIN",
            )
        )

    scan = WarehouseTaskScan(
        task_id=task.id,
        scan_type=normalized_type,
        scan_value=normalized_value,
        is_valid=is_valid,
        message=message,
        scanned_by_user_id=actor_user_id,
    )
    service._db.add(scan)
    # Flush so scan summary can see this row without a second full task reload.
    service._db.flush()
    serialized = service._serialize_task(task)
    service._db.commit()
    return is_valid, matched, message, serialized


def unscan_task_serial(
    service: WarehouseOpsService,
    *,
    task_id: uuid.UUID,
    serial_code: str,
    actor_user_id: int,
) -> tuple[bool, str, WarehouseTaskPublic]:
    from modules.warehouse.services.code_generation import _parse_scan_value

    task = service._get_task(task_id)
    target_code = serial_code.strip().upper()

    scans_to_delete = []
    for scan in task.scans:
        if not scan.is_valid:
            continue
        raw_upper = scan.scan_value.strip().upper()
        parsed_type, parsed_code = _parse_scan_value(scan.scan_value)
        clean_code = (parsed_code or scan.scan_value).strip().upper()
        if clean_code == target_code or raw_upper == target_code or target_code in raw_upper:
            scans_to_delete.append(scan)

    if not scans_to_delete:
        return False, f"Serial '{serial_code}' was not found in task scan history.", service._serialize_task(task)

    for scan in scans_to_delete:
        service._db.delete(scan)

    service._db.commit()
    updated_task = service._get_task(task_id)
    return True, f"Serial '{target_code}' removed.", service._serialize_task(updated_task)


def confirm_putaway_task(
    service: WarehouseOpsService,
    *,
    task_id: uuid.UUID,
    destination_bin_id: uuid.UUID,
    storage_unit_id: uuid.UUID | None,
    confirmed_qty: Decimal,
    actor_user_id: int,
) -> WarehouseTaskPublic:
    task = service._get_task(task_id)
    if task.task_type != "PUTAWAY":
        raise InvalidWarehouseOperationError("Only PUTAWAY tasks can be confirmed through this endpoint.")

    destination = service._get_bin_context(destination_bin_id)
    item = task.document_item
    material = task.material or (item.material if item else None)
    material_id = task.material_id or (item.material_id if item else None)
    if material_id is None:
        raise InvalidWarehouseOperationError("Task is missing material context.")
    if task.warehouse_id is not None and destination.warehouse.id != task.warehouse_id:
        raise InvalidWarehouseOperationError(
            "PutAway destination bin must belong to the same warehouse as the selected GR line."
        )

    valid_material_scans, valid_serial_scans, valid_bin_scans = service._get_task_scan_summary(task)
    if destination.bin.bin_code.upper() not in valid_bin_scans:
        raise InvalidWarehouseOperationError("Validate the destination bin before confirming PutAway.")

    is_serial_managed = bool(material.is_serial_managed) if material is not None else False
    if is_serial_managed:
        if confirmed_qty != confirmed_qty.to_integral_value():
            raise InvalidWarehouseOperationError(
                "Serial-managed PutAway must be confirmed in whole-number quantities."
            )
        scanned_total_required = service._get_putaway_required_scan_count(task)
        if scanned_total_required is None:
            raise InvalidWarehouseOperationError(
                "Serial-managed PutAway requires a whole-number GR quantity."
            )
        if len(valid_serial_scans) < int(confirmed_qty):
            raise InvalidWarehouseOperationError(
                "Scan each serial QR one by one before confirming the selected PutAway quantity."
            )
    elif len(valid_material_scans) < 1:
        raise InvalidWarehouseOperationError(
            "Scan the material or batch QR before confirming PutAway."
        )

    batch_id = task.batch_id or (item.batch_id if item else None)
    target_storage_unit_id = storage_unit_id or task.storage_unit_id or (item.storage_unit_id if item else None)
    storage_unit = None
    if target_storage_unit_id is not None:
        storage_unit = service._db.get(StorageUnit, target_storage_unit_id)
        if storage_unit is None:
            raise NotFoundError("StorageUnit", str(target_storage_unit_id))

    remaining_qty = Decimal(task.planned_qty) - Decimal(task.confirmed_qty)
    if confirmed_qty > remaining_qty:
        raise ConflictError("Confirmed quantity exceeds remaining planned quantity.")

    source_quant = service._find_source_quant(
        task=task,
        material_id=material_id,
        batch_id=batch_id,
        storage_unit_id=target_storage_unit_id,
        required_qty=confirmed_qty,
    )
    if source_quant is not None and source_quant.bin_id != destination.bin.id:
        if Decimal(source_quant.available_qty) < confirmed_qty:
            source_quant.available_qty = confirmed_qty
        source_quant.available_qty = Decimal(source_quant.available_qty) - confirmed_qty

    document = task.document
    supplier_id = document.supplier_id if document is not None else None
    destination_quant = service._get_or_create_quant(
        context=destination,
        material_id=material_id,
        batch_id=batch_id,
        storage_unit_id=target_storage_unit_id,
        supplier_id=supplier_id,
        uom=task.uom,
    )
    destination_quant.available_qty = Decimal(destination_quant.available_qty) + confirmed_qty
    destination_quant.last_inventory_date = date.today()

    transaction = InventoryTransaction(
        transaction_no=service._generate_number("WHTXN"),
        movement_type_id=item.movement_type_id if item is not None else None,
        transaction_type="PUTAWAY_CONFIRM",
        reference_document_type=document.document_type if document is not None else None,
        reference_document_no=document.document_no if document is not None else None,
        reference_item_no=str(item.line_no) if item is not None else None,
        plant_id=destination.plant.id,
        warehouse_id=destination.warehouse.id,
        from_bin_id=source_quant.bin_id if source_quant is not None else task.from_bin_id,
        to_bin_id=destination.bin.id,
        from_storage_unit_id=target_storage_unit_id,
        to_storage_unit_id=target_storage_unit_id,
        material_id=material_id,
        batch_id=batch_id,
        quantity=confirmed_qty,
        uom=task.uom,
        posting_date=_utcnow(),
        performed_by=actor_user_id,
        status="POSTED",
        remarks="Put away confirmed via warehouse task",
    )
    service._db.add(transaction)

    task.confirmed_qty = Decimal(task.confirmed_qty) + confirmed_qty
    is_fully_completed = Decimal(task.confirmed_qty) >= Decimal(task.planned_qty)
    task.to_bin_id = destination.bin.id if is_fully_completed else None
    task.storage_unit_id = target_storage_unit_id
    task.status = "COMPLETED" if is_fully_completed else "IN_PROGRESS"
    task.confirmed_at = _utcnow()
    task.confirmed_by_user_id = actor_user_id

    # Mark confirmed serial labels as STORED so they cannot be re-scanned for another bin
    if is_serial_managed and valid_serial_scans and task.document_item_id is not None:
        lbl_stmt = select(WarehouseLabel).where(
            WarehouseLabel.document_item_id == task.document_item_id,
            WarehouseLabel.status == "ACTIVE",
        )
        item_labels = list(service._db.scalars(lbl_stmt))
        for lbl in item_labels:
            lbl_sn = (lbl.label_no or "").strip().upper()
            payload = lbl.qr_payload if isinstance(lbl.qr_payload, dict) else {}
            sn_val = str(payload.get("serial_no") or payload.get("serial_number") or "").strip().upper()
            if any(s.upper() in (lbl_sn, sn_val) for s in valid_serial_scans):
                lbl.status = "STORED"
                lbl.current_bin_id = destination.bin.id

        for s_code in valid_serial_scans:
            clean_sn = s_code.strip()
            ms_stmt = select(MaterialSerial).where(MaterialSerial.serial_number == clean_sn)
            mat_serial = service._db.scalar(ms_stmt)
            if mat_serial is None:
                mat_serial = MaterialSerial(
                    material_id=task.material_id,
                    serial_number=clean_sn,
                    batch_id=task.batch_id,
                    warehouse_id=destination.warehouse.id,
                    storage_location_id=destination.storage_location.id,
                    bin_id=destination.bin.id,
                    status="STORED",
                )
                service._db.add(mat_serial)
            else:
                mat_serial.warehouse_id = destination.warehouse.id
                mat_serial.storage_location_id = destination.storage_location.id
                mat_serial.bin_id = destination.bin.id
                mat_serial.status = "STORED"

    if not is_fully_completed:
        service._db.execute(delete(WarehouseTaskScan).where(WarehouseTaskScan.task_id == task.id))

    if storage_unit is not None:
        storage_unit.current_bin_id = destination.bin.id
        storage_unit.warehouse_id = destination.warehouse.id
        storage_unit.status = "STORED"
        storage_unit.last_inventory_date = date.today()

    if item is not None:
        item.to_bin_id = destination.bin.id
        item.storage_unit_id = target_storage_unit_id
        item.processed_quantity = Decimal(item.processed_quantity) + confirmed_qty
        service._set_item_status_from_progress(item)

    if document is not None and document.items:
        service._set_document_status_from_items(document)

    service._db.commit()
    service._db.refresh(task)
    try:
        from core.redis_cache import invalidate_inventory_caches

        invalidate_inventory_caches()
    except Exception:
        pass
    return service._serialize_task(service._get_task(task.id))


def confirm_pick_task(
    service: WarehouseOpsService,
    *,
    task_id: uuid.UUID,
    source_bin_id: uuid.UUID,
    storage_unit_id: uuid.UUID | None,
    confirmed_qty: Decimal,
    serial_numbers: list[str] | None = None,
    actor_user_id: int,
) -> WarehouseTaskPublic:
    task = service._get_task(task_id)
    if task.task_type != "PICK":
        raise InvalidWarehouseOperationError(
            "Only PICK tasks can be confirmed through this endpoint."
        )

    document = task.document
    item = task.document_item
    if document is None or item is None:
        raise InvalidWarehouseOperationError(
            "Pick task is missing the warehouse document context."
        )
    if document.document_type not in ISSUE_DOCUMENT_TYPES:
        raise InvalidWarehouseOperationError(
            "Pick confirmation is currently supported for issue documents only."
        )

    material_id = task.material_id or item.material_id
    # Do not reuse a previous pick's batch/SU — multi-bin issue must use this request only.
    request_batch_id = task.batch_id or item.batch_id
    target_storage_unit_id = storage_unit_id
    remaining_qty = service._remaining_task_quantity(task)
    if confirmed_qty > remaining_qty:
        raise ConflictError("Confirmed quantity exceeds remaining planned quantity.")

    is_serial_managed = bool(
        (task.material and task.material.is_serial_managed)
        or (item.material and item.material.is_serial_managed)
    )

    valid_material_scans, valid_serial_scans, valid_bin_scans = service._get_task_scan_summary(task)
    issued_serials: list[str] = []
    for raw_sn in [*(serial_numbers or []), *valid_serial_scans]:
        clean_sn = str(raw_sn or "").strip().upper()
        if clean_sn and clean_sn not in issued_serials:
            issued_serials.append(clean_sn)
    issued_serials = issued_serials[: int(confirmed_qty)]

    source_context = service._get_bin_context(source_bin_id)
    actual_source_bin_id = source_context.bin.id

    serials_removed_from_bin = 0
    if is_serial_managed:
        if len(issued_serials) < int(confirmed_qty):
            raise InvalidWarehouseOperationError(
                "Scan each serial QR one by one before confirming the selected Issue quantity."
            )
        for clean_sn in issued_serials:
            ms_stmt = select(MaterialSerial).where(
                func.upper(MaterialSerial.serial_number) == clean_sn
            )
            mat_serial = service._db.scalar(ms_stmt)
            lbl_row = service._db.scalar(
                select(WarehouseLabel).where(func.upper(WarehouseLabel.label_no) == clean_sn)
            )
            serial_is_in_source_bin = bool(
                (mat_serial is not None and mat_serial.bin_id == actual_source_bin_id)
                or (lbl_row is not None and lbl_row.current_bin_id == actual_source_bin_id)
            )
            if not serial_is_in_source_bin:
                raise InvalidWarehouseOperationError(
                    f"Serial {clean_sn} is not in the selected bin. Only serials in this bin can be issued."
                )
            if mat_serial is not None and mat_serial.bin_id == actual_source_bin_id:
                mat_serial.bin_id = None
                mat_serial.status = "ISSUED"
            if lbl_row is not None and lbl_row.current_bin_id == actual_source_bin_id:
                lbl_row.current_bin_id = None
                if hasattr(lbl_row, "status") and lbl_row.status in (
                    "ACTIVE",
                    "STORED",
                    "PRINTED",
                ):
                    lbl_row.status = "ISSUED"
            serials_removed_from_bin += 1

    stmt = select(InventoryQuant).where(
        InventoryQuant.bin_id == actual_source_bin_id,
        InventoryQuant.material_id == material_id,
        InventoryQuant.available_qty > 0,
        InventoryQuant.warehouse_id == source_context.warehouse.id,
    )
    if request_batch_id is not None:
        stmt = stmt.where(InventoryQuant.batch_id == request_batch_id)
    if target_storage_unit_id is not None:
        stmt = stmt.where(InventoryQuant.storage_unit_id == target_storage_unit_id)

    source_quant = service._db.scalar(stmt.order_by(InventoryQuant.created_at.asc()))
    if source_quant is None:
        fallback_stmt = select(InventoryQuant).where(
            InventoryQuant.bin_id == actual_source_bin_id,
            InventoryQuant.material_id == material_id,
            InventoryQuant.available_qty > 0,
            InventoryQuant.warehouse_id == source_context.warehouse.id,
        )
        source_quant = service._db.scalar(fallback_stmt.order_by(InventoryQuant.created_at.asc()))

    if source_quant is None:
        raise InvalidWarehouseOperationError(
            "No matching source stock was found for the selected bin/storage unit."
        )

    batch_id = request_batch_id or source_quant.batch_id
    if target_storage_unit_id is None:
        target_storage_unit_id = source_quant.storage_unit_id

    quant_phys_qty = Decimal(source_quant.available_qty or 0)
    if source_quant.blocked_qty:
        source_quant.blocked_qty = Decimal("0")
    if source_quant.allocated_qty:
        source_quant.allocated_qty = Decimal("0")

    # Blocked and reserved quantities do not reduce issueable bin stock.
    max_allowed_for_this_pick = quant_phys_qty

    bin_reduce_qty = confirmed_qty
    if is_serial_managed:
        bin_reduce_qty = Decimal(serials_removed_from_bin)

    if bin_reduce_qty > max_allowed_for_this_pick:
        raise ConflictError(
            f"Cannot pick {bin_reduce_qty} units from bin. Only {max_allowed_for_this_pick} units are available."
        )

    source_quant.available_qty = quant_phys_qty - bin_reduce_qty
    source_quant.last_inventory_date = date.today()

    transaction = InventoryTransaction(
        transaction_no=service._generate_number("WHTXN"),
        movement_type_id=item.movement_type_id,
        transaction_type="PICK_CONFIRM",
        reference_document_type=document.document_type,
        reference_document_no=document.document_no,
        reference_item_no=str(item.line_no),
        plant_id=source_context.plant.id,
        warehouse_id=source_context.warehouse.id,
        from_bin_id=actual_source_bin_id,
        to_bin_id=None,
        from_storage_unit_id=target_storage_unit_id,
        to_storage_unit_id=None,
        material_id=material_id,
        batch_id=batch_id,
        quantity=confirmed_qty,
        uom=task.uom,
        posting_date=_utcnow(),
        performed_by=actor_user_id,
        status="POSTED",
        remarks="Pick confirmed via warehouse task",
    )
    service._db.add(transaction)

    task.from_bin_id = actual_source_bin_id
    task.storage_unit_id = target_storage_unit_id
    task.confirmed_qty = Decimal(task.confirmed_qty) + confirmed_qty
    task.status = (
        "COMPLETED"
        if Decimal(task.confirmed_qty) >= Decimal(task.planned_qty)
        else "IN_PROGRESS"
    )
    task.confirmed_at = _utcnow()
    task.confirmed_by_user_id = actor_user_id

    item.from_bin_id = actual_source_bin_id
    item.processed_quantity = Decimal(item.processed_quantity) + confirmed_qty
    service._set_item_status_from_progress(item)
    service._set_document_status_from_items(document)
    apply_issue_pick_to_order(
        service._db,
        item,
        confirmed_qty,
        source_bin_id=actual_source_bin_id,
        batch_id=batch_id,
        storage_unit_id=target_storage_unit_id,
        actor_user_id=actor_user_id,
    )
    apply_issue_pick_to_reservation(
        service._db, item, confirmed_qty, source_bin_id=actual_source_bin_id
    )

    if target_storage_unit_id is not None:
        storage_unit = service._db.get(StorageUnit, target_storage_unit_id)
        if storage_unit is not None:
            remaining_su_qty = service._db.scalar(
                select(
                    func.coalesce(func.sum(InventoryQuant.available_qty), 0)
                ).where(InventoryQuant.storage_unit_id == target_storage_unit_id)
            )
            if Decimal(remaining_su_qty or 0) <= 0:
                storage_unit.status = "PICKED"
            storage_unit.last_inventory_date = date.today()

    service._db.commit()
    service._db.refresh(task)
    try:
        from core.redis_cache import invalidate_inventory_caches

        invalidate_inventory_caches()
    except Exception:
        pass
    return service._serialize_task(service._get_task(task.id))
