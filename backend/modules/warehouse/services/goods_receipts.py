from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.template_generator import create_template
from modules.platform.imports.validation import normalize_code, required_field
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    Material,
    MaterialBatch,
    QualityInspection,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
)
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptFormOptionsPublic,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import (
    GOODS_RECEIPT_IMPORT_HEADERS,
    GOODS_RECEIPT_IMPORT_INSTRUCTIONS,
    GOODS_RECEIPT_IMPORT_SAMPLE_ROWS,
    InvalidWarehouseOperationError,
    _utcnow,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def build_goods_receipt_import_template(service: WarehouseOpsService) -> bytes:
    workbook = create_template(GOODS_RECEIPT_IMPORT_HEADERS)
    worksheet = workbook.active
    worksheet.title = "goods_receipts"
    for row in GOODS_RECEIPT_IMPORT_SAMPLE_ROWS:
        worksheet.append(row)

    guide = workbook.create_sheet("instructions")
    guide.append(["column_name", "required", "description", "example"])
    for row in GOODS_RECEIPT_IMPORT_INSTRUCTIONS:
        guide.append(list(row))

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def build_goods_receipt_form_options(service: WarehouseOpsService) -> GoodsReceiptFormOptionsPublic:
    plants = service._db.scalars(
        select(OrgUnit)
        .where(func.upper(OrgUnit.type) == "PLANT")
        .order_by(OrgUnit.code.asc())
    ).all()
    if not plants:
        plants = service._db.scalars(
            select(OrgUnit).order_by(OrgUnit.code.asc())
        ).all()
    warehouses = service._db.scalars(
        select(Warehouse)
        .options(joinedload(Warehouse.plant))
        .order_by(Warehouse.warehouse_code.asc())
    ).all()
    suppliers = service._db.scalars(
        select(Supplier)
        .where(Supplier.is_active.is_(True))
        .order_by(Supplier.supplier_code.asc())
    ).all()
    materials = service._db.scalars(
        select(Material)
        .where(Material.is_active.is_(True))
        .order_by(Material.material_code.asc())
        .limit(500)
    ).all()
    bins = service._db.scalars(
        select(Bin)
        .options(
            joinedload(Bin.storage_location)
            .joinedload(StorageLocation.warehouse)
            .joinedload(Warehouse.plant)
        )
        .order_by(Bin.bin_code.asc())
        .limit(300)
    ).all()
    return GoodsReceiptFormOptionsPublic(
        plants=[service._serialize_goods_receipt_form_plant(plant) for plant in plants],
        warehouses=[service._serialize_goods_receipt_form_warehouse(warehouse) for warehouse in warehouses],
        suppliers=[service._serialize_goods_receipt_form_supplier(supplier) for supplier in suppliers],
        materials=[service._serialize_goods_receipt_form_material(material) for material in materials],
        bins=[service._serialize_goods_receipt_form_bin(bin_) for bin_ in bins],
    )


def _replace_goods_receipt_items(
    service: WarehouseOpsService,
    document: WarehouseDocument,
    payload: GoodsReceiptCreateRequest,
    *,
    actor_user_id: int,
) -> None:
    used_line_numbers: set[int] = set()

    for index, row in enumerate(payload.items, start=1):
        line_no = index * 10
        while line_no in used_line_numbers:
            line_no += 10
        used_line_numbers.add(line_no)

        try:
            material = service._get_material_by_code(row.material_code)
        except NotFoundError:
            raise InvalidWarehouseOperationError(
                f"Material {row.material_code} does not exist in Material Master. Please create the material first."
            )

        if row.base_uom and material.base_uom != row.base_uom:
            raise InvalidWarehouseOperationError(
                f"base_uom {row.base_uom} does not match existing material base_uom {material.base_uom} for {material.material_code}"
            )

        if material.is_batch_managed and not (row.batch_code and str(row.batch_code).strip()):
            raise InvalidWarehouseOperationError(
                f"Batch code is required for batch-managed material {material.material_code}."
            )
        if (material.is_batch_managed or material.is_serial_managed) and row.manufacturing_date is None:
            raise InvalidWarehouseOperationError(
                f"Manufacture date is required for {material.material_code}."
            )
        if row.manufacturing_date is not None and row.manufacturing_date > date.today():
            raise InvalidWarehouseOperationError(
                f"Manufacture date cannot be later than today for {material.material_code}."
            )

        movement_type = service._get_movement_type_by_code(row.movement_code or "WMSD-101")
        if movement_type.direction != "IN" or movement_type.reference_type not in (None, "GOODS_RECEIPT"):
            raise InvalidWarehouseOperationError(
                f"movement_code {movement_type.movement_code} is not valid for goods receipt creation"
            )

        from_bin = None
        if row.from_bin_code is not None:
            from_bin = service._get_bin_by_code(row.from_bin_code)
            if from_bin.storage_location.warehouse_id != document.warehouse_id:
                raise InvalidWarehouseOperationError(
                    "from_bin_code does not belong to the selected warehouse_code"
                )

        batch = None
        if row.batch_code is not None:
            batch = service._db.scalar(
                select(MaterialBatch).where(
                    MaterialBatch.material_id == material.id,
                    MaterialBatch.batch_code == row.batch_code,
                )
            )
            if batch is None:
                batch = MaterialBatch(
                    material_id=material.id,
                    batch_code=row.batch_code,
                    manufacturing_date=row.manufacturing_date or _utcnow().date(),
                    is_active=True,
                )
                service._db.add(batch)
                service._db.flush()
            elif row.manufacturing_date is not None:
                batch.manufacturing_date = row.manufacturing_date

        storage_unit = None
        if row.su_no is not None:
            storage_unit = service._db.scalar(
                select(StorageUnit).where(StorageUnit.su_no == row.su_no)
            )
            if storage_unit is None:
                storage_unit = StorageUnit(
                    su_no=row.su_no,
                    storage_unit_type="PALLET",
                    warehouse_id=document.warehouse_id,
                    current_bin_id=from_bin.id if from_bin is not None else None,
                    status="CREATED",
                    is_locked=False,
                )
                service._db.add(storage_unit)
                service._db.flush()
            elif storage_unit.warehouse_id not in (None, document.warehouse_id):
                raise InvalidWarehouseOperationError(
                    f"su_no {row.su_no} already belongs to another warehouse"
                )
            else:
                if storage_unit.warehouse_id is None:
                    storage_unit.warehouse_id = document.warehouse_id
                if storage_unit.current_bin_id is None and from_bin is not None:
                    storage_unit.current_bin_id = from_bin.id

        item = WarehouseDocumentItem(
            document_id=document.id,
            line_no=line_no,
            material_id=material.id,
            batch_id=batch.id if batch is not None else None,
            storage_unit_id=storage_unit.id if storage_unit is not None else None,
            from_bin_id=from_bin.id if from_bin is not None else None,
            quantity=row.quantity,
            open_quantity=row.quantity,
            processed_quantity=Decimal("0"),
            uom=row.uom,
            movement_type_id=movement_type.id,
            external_item_ref=str(line_no),
            item_text=row.item_text,
            status="OPEN",
            meta_json={
                "source": "goods_receipt_popup",
                "po_item_id": str(row.po_item_id) if row.po_item_id is not None else None,
                "is_serial_managed": bool(row.is_serial_managed or material.is_serial_managed),
                "is_batch_managed": bool(row.is_batch_managed or material.is_batch_managed),
                "manufacturing_date": row.manufacturing_date.isoformat() if row.manufacturing_date else None,
            },
        )
        service._db.add(item)
        service._db.flush()

        # Generate Quality Inspection record for the received GR item
        inspection = QualityInspection(
            inspection_no=service._generate_number("QI"),
            document_id=document.id,
            document_item_id=item.id,
            plant_id=document.plant_id,
            warehouse_id=document.warehouse_id,
            supplier_id=document.supplier_id,
            material_id=material.id,
            batch_id=batch.id if batch is not None else None,
            received_qty=row.quantity,
            accepted_qty=Decimal("0"),
            rejected_qty=Decimal("0"),
            uom=row.uom,
            status="PENDING",
        )
        service._db.add(inspection)
        service._db.flush()

        service._ensure_putaway_task(
            document=document,
            item=item,
            assigned_to_user_id=actor_user_id,
        )


def create_goods_receipt(
    service: WarehouseOpsService,
    payload: GoodsReceiptCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document_no = payload.document_no or service._generate_number("GR")
    existing_document = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing_document is not None:
        raise ConflictError(f"Goods receipt document {document_no} already exists.")

    plant = service._get_plant_by_code(payload.plant_code)
    warehouse = service._get_warehouse_by_code(payload.warehouse_code)
    if warehouse.plant_id != plant.id:
        raise InvalidWarehouseOperationError(
            "warehouse_code does not belong to the selected plant_code"
        )

    supplier = service._get_supplier_by_code(payload.supplier_code)
    today = date.today()
    if payload.posting_date > today:
        raise InvalidWarehouseOperationError("Posting date cannot be later than the current date.")
    if payload.document_date and payload.document_date > today:
        raise InvalidWarehouseOperationError("Document date cannot be later than the current date.")
    if payload.document_date and payload.document_date > payload.posting_date:
        raise InvalidWarehouseOperationError("Document date cannot be later than the posting date.")
    document_date = payload.document_date or payload.posting_date

    po_no = payload.po_no
    # Legacy import alias: po_reference_no means PO only — never copy reference_no into po_no.
    if not po_no and payload.po_reference_no and payload.po_reference_no != (payload.reference_no or None):
        po_no = payload.po_reference_no
    reference_no = payload.reference_no
    external_ref = po_no or reference_no

    document = WarehouseDocument(
        document_no=document_no,
        document_type="GOODS_RECEIPT",
        status="OPEN",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        source_system="MANUAL",
        external_reference_no=external_ref,
        posting_date=payload.posting_date,
        document_date=document_date,
        supplier_id=supplier.id,
        requested_by_user_id=actor_user_id,
        remarks=payload.remarks,
        meta_json={
            "source": "goods_receipt_popup",
            "po_no": po_no,
            "reference_no": reference_no,
        },
    )
    service._db.add(document)
    service._db.flush()

    _replace_goods_receipt_items(
        service,
        document,
        payload,
        actor_user_id=actor_user_id,
    )

    service._db.commit()
    created = service._get_document(document.id)
    return service._serialize_document(created)


def update_goods_receipt(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    payload: GoodsReceiptCreateRequest,
    *,
    actor_user_id: int,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("GOODS_RECEIPT",))
    if document.status != "OPEN":
        raise InvalidWarehouseOperationError(
            f"Goods receipt {document.document_no} can only be edited while status is OPEN."
        )

    current_item_ids = [item.id for item in document.items]
    has_labels = service._db.scalar(
        select(WarehouseLabel.id)
        .where(
            (WarehouseLabel.document_id == document.id)
            | WarehouseLabel.document_item_id.in_(current_item_ids)
        )
        .limit(1)
    )
    if has_labels is not None:
        raise InvalidWarehouseOperationError(
            "Goods receipt details cannot be edited after labels have been generated for this document."
        )

    tasks = service._db.scalars(
        select(WarehouseTask)
        .options(selectinload(WarehouseTask.scans))
        .where(WarehouseTask.document_id == document.id)
    ).all()
    if any(
        task.task_type != "PUTAWAY"
        or Decimal(task.confirmed_qty) > Decimal("0")
        or bool(task.scans)
        or str(task.status).strip().upper() != "OPEN"
        for task in tasks
    ):
        raise InvalidWarehouseOperationError(
            "Goods receipt details cannot be edited after putaway activity has started."
        )

    if any(
        Decimal(item.processed_quantity) > Decimal("0")
        or str(item.status).strip().upper() != "OPEN"
        or (
            item.open_quantity is not None
            and Decimal(item.open_quantity) != Decimal(item.quantity)
        )
        for item in document.items
    ):
        raise InvalidWarehouseOperationError(
            "Goods receipt details cannot be edited after line progress has started."
        )

    document_no = payload.document_no or document.document_no
    existing_document = service._db.scalar(
        select(WarehouseDocument.id).where(
            WarehouseDocument.document_no == document_no,
            WarehouseDocument.id != document.id,
        )
    )
    if existing_document is not None:
        raise ConflictError(f"Goods receipt document {document_no} already exists.")

    plant = service._get_plant_by_code(payload.plant_code)
    warehouse = service._get_warehouse_by_code(payload.warehouse_code)
    if warehouse.plant_id != plant.id:
        raise InvalidWarehouseOperationError(
            "warehouse_code does not belong to the selected plant_code"
        )

    supplier = service._get_supplier_by_code(payload.supplier_code)
    today = date.today()
    if payload.posting_date > today:
        raise InvalidWarehouseOperationError("Posting date cannot be later than the current date.")
    if payload.document_date and payload.document_date > today:
        raise InvalidWarehouseOperationError("Document date cannot be later than the current date.")
    if payload.document_date and payload.document_date > payload.posting_date:
        raise InvalidWarehouseOperationError("Document date cannot be later than the posting date.")
    document_date = payload.document_date or payload.posting_date

    po_no = payload.po_no
    if not po_no and payload.po_reference_no and payload.po_reference_no != (payload.reference_no or None):
        po_no = payload.po_reference_no
    reference_no = payload.reference_no
    external_ref = po_no or reference_no

    document.document_no = document_no
    document.plant_id = plant.id
    document.warehouse_id = warehouse.id
    document.external_reference_no = external_ref
    document.posting_date = payload.posting_date
    document.document_date = document_date
    document.supplier_id = supplier.id
    document.remarks = payload.remarks
    document.meta_json = {
        **(document.meta_json or {}),
        "source": "goods_receipt_popup",
        "updated_from": "goods_receipt_popup",
        "po_no": po_no,
        "reference_no": reference_no,
    }

    for task in tasks:
        service._db.delete(task)
    document.items.clear()
    service._db.flush()

    _replace_goods_receipt_items(
        service,
        document,
        payload,
        actor_user_id=actor_user_id,
    )

    service._db.commit()
    updated = service._get_document(document.id)
    return service._serialize_document(updated)


def import_goods_receipts(
    service: WarehouseOpsService,
    rows: list[dict[str, object]],
    *,
    actor_user_id: int,
) -> ImportResult:
    filtered_rows = [
        row
        for row in rows
        if any(service._clean_optional_text(value) is not None for value in row.values())
    ]
    if not filtered_rows:
        return build_import_result(total_rows=0, success_count=0, errors=[])

    document_cache: dict[str, WarehouseDocument] = {}
    document_headers: dict[str, tuple[object, ...]] = {}
    batch_cache: dict[tuple[uuid.UUID, str], MaterialBatch] = {}
    storage_unit_cache: dict[str, StorageUnit] = {}
    line_numbers_by_document: dict[str, set[int]] = {}
    errors: list[ImportRowError] = []
    success_count = 0

    document_numbers = {
        document_no
        for row in filtered_rows
        for document_no in [
            service._normalize_optional_code(
                service._coalesce_row_value(row, "document_no", "gr_no")
            )
        ]
        if document_no is not None
    }
    existing_document_numbers = set(
        service._db.scalars(
            select(WarehouseDocument.document_no).where(
                WarehouseDocument.document_no.in_(document_numbers)
            )
        ).all()
    )

    for row_index, row in enumerate(filtered_rows, start=2):
        current_document_no = "UNKNOWN"
        current_line_no: int | None = None
        pending_document: WarehouseDocument | None = None
        pending_header_signature: tuple[object, ...] | None = None
        batch_cache_updates: list[tuple[tuple[uuid.UUID, str], MaterialBatch]] = []
        storage_unit_cache_updates: list[tuple[str, StorageUnit]] = []

        try:
            with service._db.begin_nested():
                current_document_no = normalize_code(
                    required_field(
                        service._coalesce_row_value(row, "document_no", "gr_no"),
                        "document_no",
                    )
                )
                posting_date = service._parse_import_date(
                    service._coalesce_row_value(row, "posting_date"),
                    "posting_date",
                )
                document_date = service._parse_optional_import_date(
                    service._coalesce_row_value(row, "document_date")
                ) or posting_date
                today = date.today()
                if posting_date > today:
                    raise ValueError("Posting date cannot be later than the current date.")
                if document_date > today:
                    raise ValueError("Document date cannot be later than the current date.")
                if document_date > posting_date:
                    raise ValueError("Document date cannot be later than the posting date.")
                plant_code = normalize_code(
                    required_field(
                        service._coalesce_row_value(row, "plant_code"),
                        "plant_code",
                    )
                )
                warehouse_code = normalize_code(
                    required_field(
                        service._coalesce_row_value(row, "warehouse_code"),
                        "warehouse_code",
                    )
                )
                supplier_code = normalize_code(
                    required_field(
                        service._coalesce_row_value(row, "supplier_code"),
                        "supplier_code",
                    )
                )
                po_reference_no = service._clean_optional_text(
                    service._coalesce_row_value(row, "po_reference_no", "external_reference_no")
                )
                current_line_no = service._parse_import_line_no(
                    service._coalesce_row_value(row, "line_no")
                )
                material_code = normalize_code(
                    required_field(
                        service._coalesce_row_value(row, "material_code"),
                        "material_code",
                    )
                )
                material_name = service._clean_optional_text(
                    service._coalesce_row_value(row, "material", "material_name")
                )
                material_description = service._clean_optional_text(
                    service._coalesce_row_value(row, "material_description")
                )
                material_group = service._normalize_optional_code(
                    service._coalesce_row_value(row, "material_group")
                )
                batch_code = service._normalize_optional_code(
                    service._coalesce_row_value(row, "batch_code")
                )
                su_no = service._normalize_optional_code(
                    service._coalesce_row_value(row, "su_no")
                )
                from_bin_code = service._normalize_optional_code(
                    service._coalesce_row_value(row, "from_bin_code")
                )
                quantity = service._parse_import_quantity(
                    service._coalesce_row_value(row, "quantity")
                )
                uom = normalize_code(
                    required_field(service._coalesce_row_value(row, "uom"), "uom")
                )
                base_uom_input = service._normalize_optional_code(
                    service._coalesce_row_value(row, "base_uom")
                )
                base_uom = base_uom_input or uom
                is_batch_managed = service._parse_import_bool(
                    service._coalesce_row_value(row, "is_batch_managed"),
                    default=batch_code is not None,
                )
                is_serial_managed = service._parse_import_bool(
                    service._coalesce_row_value(row, "is_serial_managed"),
                    default=False,
                )
                movement_code = service._normalize_optional_code(
                    service._coalesce_row_value(row, "movement_code")
                ) or "WMSD-101"
                item_text = service._clean_optional_text(
                    service._coalesce_row_value(row, "item_text")
                )
                remarks = service._clean_optional_text(
                    service._coalesce_row_value(row, "remarks")
                )

                plant = service._get_plant_by_code(plant_code)
                warehouse = service._get_warehouse_by_code(warehouse_code)
                if warehouse.plant_id != plant.id:
                    raise ValueError("warehouse_code does not belong to the selected plant_code")

                supplier = service._get_supplier_by_code(supplier_code)
                try:
                    material = service._get_material_by_code(material_code)
                except NotFoundError:
                    material = Material(
                        material_code=material_code,
                        material_name=required_field(material_name, "material"),
                        material_description=material_description,
                        base_uom=base_uom,
                        material_group=material_group,
                        is_batch_managed=is_batch_managed,
                        is_serial_managed=is_serial_managed,
                        is_active=True,
                    )
                    service._db.add(material)
                    service._db.flush()

                if base_uom_input and material.base_uom != base_uom_input:
                    raise ValueError(
                        f"base_uom {base_uom_input} does not match existing material base_uom {material.base_uom} for {material.material_code}"
                    )
                if material.is_batch_managed and batch_code is None:
                    raise ValueError(
                        f"batch_code is required for batch-managed material {material.material_code}"
                    )
                movement_type = service._get_movement_type_by_code(movement_code)
                if movement_type.direction != "IN" or movement_type.reference_type not in (
                    None,
                    "GOODS_RECEIPT",
                ):
                    raise ValueError(
                        f"movement_code {movement_type.movement_code} is not valid for goods receipt import"
                    )

                from_bin = None
                if from_bin_code is not None:
                    from_bin = service._get_bin_by_code(from_bin_code)
                    if from_bin.storage_location.warehouse_id != warehouse.id:
                        raise ValueError(
                            "from_bin_code does not belong to the selected warehouse_code"
                        )

                batch = None
                if batch_code is not None:
                    batch_key = (material.id, batch_code)
                    batch = batch_cache.get(batch_key)
                    if batch is None:
                        batch = service._db.scalar(
                            select(MaterialBatch).where(
                                MaterialBatch.material_id == material.id,
                                MaterialBatch.batch_code == batch_code,
                            )
                        )
                        if batch is None:
                            batch = MaterialBatch(
                                material_id=material.id,
                                batch_code=batch_code,
                                is_active=True,
                            )
                            service._db.add(batch)
                        batch_cache_updates.append((batch_key, batch))

                storage_unit = None
                if su_no is not None:
                    storage_unit = storage_unit_cache.get(su_no)
                    if storage_unit is None:
                        storage_unit = service._db.scalar(
                            select(StorageUnit).where(StorageUnit.su_no == su_no)
                        )
                        if storage_unit is None:
                            storage_unit = StorageUnit(
                                su_no=su_no,
                                storage_unit_type="PALLET",
                                warehouse_id=warehouse.id,
                                current_bin_id=from_bin.id if from_bin is not None else None,
                                status="CREATED",
                                is_locked=False,
                            )
                            service._db.add(storage_unit)
                        elif storage_unit.warehouse_id not in (None, warehouse.id):
                            raise ValueError(
                                f"su_no {su_no} already belongs to another warehouse"
                            )
                        else:
                            if storage_unit.warehouse_id is None:
                                storage_unit.warehouse_id = warehouse.id
                            if storage_unit.current_bin_id is None and from_bin is not None:
                                storage_unit.current_bin_id = from_bin.id
                        storage_unit_cache_updates.append((su_no, storage_unit))

                header_signature = service._build_goods_receipt_header_signature(
                    posting_date=posting_date,
                    document_date=document_date,
                    plant_id=plant.id,
                    warehouse_id=warehouse.id,
                    supplier_id=supplier.id,
                    po_reference_no=po_reference_no,
                    remarks=remarks,
                )

                document = document_cache.get(current_document_no)
                if document is None:
                    if current_document_no in existing_document_numbers:
                        raise ConflictError(
                            f"Goods receipt document {current_document_no} already exists."
                        )
                    pending_document = WarehouseDocument(
                        document_no=current_document_no,
                        document_type="GOODS_RECEIPT",
                        status="OPEN",
                        plant_id=plant.id,
                        warehouse_id=warehouse.id,
                        source_system="IMPORT",
                        external_reference_no=po_reference_no,
                        posting_date=posting_date,
                        document_date=document_date,
                        supplier_id=supplier.id,
                        requested_by_user_id=actor_user_id,
                        remarks=remarks,
                        meta_json={"import_source": "goods_receipt_excel"},
                    )
                    service._db.add(pending_document)
                    document = pending_document
                    pending_header_signature = header_signature
                elif document_headers[current_document_no] != header_signature:
                    raise ValueError(
                        "Rows sharing the same document_no must use the same header values."
                    )

                used_line_numbers = line_numbers_by_document.setdefault(
                    current_document_no,
                    set(),
                )
                if current_line_no in used_line_numbers:
                    raise ConflictError(
                        f"Duplicate line_no {current_line_no} found for document {current_document_no}."
                    )

                item = WarehouseDocumentItem(
                    document=document,
                    line_no=current_line_no,
                    material_id=material.id,
                    batch=batch,
                    storage_unit=storage_unit,
                    from_bin=from_bin,
                    quantity=quantity,
                    open_quantity=quantity,
                    processed_quantity=Decimal("0"),
                    uom=uom,
                    movement_type=movement_type,
                    item_text=item_text,
                    status="OPEN",
                    meta_json={"import_source": "goods_receipt_excel"},
                )
                service._db.add(item)
                service._ensure_putaway_task(
                    document=document,
                    item=item,
                    assigned_to_user_id=actor_user_id,
                )
            if pending_document is not None and pending_header_signature is not None:
                document_cache[current_document_no] = pending_document
                document_headers[current_document_no] = pending_header_signature

            for cache_key, batch in batch_cache_updates:
                batch_cache[cache_key] = batch
            for cache_key, storage_unit in storage_unit_cache_updates:
                storage_unit_cache[cache_key] = storage_unit

            line_numbers_by_document.setdefault(current_document_no, set()).add(current_line_no)
            success_count += 1
        except Exception as exc:
            errors.append(
                ImportRowError(
                    row=row_index,
                    field="general",
                    message=str(exc),
                )
            )

    if success_count > 0:
        service._db.commit()
    else:
        service._db.rollback()

    return build_import_result(
        total_rows=len(filtered_rows),
        success_count=success_count,
        errors=errors,
    )
