from __future__ import annotations

import uuid
from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO
from typing import TYPE_CHECKING
from fastapi import HTTPException

from sqlalchemy import case, func, select
from sqlalchemy.orm import joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.error_workbook import build_marked_workbook, field_from_message, workbook_to_base64
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.template_generator import create_template
from modules.platform.imports.validation import normalize_code, required_field
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    Material,
    MaterialBatch,
    MovementType,
    QualityInspection,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
)
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.services.quality_inspections import get_or_generate_gr_inspection_no
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptFormOptionsPublic,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import (
    GOODS_RECEIPT_IMPORT_HEADERS,
    GOODS_RECEIPT_IMPORT_INSTRUCTIONS,
    InvalidWarehouseOperationError,
    _utcnow,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def _apply_batch_dates(
    batch: MaterialBatch,
    *,
    manufacturing_date: date | None,
    material: Material | None,
) -> None:
    if manufacturing_date is not None:
        batch.manufacturing_date = manufacturing_date
    mfg = batch.manufacturing_date
    if mfg is None or material is None or material.shelf_life_days is None:
        return
    batch.expiry_date = mfg + timedelta(days=int(material.shelf_life_days))


def build_goods_receipt_import_template(service: WarehouseOpsService) -> bytes:
    workbook = create_template(GOODS_RECEIPT_IMPORT_HEADERS)
    worksheet = workbook.active
    worksheet.title = "goods_receipts"

    guide = workbook.create_sheet("instructions")
    guide.append(["column_name", "required", "description", "example"])
    for row in GOODS_RECEIPT_IMPORT_INSTRUCTIONS:
        guide.append(list(row))

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def _serialize_goods_receipt_list_row(
    service: WarehouseOpsService,
    document: WarehouseDocument,
    *,
    item_count: int = 0,
    open_item_count: int = 0,
    total_quantity: Decimal = Decimal("0"),
    quantity_uom: str | None = None,
    material_codes: list[str] | None = None,
) -> WarehouseDocumentPublic:
    """Header-only serializer for GR list. Does not require document.items loaded."""
    meta = document.meta_json or {}
    return WarehouseDocumentPublic(
        id=document.id,
        document_no=document.document_no,
        document_type=document.document_type,
        status=document.status,
        plant_id=document.plant_id,
        plant_code=document.plant.code if document.plant else None,
        plant_name=document.plant.name if document.plant else None,
        warehouse_id=document.warehouse_id,
        warehouse_code=document.warehouse.warehouse_code if document.warehouse else None,
        warehouse_name=document.warehouse.warehouse_name if document.warehouse else None,
        source_system=document.source_system,
        external_reference_no=document.external_reference_no,
        po_no=meta.get("po_no"),
        reference_no=meta.get("reference_no"),
        po_reference_no=meta.get("po_no"),
        posting_date=document.posting_date,
        document_date=document.document_date,
        supplier_id=document.supplier_id,
        supplier_code=document.supplier.supplier_code if document.supplier else None,
        supplier_name=document.supplier.supplier_name if document.supplier else None,
        requested_by_user_id=document.requested_by_user_id,
        approved_by_user_id=document.approved_by_user_id,
        remarks=document.remarks,
        meta_json=document.meta_json,
        item_count=int(item_count or 0),
        open_item_count=int(open_item_count or 0),
        total_quantity=total_quantity if isinstance(total_quantity, Decimal) else Decimal(str(total_quantity or 0)),
        quantity_uom=quantity_uom,
        material_codes=sorted(material_codes or []),
        # List UI does not show movement codes; detail/items remains the source of truth.
        movement_codes=[],
        created_at=document.created_at,
        updated_at=document.updated_at,
    )


def _load_goods_receipt_list_item_stats(
    service: WarehouseOpsService,
    document_ids: list[uuid.UUID],
) -> dict[uuid.UUID, dict]:
    """Aggregate line stats for list rows without hydrating full item graphs."""
    if not document_ids:
        return {}

    open_case = case((WarehouseDocumentItem.status != "COMPLETED", 1), else_=0)
    stats_rows = service._db.execute(
        select(
            WarehouseDocumentItem.document_id,
            func.count(WarehouseDocumentItem.id).label("item_count"),
            func.coalesce(func.sum(open_case), 0).label("open_item_count"),
            func.coalesce(func.sum(WarehouseDocumentItem.quantity), 0).label("total_quantity"),
            func.min(WarehouseDocumentItem.uom).label("min_uom"),
            func.max(WarehouseDocumentItem.uom).label("max_uom"),
        )
        .where(WarehouseDocumentItem.document_id.in_(document_ids))
        .group_by(WarehouseDocumentItem.document_id)
    ).all()

    stats: dict[uuid.UUID, dict] = {
        row.document_id: {
            "item_count": int(row.item_count or 0),
            "open_item_count": int(row.open_item_count or 0),
            "total_quantity": Decimal(str(row.total_quantity or 0)),
            "quantity_uom": row.min_uom if row.min_uom == row.max_uom else None,
            "material_codes": [],
        }
        for row in stats_rows
    }

    code_rows = service._db.execute(
        select(WarehouseDocumentItem.document_id, Material.material_code)
        .join(Material, Material.id == WarehouseDocumentItem.material_id)
        .where(WarehouseDocumentItem.document_id.in_(document_ids))
        .order_by(WarehouseDocumentItem.document_id.asc(), Material.material_code.asc())
    ).all()
    for document_id, material_code in code_rows:
        bucket = stats.setdefault(
            document_id,
            {
                "item_count": 0,
                "open_item_count": 0,
                "total_quantity": Decimal("0"),
                "quantity_uom": None,
                "material_codes": [],
            },
        )
        if material_code and material_code not in bucket["material_codes"]:
            bucket["material_codes"].append(material_code)

    return stats


def _goods_receipts_base_filters(
    *,
    status_filter: str | None = None,
    plant_id: int | None = None,
    warehouse_id: uuid.UUID | None = None,
    document_no: str | None = None,
    external_reference_no: str | None = None,
    material_code: str | None = None,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
):
    """Shared WHERE clauses for GR list + count. Returns (blocked, needs_distinct, filters)."""
    if permitted_warehouse_ids is not None:
        if not permitted_warehouse_ids:
            return True, False, []
        if warehouse_id is not None and warehouse_id not in permitted_warehouse_ids:
            return True, False, []

    filters = [WarehouseDocument.document_type == "GOODS_RECEIPT"]
    needs_distinct = False
    if status_filter is not None:
        filters.append(WarehouseDocument.status == status_filter.strip().upper())
    if plant_id is not None:
        filters.append(WarehouseDocument.plant_id == plant_id)
    if warehouse_id is not None:
        filters.append(WarehouseDocument.warehouse_id == warehouse_id)
    elif permitted_warehouse_ids is not None:
        filters.append(WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
    if document_no is not None:
        filters.append(WarehouseDocument.document_no.ilike(f"%{document_no.strip()}%"))
    if external_reference_no is not None:
        filters.append(
            WarehouseDocument.external_reference_no.ilike(f"%{external_reference_no.strip()}%")
        )
    if material_code is not None:
        needs_distinct = True
    return False, needs_distinct, filters


def count_goods_receipts(
    service: WarehouseOpsService,
    *,
    status_filter: str | None = None,
    plant_id: int | None = None,
    warehouse_id: uuid.UUID | None = None,
    document_no: str | None = None,
    external_reference_no: str | None = None,
    material_code: str | None = None,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> int:
    blocked, needs_distinct, filters = _goods_receipts_base_filters(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        permitted_warehouse_ids=permitted_warehouse_ids,
    )
    if blocked:
        return 0

    if needs_distinct and material_code is not None:
        stmt = (
            select(func.count(func.distinct(WarehouseDocument.id)))
            .select_from(WarehouseDocument)
            .join(WarehouseDocument.items)
            .join(WarehouseDocumentItem.material)
            .where(*filters, Material.material_code == material_code.strip().upper())
        )
    else:
        stmt = select(func.count()).select_from(WarehouseDocument).where(*filters)
    return int(service._db.scalar(stmt) or 0)


def list_goods_receipts(
    service: WarehouseOpsService,
    *,
    status_filter: str | None = None,
    plant_id: int | None = None,
    warehouse_id: uuid.UUID | None = None,
    document_no: str | None = None,
    external_reference_no: str | None = None,
    material_code: str | None = None,
    offset: int = 0,
    limit: int = 20,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> list[WarehouseDocumentPublic]:
    """List GR headers without eager-loading every document item graph."""
    blocked, needs_distinct, filters = _goods_receipts_base_filters(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        permitted_warehouse_ids=permitted_warehouse_ids,
    )
    if blocked:
        return []

    stmt = (
        select(WarehouseDocument)
        .options(
            joinedload(WarehouseDocument.plant),
            joinedload(WarehouseDocument.warehouse),
            joinedload(WarehouseDocument.supplier),
        )
        .where(*filters)
        .order_by(WarehouseDocument.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    if needs_distinct and material_code is not None:
        stmt = (
            stmt.join(WarehouseDocument.items)
            .join(WarehouseDocumentItem.material)
            .where(Material.material_code == material_code.strip().upper())
            .distinct()
        )

    documents = service._db.scalars(stmt).unique().all()
    stats_by_id = _load_goods_receipt_list_item_stats(
        service,
        [document.id for document in documents],
    )
    rows: list[WarehouseDocumentPublic] = []
    for document in documents:
        stats = stats_by_id.get(document.id, {})
        rows.append(
            _serialize_goods_receipt_list_row(
                service,
                document,
                item_count=stats.get("item_count", 0),
                open_item_count=stats.get("open_item_count", 0),
                total_quantity=stats.get("total_quantity", Decimal("0")),
                quantity_uom=stats.get("quantity_uom"),
                material_codes=stats.get("material_codes") or [],
            )
        )
    return rows


def build_goods_receipt_form_options(
    service: WarehouseOpsService,
    *,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> GoodsReceiptFormOptionsPublic:
    if permitted_warehouse_ids is not None and len(permitted_warehouse_ids) == 0:
        return GoodsReceiptFormOptionsPublic(
            plants=[],
            warehouses=[],
            suppliers=[],
            materials=[],
            bins=[],
        )

    plant_stmt = (
        select(OrgUnit)
        .where(func.upper(OrgUnit.type) == "PLANT")
        .order_by(OrgUnit.code.asc())
    )
    plants = service._db.scalars(plant_stmt).all()
    if not plants:
        plants = service._db.scalars(
            select(OrgUnit).order_by(OrgUnit.code.asc())
        ).all()

    wh_stmt = (
        select(Warehouse)
        .options(joinedload(Warehouse.plant))
        .order_by(Warehouse.warehouse_code.asc())
    )
    if permitted_warehouse_ids is not None:
        wh_stmt = wh_stmt.where(Warehouse.id.in_(permitted_warehouse_ids))
    warehouses = service._db.scalars(wh_stmt).all()

    if permitted_warehouse_ids is not None:
        allowed_plant_ids = {w.plant_id for w in warehouses if w.plant_id is not None}
        plants = [p for p in plants if p.id in allowed_plant_ids]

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

    bin_stmt = (
        select(Bin)
        .options(
            joinedload(Bin.storage_location)
            .joinedload(StorageLocation.warehouse)
            .joinedload(Warehouse.plant)
        )
        .order_by(Bin.bin_code.asc())
        .limit(300)
    )
    if permitted_warehouse_ids is not None:
        bin_stmt = bin_stmt.join(
            StorageLocation, StorageLocation.id == Bin.storage_location_id
        ).where(StorageLocation.warehouse_id.in_(permitted_warehouse_ids))
    bins = service._db.scalars(bin_stmt).all()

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

        if row.batch_code and len(str(row.batch_code).strip()) <= 4:
            raise InvalidWarehouseOperationError(
                f"Batch code must be more than 4 characters for {material.material_code}."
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
                _apply_batch_dates(
                    batch,
                    manufacturing_date=batch.manufacturing_date,
                    material=material,
                )
                service._db.add(batch)
                service._db.flush()
            elif row.manufacturing_date is not None:
                _apply_batch_dates(
                    batch,
                    manufacturing_date=row.manufacturing_date,
                    material=material,
                )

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
                "pack_type": row.pack_type,
                "unit_per_pack": float(row.unit_per_pack) if row.unit_per_pack is not None else None,
            },
        )
        service._db.add(item)
        service._db.flush()

        # Generate Quality Inspection record sharing one inspection_no per GR document
        inspection = QualityInspection(
            inspection_no=get_or_generate_gr_inspection_no(service, document.id),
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
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> WarehouseDocumentPublic:
    document_no = payload.document_no or service._generate_number("GR")
    existing_document = service._db.scalar(
        select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
    )
    if existing_document is not None:
        raise ConflictError(f"Goods receipt document {document_no} already exists.")

    plant = service._get_plant_by_code(payload.plant_code)
    warehouse = service._get_warehouse_by_code(payload.warehouse_code)
    if permitted_warehouse_ids is not None and warehouse.id not in permitted_warehouse_ids:
        raise HTTPException(
            status_code=403,
            detail="You do not have access to this warehouse",
        )
    if warehouse.plant_id != plant.id:
        raise InvalidWarehouseOperationError(
            "warehouse_code does not belong to the selected plant_code"
        )

    supplier = service._get_supplier_by_code(payload.supplier_code)
    today = date.today()
    if payload.posting_date > today:
        raise InvalidWarehouseOperationError("Posting date cannot be later than the current date.")
    if payload.document_date and payload.document_date > today:
        raise InvalidWarehouseOperationError("PO date cannot be later than the current date.")
    if payload.document_date is None:
        raise InvalidWarehouseOperationError("PO date is required.")
    if payload.document_date > payload.posting_date:
        raise InvalidWarehouseOperationError("PO date cannot be later than the posting date.")
    document_date = payload.document_date

    po_no = payload.po_no
    # Legacy import alias: po_reference_no means PO only — never copy reference_no into po_no.
    if not po_no and payload.po_reference_no and payload.po_reference_no != (payload.reference_no or None):
        po_no = payload.po_reference_no
    if not po_no:
        po_no = service._generate_number("PO")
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
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> WarehouseDocumentPublic:
    document = service._get_document_by_types(document_id, ("GOODS_RECEIPT",))
    if permitted_warehouse_ids is not None and document.warehouse_id not in permitted_warehouse_ids:
        raise HTTPException(
            status_code=403,
            detail="You do not have access to this warehouse",
        )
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
        raise InvalidWarehouseOperationError("PO date cannot be later than the current date.")
    if payload.document_date is None:
        raise InvalidWarehouseOperationError("PO date is required.")
    if payload.document_date > payload.posting_date:
        raise InvalidWarehouseOperationError("PO date cannot be later than the posting date.")
    document_date = payload.document_date

    po_no = payload.po_no
    if not po_no and payload.po_reference_no and payload.po_reference_no != (payload.reference_no or None):
        po_no = payload.po_reference_no
    if not po_no:
        existing_po = None
        if isinstance(document.meta_json, dict):
            existing_po = document.meta_json.get("po_no")
        po_no = existing_po or document.external_reference_no or service._generate_number("PO")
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
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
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
                manufacturing_date = service._parse_optional_import_date(
                    service._coalesce_row_value(row, "manufacturing_date")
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

                # Plant resolution / auto-creation
                try:
                    plant = service._get_plant_by_code(plant_code)
                except NotFoundError:
                    plant = service._db.scalar(
                        select(OrgUnit).where(
                            func.lower(OrgUnit.code) == plant_code.lower(),
                            OrgUnit.type == "PLANT",
                        )
                    )
                    if plant is None:
                        plant = OrgUnit(
                            name=f"Plant {plant_code}",
                            code=plant_code,
                            type="PLANT",
                        )
                        service._db.add(plant)
                        service._db.flush()
                        if actor_user_id:
                            actor = service._db.get(User, actor_user_id)
                            if actor and plant not in actor.org_units:
                                actor.org_units.append(plant)

                # Warehouse resolution / auto-creation
                try:
                    warehouse = service._get_warehouse_by_code(warehouse_code)
                except NotFoundError:
                    warehouse = service._db.scalar(
                        select(Warehouse).where(
                            func.lower(Warehouse.warehouse_code) == warehouse_code.lower(),
                            Warehouse.plant_id == plant.id,
                        )
                    )
                    if warehouse is None:
                        warehouse = service._db.scalar(
                            select(Warehouse).where(
                                func.lower(Warehouse.warehouse_code) == warehouse_code.lower()
                            )
                        )
                    if warehouse is None:
                        warehouse = Warehouse(
                            warehouse_code=warehouse_code,
                            warehouse_name=f"Warehouse {warehouse_code}",
                            plant_id=plant.id,
                            is_active=True,
                        )
                        service._db.add(warehouse)
                        service._db.flush()

                if warehouse.plant_id != plant.id:
                    if warehouse.plant_id is None:
                        warehouse.plant_id = plant.id
                        service._db.flush()
                    else:
                        raise ValueError(
                            f"warehouse_code {warehouse.warehouse_code} does not belong to the selected plant_code {plant.code}"
                        )

                if permitted_warehouse_ids is not None:
                    permitted_warehouse_ids.add(warehouse.id)

                # Supplier resolution / auto-creation
                try:
                    supplier = service._get_supplier_by_code(supplier_code)
                except NotFoundError:
                    supplier = service._db.scalar(
                        select(Supplier).where(
                            func.lower(Supplier.supplier_code) == supplier_code.lower()
                        )
                    )
                    if supplier is None:
                        supplier = Supplier(
                            supplier_code=supplier_code,
                            supplier_name=f"Supplier {supplier_code}",
                            is_active=True,
                        )
                        service._db.add(supplier)
                        service._db.flush()

                # Material resolution / auto-creation
                try:
                    material = service._get_material_by_code(material_code)
                except NotFoundError:
                    material = Material(
                        material_code=material_code,
                        material_name=material_name or material_code,
                        material_description=material_description or material_name or material_code,
                        base_uom=base_uom,
                        material_group=material_group or "GENERAL",
                        is_batch_managed=is_batch_managed,
                        is_serial_managed=is_serial_managed,
                        is_active=True,
                    )
                    service._db.add(material)
                    service._db.flush()

                if base_uom_input and material.base_uom.strip().upper() != base_uom_input.strip().upper():
                    raise ValueError(
                        f"base_uom '{base_uom_input}' does not match existing material base_uom '{material.base_uom}' for {material.material_code}"
                    )
                if batch_code is not None and len(batch_code) <= 4:
                    raise ValueError("batch_code must be more than 4 characters")
                if manufacturing_date is not None and manufacturing_date > today:
                    raise ValueError("manufacturing_date cannot be later than the current date.")

                # Movement type resolution
                try:
                    movement_type = service._get_movement_type_by_code(movement_code)
                except NotFoundError:
                    ensure_default_movement_types(service._db)
                    try:
                        movement_type = service._get_movement_type_by_code(movement_code)
                    except NotFoundError:
                        movement_type = service._get_movement_type_by_code("WMSD-101")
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
                                manufacturing_date=manufacturing_date,
                                is_active=True,
                            )
                            _apply_batch_dates(
                                batch,
                                manufacturing_date=manufacturing_date,
                                material=material,
                            )
                            service._db.add(batch)
                        elif manufacturing_date is not None:
                            _apply_batch_dates(
                                batch,
                                manufacturing_date=manufacturing_date,
                                material=material,
                            )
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
                            f"Goods receipt document '{current_document_no}' already exists in WMS."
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
                    meta_json={
                        "import_source": "goods_receipt_excel",
                        "manufacturing_date": manufacturing_date.isoformat() if manufacturing_date else None,
                    },
                )
                service._db.add(item)
                service._db.flush()
                service._db.add(
                    QualityInspection(
                        inspection_no=get_or_generate_gr_inspection_no(service, document.id),
                        document_id=document.id,
                        document_item_id=item.id,
                        plant_id=document.plant_id,
                        warehouse_id=document.warehouse_id,
                        supplier_id=document.supplier_id,
                        material_id=material.id,
                        batch_id=batch.id if batch is not None else None,
                        received_qty=quantity,
                        accepted_qty=Decimal("0"),
                        rejected_qty=Decimal("0"),
                        uom=uom,
                        status="PENDING",
                    )
                )
                service._db.flush()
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
            message = str(exc)
            errors.append(
                ImportRowError(
                    row=row_index,
                    field=field_from_message(message, GOODS_RECEIPT_IMPORT_HEADERS),
                    message=message,
                )
            )

    if success_count > 0:
        service._db.commit()
    else:
        service._db.rollback()

    result = build_import_result(
        total_rows=len(filtered_rows),
        success_count=success_count,
        errors=errors,
    )
    if errors:
        content = build_marked_workbook(
            GOODS_RECEIPT_IMPORT_HEADERS,
            filtered_rows,
            [(error.row, error.field, error.message) for error in errors],
        )
        result.error_workbook_base64 = workbook_to_base64(content)
    return result


def _export_row(document: WarehouseDocument, item: WarehouseDocumentItem) -> dict[str, object]:
    material = item.material
    meta = item.meta_json if isinstance(item.meta_json, dict) else {}
    manufacturing_date = item.batch.manufacturing_date if item.batch is not None else None
    if manufacturing_date is None and meta.get("manufacturing_date"):
        manufacturing_date = meta.get("manufacturing_date")
    return {
        "document_no": document.document_no,
        "posting_date": document.posting_date.isoformat() if document.posting_date else "",
        "document_date": document.document_date.isoformat() if document.document_date else "",
        "plant_code": document.plant.code if document.plant else "",
        "warehouse_code": document.warehouse.warehouse_code if document.warehouse else "",
        "supplier_code": document.supplier.supplier_code if document.supplier else "",
        "po_reference_no": document.external_reference_no or "",
        "line_no": item.line_no,
        "material_code": material.material_code if material else "",
        "material": material.material_name if material else "",
        "material_description": material.material_description if material else "",
        "base_uom": material.base_uom if material else "",
        "material_group": material.material_group or "",
        "is_batch_managed": "Yes" if material and material.is_batch_managed else "No",
        "is_serial_managed": "Yes" if material and material.is_serial_managed else "No",
        "batch_code": item.batch.batch_code if item.batch else "",
        "manufacturing_date": manufacturing_date.isoformat() if hasattr(manufacturing_date, "isoformat") else (manufacturing_date or ""),
        "su_no": item.storage_unit.su_no if item.storage_unit else "",
        "from_bin_code": item.from_bin.bin_code if item.from_bin else "",
        "quantity": item.quantity,
        "uom": item.uom or "",
        "movement_code": item.movement_type.movement_code if item.movement_type else "",
        "item_text": item.item_text or "",
        "remarks": document.remarks or "",
    }


def _export_row_errors(row: dict[str, object]) -> list[tuple[str, str]]:
    problems: list[tuple[str, str]] = []
    required = (
        "document_no",
        "posting_date",
        "plant_code",
        "warehouse_code",
        "supplier_code",
        "line_no",
        "material_code",
        "quantity",
        "uom",
        "movement_code",
    )
    for field in required:
        value = row.get(field)
        if value is None or str(value).strip() == "":
            problems.append((field, f"{field} is required"))
    if str(row.get("is_batch_managed") or "").strip().lower() in {"yes", "true", "1"} and not str(row.get("batch_code") or "").strip():
        problems.append(("batch_code", "batch_code is required for batch-managed material"))
    if str(row.get("batch_code") or "").strip() and len(str(row.get("batch_code") or "").strip()) <= 4:
        problems.append(("batch_code", "batch_code must be more than 4 characters"))
    needs_mfg = str(row.get("is_batch_managed") or "").strip().lower() in {"yes", "true", "1"} or str(
        row.get("is_serial_managed") or ""
    ).strip().lower() in {"yes", "true", "1"}
    if needs_mfg and not str(row.get("manufacturing_date") or "").strip():
        problems.append(("manufacturing_date", "manufacturing_date is required"))
    return problems


def build_goods_receipt_export(
    service: WarehouseOpsService,
    *,
    permitted_warehouse_ids: set[uuid.UUID] | None = None,
) -> bytes:
    if permitted_warehouse_ids is not None and len(permitted_warehouse_ids) == 0:
        workbook = create_template(GOODS_RECEIPT_IMPORT_HEADERS)
        worksheet = workbook.active
        worksheet.title = "data"
        buffer = BytesIO()
        workbook.save(buffer)
        return buffer.getvalue()

    stmt = (
        select(WarehouseDocument)
        .where(WarehouseDocument.document_type == "GOODS_RECEIPT")
        .options(
            selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.material),
            selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.batch),
            selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.storage_unit),
            selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.from_bin),
            selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.movement_type),
            joinedload(WarehouseDocument.plant),
            joinedload(WarehouseDocument.warehouse),
            joinedload(WarehouseDocument.supplier),
        )
        .order_by(WarehouseDocument.posting_date.desc(), WarehouseDocument.document_no.asc())
    )
    if permitted_warehouse_ids is not None:
        stmt = stmt.where(WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
    documents = service._db.scalars(stmt).unique().all()

    rows: list[dict[str, object]] = []
    errors: list[tuple[int, str, str]] = []
    for document in documents:
        for item in sorted(document.items, key=lambda line: item_line_no(line)):
            rows.append(_export_row(document, item))

    for index, row in enumerate(rows, start=2):
        for field, message in _export_row_errors(row):
            errors.append((index, field, message))

    if not rows:
        workbook = create_template(GOODS_RECEIPT_IMPORT_HEADERS)
        worksheet = workbook.active
        worksheet.title = "data"
        buffer = BytesIO()
        workbook.save(buffer)
        return buffer.getvalue()

    return build_marked_workbook(GOODS_RECEIPT_IMPORT_HEADERS, rows, errors)


def item_line_no(item: WarehouseDocumentItem) -> int:
    try:
        return int(item.line_no or 0)
    except (TypeError, ValueError):
        return 0
