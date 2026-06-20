from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation
from io import BytesIO

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.template_generator import create_template
from modules.platform.imports.validation import normalize_code, required_field
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_type.model import StorageType
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
    WarehouseTaskScan,
)
from modules.warehouse.schema import (
    BinTransferConfirmRequest,
    BinTransferCreateRequest,
    EmptyBinPublic,
    GoodsReceiptCreateRequest,
    GoodsReceiptFormBinPublic,
    GoodsReceiptFormMaterialPublic,
    GoodsReceiptFormOptionsPublic,
    GoodsReceiptFormPlantPublic,
    GoodsReceiptFormSupplierPublic,
    GoodsReceiptFormWarehousePublic,
    InventoryQuantPublic,
    MatchedEntityPublic,
    PendingLabelItemPublic,
    PlantTransferConfirmRequest,
    PlantTransferCreateRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
    StorageUnitPublic,
    WarehouseDocumentItemPublic,
    WarehouseDocumentPublic,
    WarehouseLabelPublic,
    WarehouseStockCandidatePublic,
    WarehouseTaskPublic,
)


class InvalidWarehouseOperationError(Exception):
    def __init__(self, message: str) -> None:
        self.message = message
        super().__init__(message)


@dataclass(slots=True)
class BinContext:
    plant: OrgUnit
    warehouse: Warehouse
    storage_location: StorageLocation
    storage_type: StorageType
    bin: Bin


def _utcnow() -> datetime:
    return datetime.now(UTC)


GOODS_RECEIPT_DOCUMENT_TYPES = ("GOODS_RECEIPT",)
PUTAWAY_DOCUMENT_TYPES = ("PUTAWAY", "GOODS_RECEIPT")
ISSUE_DOCUMENT_TYPES = ("ISSUE_ORDER", "ISSUE_RESERVATION")
RETURN_DOCUMENT_TYPES = ("RETURN_ORDER", "RETURN_RESERVATION", "SUPPLIER_RETURN")
TRANSFER_DOCUMENT_TYPES = ("BIN_TRANSFER", "PLANT_TRANSFER")

GOODS_RECEIPT_IMPORT_HEADERS = [
    "document_no",
    "posting_date",
    "document_date",
    "plant_code",
    "warehouse_code",
    "supplier_code",
    "po_reference_no",
    "line_no",
    "material_code",
    "material_name",
    "material_description",
    "base_uom",
    "material_group",
    "is_batch_managed",
    "is_serial_managed",
    "batch_code",
    "su_no",
    "from_bin_code",
    "quantity",
    "uom",
    "movement_code",
    "item_text",
    "remarks",
]

GOODS_RECEIPT_IMPORT_SAMPLE_ROWS = [
    [
        "WMSD-GR-0101",
        "2026-06-18",
        "2026-06-18",
        "TAKEDA",
        "WMSD-WH1",
        "WMSD-SUP-001",
        "PO-WMSD-0101",
        10,
        "WMSD-MAT-001",
        "Demo Raw Material A",
        "New material can be created from GR import",
        "EA",
        "RAW",
        "Yes",
        "No",
        "WMSD-BATCH-0101",
        "WMSD-SU-0101",
        "WMSD-GR-01",
        120,
        "EA",
        "WMSD-101",
        "Demo GR line item 1",
        "Imported from GR Excel template",
    ],
    [
        "WMSD-GR-0101",
        "2026-06-18",
        "2026-06-18",
        "TAKEDA",
        "WMSD-WH1",
        "WMSD-SUP-001",
        "PO-WMSD-0101",
        20,
        "WMSD-MAT-003",
        "Demo Packaging Material C",
        "Second GR line with material details",
        "EA",
        "PKG",
        "Yes",
        "No",
        "WMSD-BATCH-0102",
        "WMSD-SU-0102",
        "WMSD-GR-01",
        60,
        "EA",
        "WMSD-101",
        "Demo GR line item 2",
        "Imported from GR Excel template",
    ],
]

GOODS_RECEIPT_IMPORT_INSTRUCTIONS = [
    ("document_no", "Yes", "Unique GR document number. Rows with the same document_no are grouped into one GR document.", "WMSD-GR-0101"),
    ("posting_date", "Yes", "Goods receipt posting date in YYYY-MM-DD format.", "2026-06-18"),
    ("document_date", "No", "Document date in YYYY-MM-DD format. Defaults to posting_date when blank.", "2026-06-18"),
    ("plant_code", "Yes", "Plant code that owns the warehouse.", "TAKEDA"),
    ("warehouse_code", "Yes", "Warehouse code inside the selected plant.", "WMSD-WH1"),
    ("supplier_code", "Yes", "Vendor or supplier code for the PO receipt.", "WMSD-SUP-001"),
    ("po_reference_no", "Yes", "PO or external reference number shown in the GR list.", "PO-WMSD-0101"),
    ("line_no", "Yes", "Unique line number within the document.", "10"),
    ("material_code", "Yes", "Material master code. Existing materials are linked; new codes can be auto-created from this file.", "WMSD-MAT-001"),
    ("material_name", "Required for new material", "Material name used when material_code does not already exist.", "Demo Raw Material A"),
    ("material_description", "No", "Optional material description for new material creation.", "New material can be created from GR import"),
    ("base_uom", "Required for new material", "Base UOM for a new material. Defaults to the row uom when blank.", "EA"),
    ("material_group", "No", "Optional material group for new material creation.", "RAW"),
    ("is_batch_managed", "No", "Use Yes/No, True/False, or 1/0 when creating a new material. Defaults to Yes when batch_code is filled.", "Yes"),
    ("is_serial_managed", "No", "Use Yes/No, True/False, or 1/0 when creating a new material.", "No"),
    ("batch_code", "Conditional", "Required for batch-managed materials. New batch codes are created automatically.", "WMSD-BATCH-0101"),
    ("su_no", "No", "Storage unit number. New SU numbers are created automatically when missing.", "WMSD-SU-0101"),
    ("from_bin_code", "No", "Receiving or staging bin. Must belong to the warehouse when provided.", "WMSD-GR-01"),
    ("quantity", "Yes", "Received quantity. Must be greater than zero.", "120"),
    ("uom", "Yes", "Unit of measure for the quantity.", "EA"),
    ("movement_code", "No", "Movement type code. Defaults to WMSD-101 when blank.", "WMSD-101"),
    ("item_text", "No", "Optional line description or note.", "Demo GR line item 1"),
    ("remarks", "No", "Optional document-level remarks. Keep the same value for all rows in one document.", "Imported from GR Excel template"),
]


class WarehouseOpsService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _generate_number(self, prefix: str) -> str:
        return f"{prefix}-{datetime.now(UTC).strftime('%Y%m%d%H%M%S%f')}"

    def _get_bin_context(self, bin_id: uuid.UUID) -> BinContext:
        stmt = (
            select(Bin, StorageType, StorageLocation, Warehouse, OrgUnit)
            .join(StorageType, StorageType.id == Bin.storage_type_id)
            .join(StorageLocation, StorageLocation.id == StorageType.storage_location_id)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(OrgUnit, OrgUnit.id == Warehouse.plant_id)
            .where(Bin.id == bin_id)
        )
        row = self._db.execute(stmt).first()
        if row is None:
            raise NotFoundError("Bin", str(bin_id))
        bin_, storage_type, storage_location, warehouse, plant = row
        return BinContext(
            plant=plant,
            warehouse=warehouse,
            storage_location=storage_location,
            storage_type=storage_type,
            bin=bin_,
        )

    def _get_document(self, document_id: uuid.UUID) -> WarehouseDocument:
        stmt = (
            select(WarehouseDocument)
            .options(
                joinedload(WarehouseDocument.plant),
                joinedload(WarehouseDocument.warehouse),
                joinedload(WarehouseDocument.supplier),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.material),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.batch),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.storage_unit),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.from_bin),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.to_bin),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.from_plant),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.to_plant),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.movement_type),
            )
            .where(WarehouseDocument.id == document_id)
        )
        document = self._db.scalar(stmt)
        if document is None:
            raise NotFoundError("WarehouseDocument", str(document_id))
        return document

    def _get_document_by_types(
        self,
        document_id: uuid.UUID,
        allowed_types: tuple[str, ...],
    ) -> WarehouseDocument:
        document = self._get_document(document_id)
        if document.document_type not in allowed_types:
            raise InvalidWarehouseOperationError(
                f"Document {document.document_no!r} is not valid for this warehouse flow."
            )
        return document

    def _get_plant_by_code(self, plant_code: str) -> OrgUnit:
        normalized_code = normalize_code(plant_code)
        plant = self._db.scalar(
            select(OrgUnit).where(
                OrgUnit.code == normalized_code,
                OrgUnit.type == "PLANT",
            )
        )
        if plant is None:
            raise NotFoundError("Plant", normalized_code)
        return plant

    def _get_warehouse_by_code(self, warehouse_code: str) -> Warehouse:
        normalized_code = normalize_code(warehouse_code)
        warehouse = self._db.scalar(
            select(Warehouse)
            .options(joinedload(Warehouse.plant))
            .where(Warehouse.warehouse_code == normalized_code)
        )
        if warehouse is None:
            raise NotFoundError("Warehouse", normalized_code)
        return warehouse

    def _get_supplier_by_code(self, supplier_code: str) -> Supplier:
        normalized_code = normalize_code(supplier_code)
        supplier = self._db.scalar(
            select(Supplier).where(Supplier.supplier_code == normalized_code)
        )
        if supplier is None:
            raise NotFoundError("Supplier", normalized_code)
        return supplier

    def _get_material_by_code(self, material_code: str) -> Material:
        normalized_code = normalize_code(material_code)
        material = self._db.scalar(
            select(Material).where(Material.material_code == normalized_code)
        )
        if material is None:
            raise NotFoundError("Material", normalized_code)
        return material

    def _get_movement_type_by_code(self, movement_code: str) -> MovementType:
        normalized_code = normalize_code(movement_code)
        movement = self._db.scalar(
            select(MovementType).where(MovementType.movement_code == normalized_code)
        )
        if movement is None and "-" not in normalized_code:
            movement = self._db.scalar(
                select(MovementType).where(
                    MovementType.movement_code.like(f"%-{normalized_code}")
                )
            )
        if movement is None:
            raise NotFoundError("MovementType", normalized_code)
        return movement

    def _get_bin_by_code(self, bin_code: str) -> Bin:
        normalized_code = normalize_code(bin_code)
        bin_ = self._db.scalar(
            select(Bin)
            .options(joinedload(Bin.storage_type).joinedload(StorageType.storage_location))
            .where(Bin.bin_code == normalized_code)
        )
        if bin_ is None:
            raise NotFoundError("Bin", normalized_code)
        return bin_

    def _clean_optional_text(self, value: object | None) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    def _normalize_optional_code(self, value: object | None) -> str | None:
        text = self._clean_optional_text(value)
        return normalize_code(text) if text is not None else None

    def _coalesce_row_value(self, row: dict[str, object], *keys: str) -> object | None:
        for key in keys:
            if key in row and row[key] not in (None, ""):
                return row[key]
        return None

    def _parse_import_date(self, value: object | None, field_name: str) -> date:
        raw_value = required_field(value, field_name)
        if isinstance(value, datetime):
            return value.date()
        if isinstance(value, date):
            return value
        text = raw_value.strip()
        try:
            return date.fromisoformat(text)
        except ValueError:
            pass
        for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d"):
            try:
                return datetime.strptime(text, fmt).date()
            except ValueError:
                pass
        raise ValueError(f"{field_name} must be a valid date in YYYY-MM-DD format")

    def _parse_optional_import_date(self, value: object | None) -> date | None:
        if self._clean_optional_text(value) is None and not isinstance(value, (date, datetime)):
            return None
        return self._parse_import_date(value, "document_date")

    def _parse_import_line_no(self, value: object | None) -> int:
        raw_value = required_field(value, "line_no")
        try:
            if isinstance(value, float):
                if not value.is_integer():
                    raise ValueError
                return int(value)
            return int(str(raw_value).strip())
        except ValueError as exc:
            raise ValueError("line_no must be a whole number") from exc

    def _parse_import_quantity(self, value: object | None) -> Decimal:
        raw_value = required_field(value, "quantity")
        try:
            quantity = Decimal(str(raw_value).strip())
        except (InvalidOperation, ValueError) as exc:
            raise ValueError("quantity must be a valid number") from exc
        if quantity <= 0:
            raise ValueError("quantity must be greater than zero")
        return quantity

    def _parse_import_bool(self, value: object | None, *, default: bool = False) -> bool:
        text = self._clean_optional_text(value)
        if text is None:
            return default

        normalized = text.strip().lower()
        if normalized in {"1", "true", "yes", "y"}:
            return True
        if normalized in {"0", "false", "no", "n"}:
            return False
        raise ValueError("Boolean fields must use Yes/No, True/False, or 1/0")

    def _build_goods_receipt_header_signature(
        self,
        *,
        posting_date: date,
        document_date: date,
        plant_id: int,
        warehouse_id: uuid.UUID,
        supplier_id: uuid.UUID,
        po_reference_no: str,
        remarks: str | None,
    ) -> tuple[object, ...]:
        return (
            posting_date,
            document_date,
            plant_id,
            warehouse_id,
            supplier_id,
            po_reference_no,
            remarks or "",
        )

    def build_goods_receipt_import_template(self) -> bytes:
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

    def _get_task(self, task_id: uuid.UUID) -> WarehouseTask:
        stmt = (
            select(WarehouseTask)
            .options(
                joinedload(WarehouseTask.document),
                joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.material),
                joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.batch),
                joinedload(WarehouseTask.warehouse),
                joinedload(WarehouseTask.from_bin),
                joinedload(WarehouseTask.to_bin),
                joinedload(WarehouseTask.material),
                joinedload(WarehouseTask.batch),
                joinedload(WarehouseTask.storage_unit),
            )
            .where(WarehouseTask.id == task_id)
        )
        task = self._db.scalar(stmt)
        if task is None:
            raise NotFoundError("WarehouseTask", str(task_id))
        return task

    def _get_storage_unit_by_no(self, su_no: str) -> StorageUnit:
        stmt = (
            select(StorageUnit)
            .options(joinedload(StorageUnit.warehouse), joinedload(StorageUnit.current_bin))
            .where(StorageUnit.su_no == su_no)
        )
        su = self._db.scalar(stmt)
        if su is None:
            raise NotFoundError("StorageUnit", su_no)
        return su

    def _get_material_batch_by_code(
        self,
        *,
        material_id: uuid.UUID,
        batch_code: str,
    ) -> MaterialBatch:
        normalized_code = normalize_code(batch_code)
        batch = self._db.scalar(
            select(MaterialBatch).where(
                MaterialBatch.material_id == material_id,
                MaterialBatch.batch_code == normalized_code,
            )
        )
        if batch is None:
            raise NotFoundError("MaterialBatch", normalized_code)
        return batch

    def _resolve_bin_transfer_source_quant(
        self,
        *,
        source_bin_id: uuid.UUID,
        warehouse_id: uuid.UUID,
        material_id: uuid.UUID,
        batch_id: uuid.UUID | None,
        storage_unit_id: uuid.UUID | None,
    ) -> InventoryQuant:
        stmt = (
            select(InventoryQuant)
            .options(
                joinedload(InventoryQuant.batch),
                joinedload(InventoryQuant.storage_unit),
            )
            .where(
                InventoryQuant.bin_id == source_bin_id,
                InventoryQuant.warehouse_id == warehouse_id,
                InventoryQuant.material_id == material_id,
                InventoryQuant.available_qty > 0,
            )
            .order_by(InventoryQuant.updated_at.desc())
        )
        if batch_id is not None:
            stmt = stmt.where(InventoryQuant.batch_id == batch_id)
        if storage_unit_id is not None:
            stmt = stmt.where(InventoryQuant.storage_unit_id == storage_unit_id)

        candidates = self._db.scalars(stmt).all()
        if not candidates:
            raise InvalidWarehouseOperationError(
                "No available stock was found in the selected source bin for this material."
            )
        if len(candidates) > 1:
            if batch_id is None and storage_unit_id is None:
                raise InvalidWarehouseOperationError(
                    "Multiple stock buckets were found in the source bin. Provide batch_code or su_no."
                )
            if batch_id is None:
                raise InvalidWarehouseOperationError(
                    "Multiple batches were found in the source bin. Provide batch_code."
                )
            if storage_unit_id is None:
                raise InvalidWarehouseOperationError(
                    "Multiple storage units were found in the source bin. Provide su_no."
                )
            raise InvalidWarehouseOperationError(
                "Multiple source stock buckets were found for the selected material."
            )
        return candidates[0]

    def _get_label(self, label_no: str) -> WarehouseLabel:
        stmt = (
            select(WarehouseLabel)
            .options(
                joinedload(WarehouseLabel.document),
                joinedload(WarehouseLabel.document_item),
                joinedload(WarehouseLabel.storage_unit),
                joinedload(WarehouseLabel.material),
                joinedload(WarehouseLabel.batch),
            )
            .where(WarehouseLabel.label_no == label_no)
        )
        label = self._db.scalar(stmt)
        if label is None:
            raise NotFoundError("WarehouseLabel", label_no)
        return label

    def _get_pi_item(self, item_id: uuid.UUID) -> PhysicalInventoryItem:
        stmt = (
            select(PhysicalInventoryItem)
            .options(
                joinedload(PhysicalInventoryItem.document),
                joinedload(PhysicalInventoryItem.bin),
                joinedload(PhysicalInventoryItem.material),
                joinedload(PhysicalInventoryItem.batch),
                joinedload(PhysicalInventoryItem.storage_unit),
            )
            .where(PhysicalInventoryItem.id == item_id)
        )
        item = self._db.scalar(stmt)
        if item is None:
            raise NotFoundError("PhysicalInventoryItem", str(item_id))
        return item

    def _get_pi_document(self, document_id: uuid.UUID) -> PhysicalInventoryDocument:
        stmt = (
            select(PhysicalInventoryDocument)
            .options(
                joinedload(PhysicalInventoryDocument.plant),
                joinedload(PhysicalInventoryDocument.warehouse),
                selectinload(PhysicalInventoryDocument.items).joinedload(PhysicalInventoryItem.bin),
                selectinload(PhysicalInventoryDocument.items).joinedload(PhysicalInventoryItem.material),
                selectinload(PhysicalInventoryDocument.items).joinedload(PhysicalInventoryItem.batch),
                selectinload(PhysicalInventoryDocument.items).joinedload(PhysicalInventoryItem.storage_unit),
            )
            .where(PhysicalInventoryDocument.id == document_id)
        )
        document = self._db.scalar(stmt)
        if document is None:
            raise NotFoundError("PhysicalInventoryDocument", str(document_id))
        return document

    @staticmethod
    def _document_target_quantity(item: WarehouseDocumentItem) -> Decimal:
        raw = item.open_quantity if item.open_quantity is not None else item.quantity
        return Decimal(raw)

    @classmethod
    def _remaining_document_quantity(cls, item: WarehouseDocumentItem) -> Decimal:
        return cls._document_target_quantity(item) - Decimal(item.processed_quantity)

    @staticmethod
    def _remaining_task_quantity(task: WarehouseTask) -> Decimal:
        return Decimal(task.planned_qty) - Decimal(task.confirmed_qty)

    @staticmethod
    def _normalize_optional_code(value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized.upper() or None

    def _serialize_quant(self, quant: InventoryQuant) -> InventoryQuantPublic:
        return InventoryQuantPublic(
            id=quant.id,
            plant_id=quant.plant_id,
            plant_code=quant.plant.code if quant.plant else None,
            plant_name=quant.plant.name if quant.plant else None,
            warehouse_id=quant.warehouse_id,
            warehouse_code=quant.warehouse.warehouse_code if quant.warehouse else None,
            warehouse_name=quant.warehouse.warehouse_name if quant.warehouse else None,
            storage_location_id=quant.storage_location_id,
            storage_location_code=quant.storage_location.storage_location_code if quant.storage_location else None,
            storage_location_name=quant.storage_location.storage_location_name if quant.storage_location else None,
            storage_type_id=quant.storage_type_id,
            storage_type_code=quant.storage_type.storage_type_code if quant.storage_type else None,
            storage_type_name=quant.storage_type.storage_type_name if quant.storage_type else None,
            bin_id=quant.bin_id,
            bin_code=quant.bin.bin_code if quant.bin else None,
            material_id=quant.material_id,
            material_code=quant.material.material_code,
            material_name=quant.material.material_name,
            batch_id=quant.batch_id,
            batch_code=quant.batch.batch_code if quant.batch else None,
            storage_unit_id=quant.storage_unit_id,
            su_no=quant.storage_unit.su_no if quant.storage_unit else None,
            supplier_id=quant.supplier_id,
            supplier_code=quant.supplier.supplier_code if quant.supplier else None,
            supplier_name=quant.supplier.supplier_name if quant.supplier else None,
            stock_category=quant.stock_category,
            special_stock_indicator=quant.special_stock_indicator,
            available_qty=quant.available_qty,
            allocated_qty=quant.allocated_qty,
            blocked_qty=quant.blocked_qty,
            uom=quant.uom,
            last_inventory_date=quant.last_inventory_date,
            updated_at=quant.updated_at,
        )

    def _serialize_storage_unit(self, su: StorageUnit) -> StorageUnitPublic:
        return StorageUnitPublic(
            id=su.id,
            su_no=su.su_no,
            storage_unit_type=su.storage_unit_type,
            warehouse_id=su.warehouse_id,
            warehouse_code=su.warehouse.warehouse_code if su.warehouse else None,
            current_bin_id=su.current_bin_id,
            current_bin_code=su.current_bin.bin_code if su.current_bin else None,
            status=su.status,
            is_locked=su.is_locked,
            last_inventory_date=su.last_inventory_date,
            created_at=su.created_at,
            updated_at=su.updated_at,
        )

    def _serialize_label(self, label: WarehouseLabel) -> WarehouseLabelPublic:
        return WarehouseLabelPublic(
            id=label.id,
            label_no=label.label_no,
            document_id=label.document_id,
            document_no=label.document.document_no if label.document else None,
            document_item_id=label.document_item_id,
            line_no=label.document_item.line_no if label.document_item else None,
            storage_unit_id=label.storage_unit_id,
            su_no=label.storage_unit.su_no if label.storage_unit else None,
            material_id=label.material_id,
            material_code=label.material.material_code,
            material_name=label.material.material_name,
            batch_id=label.batch_id,
            batch_code=label.batch.batch_code if label.batch else None,
            quantity=label.quantity,
            uom=label.uom,
            print_count=label.print_count,
            last_printed_at=label.last_printed_at,
            last_reprint_reason=label.last_reprint_reason,
            status=label.status,
        )

    def _serialize_task(self, task: WarehouseTask) -> WarehouseTaskPublic:
        item = task.document_item
        material = task.material or (item.material if item else None)
        batch = task.batch or (item.batch if item else None)
        storage_unit = task.storage_unit or (item.storage_unit if item else None)
        return WarehouseTaskPublic(
            id=task.id,
            task_no=task.task_no,
            task_type=task.task_type,
            status=task.status,
            document_id=task.document_id,
            document_no=task.document.document_no if task.document else None,
            document_item_id=task.document_item_id,
            line_no=item.line_no if item else None,
            warehouse_id=task.warehouse_id,
            warehouse_code=task.warehouse.warehouse_code if task.warehouse else None,
            from_bin_id=task.from_bin_id,
            from_bin_code=task.from_bin.bin_code if task.from_bin else None,
            to_bin_id=task.to_bin_id,
            to_bin_code=task.to_bin.bin_code if task.to_bin else None,
            material_id=task.material_id or (item.material_id if item else None),
            material_code=material.material_code if material else None,
            material_name=material.material_name if material else None,
            batch_id=task.batch_id or (item.batch_id if item else None),
            batch_code=batch.batch_code if batch else None,
            storage_unit_id=task.storage_unit_id or (item.storage_unit_id if item else None),
            su_no=storage_unit.su_no if storage_unit else None,
            planned_qty=task.planned_qty,
            confirmed_qty=task.confirmed_qty,
            uom=task.uom,
            assigned_to_user_id=task.assigned_to_user_id,
            priority=task.priority,
            due_at=task.due_at,
            confirmed_at=task.confirmed_at,
            confirmed_by_user_id=task.confirmed_by_user_id,
            exception_code=task.exception_code,
            exception_note=task.exception_note,
            created_at=task.created_at,
            updated_at=task.updated_at,
        )

    def _serialize_pi_item(self, item: PhysicalInventoryItem) -> PhysicalInventoryItemPublic:
        return PhysicalInventoryItemPublic(
            id=item.id,
            document_id=item.document_id,
            pi_no=item.document.pi_no,
            bin_id=item.bin_id,
            bin_code=item.bin.bin_code,
            material_id=item.material_id,
            material_code=item.material.material_code,
            material_name=item.material.material_name,
            batch_id=item.batch_id,
            batch_code=item.batch.batch_code if item.batch else None,
            storage_unit_id=item.storage_unit_id,
            su_no=item.storage_unit.su_no if item.storage_unit else None,
            book_qty=item.book_qty,
            counted_qty=item.counted_qty,
            variance_qty=item.variance_qty,
            uom=item.uom,
            count_status=item.count_status,
            counted_by_user_id=item.counted_by_user_id,
            counted_at=item.counted_at,
            verified_by_user_id=item.verified_by_user_id,
            verified_at=item.verified_at,
            remarks=item.remarks,
        )

    def _serialize_document_item(
        self,
        item: WarehouseDocumentItem,
    ) -> WarehouseDocumentItemPublic:
        document = item.document
        return WarehouseDocumentItemPublic(
            id=item.id,
            document_id=item.document_id,
            document_no=document.document_no if document else None,
            document_type=document.document_type if document else None,
            line_no=item.line_no,
            material_id=item.material_id,
            material_code=item.material.material_code,
            material_name=item.material.material_name,
            batch_id=item.batch_id,
            batch_code=item.batch.batch_code if item.batch else None,
            storage_unit_id=item.storage_unit_id,
            su_no=item.storage_unit.su_no if item.storage_unit else None,
            from_bin_id=item.from_bin_id,
            from_bin_code=item.from_bin.bin_code if item.from_bin else None,
            to_bin_id=item.to_bin_id,
            to_bin_code=item.to_bin.bin_code if item.to_bin else None,
            from_plant_id=item.from_plant_id,
            from_plant_code=item.from_plant.code if item.from_plant else None,
            from_plant_name=item.from_plant.name if item.from_plant else None,
            to_plant_id=item.to_plant_id,
            to_plant_code=item.to_plant.code if item.to_plant else None,
            to_plant_name=item.to_plant.name if item.to_plant else None,
            quantity=item.quantity,
            open_quantity=item.open_quantity,
            processed_quantity=item.processed_quantity,
            uom=item.uom,
            movement_type_id=item.movement_type_id,
            movement_code=item.movement_type.movement_code if item.movement_type else None,
            movement_name=item.movement_type.movement_name if item.movement_type else None,
            external_item_ref=item.external_item_ref,
            item_text=item.item_text,
            status=item.status,
            meta_json=item.meta_json,
            created_at=item.created_at,
            updated_at=item.updated_at,
        )

    def _serialize_document(self, document: WarehouseDocument) -> WarehouseDocumentPublic:
        item_count = len(document.items)
        open_item_count = sum(1 for item in document.items if item.status != "COMPLETED")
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
            posting_date=document.posting_date,
            document_date=document.document_date,
            supplier_id=document.supplier_id,
            supplier_code=document.supplier.supplier_code if document.supplier else None,
            supplier_name=document.supplier.supplier_name if document.supplier else None,
            requested_by_user_id=document.requested_by_user_id,
            approved_by_user_id=document.approved_by_user_id,
            remarks=document.remarks,
            meta_json=document.meta_json,
            item_count=item_count,
            open_item_count=open_item_count,
            created_at=document.created_at,
            updated_at=document.updated_at,
        )

    def _serialize_goods_receipt_form_plant(self, plant: OrgUnit) -> GoodsReceiptFormPlantPublic:
        return GoodsReceiptFormPlantPublic(
            id=plant.id,
            code=plant.code,
            name=plant.name,
        )

    def _serialize_goods_receipt_form_warehouse(
        self,
        warehouse: Warehouse,
    ) -> GoodsReceiptFormWarehousePublic:
        return GoodsReceiptFormWarehousePublic(
            id=warehouse.id,
            warehouse_code=warehouse.warehouse_code,
            warehouse_name=warehouse.warehouse_name,
            plant_id=warehouse.plant_id,
            plant_code=warehouse.plant.code if warehouse.plant else None,
        )

    def _serialize_goods_receipt_form_supplier(
        self,
        supplier: Supplier,
    ) -> GoodsReceiptFormSupplierPublic:
        return GoodsReceiptFormSupplierPublic(
            id=supplier.id,
            supplier_code=supplier.supplier_code,
            supplier_name=supplier.supplier_name,
        )

    def _serialize_goods_receipt_form_material(
        self,
        material: Material,
    ) -> GoodsReceiptFormMaterialPublic:
        return GoodsReceiptFormMaterialPublic(
            id=material.id,
            material_code=material.material_code,
            material_name=material.material_name,
            material_description=material.material_description,
            base_uom=material.base_uom,
            material_group=material.material_group,
            is_batch_managed=material.is_batch_managed,
            is_serial_managed=material.is_serial_managed,
        )

    def _serialize_goods_receipt_form_bin(self, bin_: Bin) -> GoodsReceiptFormBinPublic:
        storage_type = bin_.storage_type
        storage_location = storage_type.storage_location if storage_type else None
        warehouse = storage_location.warehouse if storage_location else None
        plant = warehouse.plant if warehouse else None
        if storage_type is None or storage_location is None or warehouse is None or plant is None:
            raise InvalidWarehouseOperationError(
                f"Bin {bin_.bin_code} is missing warehouse hierarchy data."
            )
        return GoodsReceiptFormBinPublic(
            id=bin_.id,
            bin_code=bin_.bin_code,
            bin_name=bin_.bin_name,
            warehouse_id=warehouse.id,
            warehouse_code=warehouse.warehouse_code,
            plant_id=plant.id,
            plant_code=plant.code,
        )

    def _serialize_stock_candidate(
        self,
        item: WarehouseDocumentItem,
        quant: InventoryQuant,
    ) -> WarehouseStockCandidatePublic:
        requested_qty = self._document_target_quantity(item)
        remaining_qty = self._remaining_document_quantity(item)
        return WarehouseStockCandidatePublic(
            document_item_id=item.id,
            document_line_no=item.line_no,
            quant_id=quant.id,
            warehouse_id=quant.warehouse_id,
            warehouse_code=quant.warehouse.warehouse_code if quant.warehouse else None,
            warehouse_name=quant.warehouse.warehouse_name if quant.warehouse else None,
            storage_location_id=quant.storage_location_id,
            storage_location_code=(
                quant.storage_location.storage_location_code
                if quant.storage_location
                else None
            ),
            storage_location_name=(
                quant.storage_location.storage_location_name
                if quant.storage_location
                else None
            ),
            storage_type_id=quant.storage_type_id,
            storage_type_code=quant.storage_type.storage_type_code if quant.storage_type else None,
            storage_type_name=quant.storage_type.storage_type_name if quant.storage_type else None,
            bin_id=quant.bin_id,
            bin_code=quant.bin.bin_code if quant.bin else None,
            material_id=quant.material_id,
            material_code=quant.material.material_code,
            material_name=quant.material.material_name,
            batch_id=quant.batch_id,
            batch_code=quant.batch.batch_code if quant.batch else None,
            storage_unit_id=quant.storage_unit_id,
            su_no=quant.storage_unit.su_no if quant.storage_unit else None,
            available_qty=quant.available_qty,
            requested_qty=requested_qty,
            remaining_qty=remaining_qty,
            uom=quant.uom,
            inventory_date=quant.last_inventory_date,
        )

    def _serialize_pi_document(
        self,
        document: PhysicalInventoryDocument,
    ) -> PhysicalInventoryDocumentPublic:
        item_count = len(document.items)
        counted_item_count = sum(1 for item in document.items if item.counted_qty is not None)
        verified_item_count = sum(1 for item in document.items if item.count_status == "VERIFIED")
        return PhysicalInventoryDocumentPublic(
            id=document.id,
            pi_no=document.pi_no,
            plant_id=document.plant_id,
            plant_code=document.plant.code if document.plant else None,
            plant_name=document.plant.name if document.plant else None,
            warehouse_id=document.warehouse_id,
            warehouse_code=document.warehouse.warehouse_code if document.warehouse else None,
            warehouse_name=document.warehouse.warehouse_name if document.warehouse else None,
            status=document.status,
            freeze_book_qty=document.freeze_book_qty,
            count_due_date=document.count_due_date,
            created_by_user_id=document.created_by_user_id,
            verified_by_user_id=document.verified_by_user_id,
            item_count=item_count,
            counted_item_count=counted_item_count,
            verified_item_count=verified_item_count,
            created_at=document.created_at,
            updated_at=document.updated_at,
        )

    @staticmethod
    def _set_item_status_from_progress(item: WarehouseDocumentItem) -> None:
        target_qty = WarehouseOpsService._document_target_quantity(item)
        item.status = "COMPLETED" if Decimal(item.processed_quantity) >= target_qty else "IN_PROGRESS"

    @staticmethod
    def _set_document_status_from_items(document: WarehouseDocument) -> None:
        if not document.items:
            return
        if all(item.status == "COMPLETED" for item in document.items):
            document.status = "COMPLETED"
            return
        if any(item.status in {"IN_PROGRESS", "COMPLETED"} for item in document.items):
            document.status = "IN_PROGRESS"
            return
        document.status = "OPEN"

    def list_inventory_quants(
        self,
        *,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        storage_location_id: uuid.UUID | None = None,
        storage_type_id: uuid.UUID | None = None,
        bin_id: uuid.UUID | None = None,
        material_code: str | None = None,
        batch_code: str | None = None,
        su_no: str | None = None,
        supplier_code: str | None = None,
        only_positive: bool = True,
        limit: int = 200,
    ) -> list[InventoryQuantPublic]:
        stmt: Select[tuple[InventoryQuant]] = (
            select(InventoryQuant)
            .options(
                joinedload(InventoryQuant.plant),
                joinedload(InventoryQuant.warehouse),
                joinedload(InventoryQuant.storage_location),
                joinedload(InventoryQuant.storage_type),
                joinedload(InventoryQuant.bin),
                joinedload(InventoryQuant.material),
                joinedload(InventoryQuant.batch),
                joinedload(InventoryQuant.storage_unit),
                joinedload(InventoryQuant.supplier),
            )
            .order_by(InventoryQuant.updated_at.desc())
            .limit(limit)
        )

        if plant_id is not None:
            stmt = stmt.where(InventoryQuant.plant_id == plant_id)
        if warehouse_id is not None:
            stmt = stmt.where(InventoryQuant.warehouse_id == warehouse_id)
        if storage_location_id is not None:
            stmt = stmt.where(InventoryQuant.storage_location_id == storage_location_id)
        if storage_type_id is not None:
            stmt = stmt.where(InventoryQuant.storage_type_id == storage_type_id)
        if bin_id is not None:
            stmt = stmt.where(InventoryQuant.bin_id == bin_id)
        if only_positive:
            stmt = stmt.where(InventoryQuant.available_qty > 0)
        if material_code is not None:
            stmt = stmt.join(InventoryQuant.material).where(Material.material_code == material_code.strip().upper())
        if batch_code is not None:
            stmt = stmt.join(InventoryQuant.batch).where(MaterialBatch.batch_code == batch_code.strip().upper())
        if su_no is not None:
            stmt = stmt.join(InventoryQuant.storage_unit).where(StorageUnit.su_no == su_no.strip().upper())
        if supplier_code is not None:
            stmt = stmt.join(InventoryQuant.supplier).where(Supplier.supplier_code == supplier_code.strip().upper())

        return [self._serialize_quant(row) for row in self._db.scalars(stmt).all()]

    def list_empty_bins(
        self,
        *,
        warehouse_id: uuid.UUID | None = None,
        storage_location_id: uuid.UUID | None = None,
        storage_type_id: uuid.UUID | None = None,
        limit: int = 200,
    ) -> list[EmptyBinPublic]:
        occupied_bin_ids = (
            select(InventoryQuant.bin_id)
            .where(
                InventoryQuant.bin_id.is_not(None),
                InventoryQuant.available_qty > 0,
            )
            .distinct()
        )

        stmt = (
            select(Bin, StorageType, StorageLocation, Warehouse, OrgUnit)
            .join(StorageType, StorageType.id == Bin.storage_type_id)
            .join(StorageLocation, StorageLocation.id == StorageType.storage_location_id)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(OrgUnit, OrgUnit.id == Warehouse.plant_id)
            .where(~Bin.id.in_(occupied_bin_ids))
            .order_by(Warehouse.warehouse_code.asc(), StorageLocation.storage_location_code.asc(), Bin.bin_code.asc())
            .limit(limit)
        )
        if warehouse_id is not None:
            stmt = stmt.where(Warehouse.id == warehouse_id)
        if storage_location_id is not None:
            stmt = stmt.where(StorageLocation.id == storage_location_id)
        if storage_type_id is not None:
            stmt = stmt.where(StorageType.id == storage_type_id)

        results: list[EmptyBinPublic] = []
        for bin_, storage_type, storage_location, warehouse, plant in self._db.execute(stmt).all():
            results.append(
                EmptyBinPublic(
                    bin_id=bin_.id,
                    bin_code=bin_.bin_code,
                    bin_name=bin_.bin_name,
                    storage_type_id=storage_type.id,
                    storage_type_code=storage_type.storage_type_code,
                    storage_type_name=storage_type.storage_type_name,
                    storage_location_id=storage_location.id,
                    storage_location_code=storage_location.storage_location_code,
                    storage_location_name=storage_location.storage_location_name,
                    warehouse_id=warehouse.id,
                    warehouse_code=warehouse.warehouse_code,
                    warehouse_name=warehouse.warehouse_name,
                    plant_id=plant.id,
                    plant_code=plant.code,
                    plant_name=plant.name,
                )
            )
        return results

    def list_labels(
        self,
        *,
        label_no: str | None = None,
        document_no: str | None = None,
        material_code: str | None = None,
        su_no: str | None = None,
        limit: int = 200,
    ) -> list[WarehouseLabelPublic]:
        stmt = (
            select(WarehouseLabel)
            .options(
                joinedload(WarehouseLabel.document),
                joinedload(WarehouseLabel.document_item),
                joinedload(WarehouseLabel.storage_unit),
                joinedload(WarehouseLabel.material),
                joinedload(WarehouseLabel.batch),
            )
            .order_by(WarehouseLabel.created_at.desc())
            .limit(limit)
        )
        if label_no is not None:
            stmt = stmt.where(WarehouseLabel.label_no.ilike(f"%{label_no.strip()}%"))
        if document_no is not None:
            stmt = stmt.join(WarehouseLabel.document).where(
                WarehouseDocument.document_no.ilike(f"%{document_no.strip()}%")
            )
        if material_code is not None:
            stmt = stmt.join(WarehouseLabel.material).where(
                Material.material_code == material_code.strip().upper()
            )
        if su_no is not None:
            stmt = stmt.join(WarehouseLabel.storage_unit).where(
                StorageUnit.su_no == su_no.strip().upper()
            )
        return [self._serialize_label(label) for label in self._db.scalars(stmt).all()]

    def list_documents(
        self,
        *,
        document_types: tuple[str, ...],
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        document_no: str | None = None,
        external_reference_no: str | None = None,
        material_code: str | None = None,
        limit: int = 200,
    ) -> list[WarehouseDocumentPublic]:
        stmt = (
            select(WarehouseDocument)
            .options(
                joinedload(WarehouseDocument.plant),
                joinedload(WarehouseDocument.warehouse),
                joinedload(WarehouseDocument.supplier),
                selectinload(WarehouseDocument.items),
            )
            .where(WarehouseDocument.document_type.in_(document_types))
            .order_by(WarehouseDocument.created_at.desc())
            .limit(limit)
        )
        if status_filter is not None:
            stmt = stmt.where(WarehouseDocument.status == status_filter.strip().upper())
        if plant_id is not None:
            stmt = stmt.where(WarehouseDocument.plant_id == plant_id)
        if warehouse_id is not None:
            stmt = stmt.where(WarehouseDocument.warehouse_id == warehouse_id)
        if document_no is not None:
            stmt = stmt.where(WarehouseDocument.document_no.ilike(f"%{document_no.strip()}%"))
        if external_reference_no is not None:
            stmt = stmt.where(
                WarehouseDocument.external_reference_no.ilike(
                    f"%{external_reference_no.strip()}%"
                )
            )
        if material_code is not None:
            stmt = (
                stmt.join(WarehouseDocument.items)
                .join(WarehouseDocumentItem.material)
                .where(Material.material_code == material_code.strip().upper())
                .distinct()
            )
        documents = self._db.scalars(stmt).all()
        return [self._serialize_document(document) for document in documents]

    def build_goods_receipt_form_options(self) -> GoodsReceiptFormOptionsPublic:
        plants = self._db.scalars(
            select(OrgUnit)
            .where(OrgUnit.type == "PLANT")
            .order_by(OrgUnit.code.asc())
        ).all()
        warehouses = self._db.scalars(
            select(Warehouse)
            .options(joinedload(Warehouse.plant))
            .order_by(Warehouse.warehouse_code.asc())
        ).all()
        suppliers = self._db.scalars(
            select(Supplier)
            .where(Supplier.is_active.is_(True))
            .order_by(Supplier.supplier_code.asc())
        ).all()
        materials = self._db.scalars(
            select(Material)
            .where(Material.is_active.is_(True))
            .order_by(Material.material_code.asc())
            .limit(250)
        ).all()
        bins = self._db.scalars(
            select(Bin)
            .options(
                joinedload(Bin.storage_type)
                .joinedload(StorageType.storage_location)
                .joinedload(StorageLocation.warehouse)
                .joinedload(Warehouse.plant)
            )
            .order_by(Bin.bin_code.asc())
            .limit(300)
        ).all()
        return GoodsReceiptFormOptionsPublic(
            plants=[self._serialize_goods_receipt_form_plant(plant) for plant in plants],
            warehouses=[self._serialize_goods_receipt_form_warehouse(warehouse) for warehouse in warehouses],
            suppliers=[self._serialize_goods_receipt_form_supplier(supplier) for supplier in suppliers],
            materials=[self._serialize_goods_receipt_form_material(material) for material in materials],
            bins=[self._serialize_goods_receipt_form_bin(bin_) for bin_ in bins],
        )

    def create_goods_receipt(
        self,
        payload: GoodsReceiptCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        document_no = payload.document_no or self._generate_number("GR")
        existing_document = self._db.scalar(
            select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
        )
        if existing_document is not None:
            raise ConflictError(f"Goods receipt document {document_no} already exists.")

        plant = self._get_plant_by_code(payload.plant_code)
        warehouse = self._get_warehouse_by_code(payload.warehouse_code)
        if warehouse.plant_id != plant.id:
            raise InvalidWarehouseOperationError(
                "warehouse_code does not belong to the selected plant_code"
            )

        supplier = self._get_supplier_by_code(payload.supplier_code)
        document_date = payload.document_date or payload.posting_date

        document = WarehouseDocument(
            document_no=document_no,
            document_type="GOODS_RECEIPT",
            status="OPEN",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            source_system="MANUAL",
            external_reference_no=payload.po_reference_no,
            posting_date=payload.posting_date,
            document_date=document_date,
            supplier_id=supplier.id,
            requested_by_user_id=actor_user_id,
            remarks=payload.remarks,
            meta_json={"source": "goods_receipt_popup"},
        )
        self._db.add(document)
        self._db.flush()

        used_line_numbers: set[int] = set()

        for index, row in enumerate(payload.items, start=1):
            line_no = index * 10
            while line_no in used_line_numbers:
                line_no += 10
            used_line_numbers.add(line_no)

            try:
                material = self._get_material_by_code(row.material_code)
            except NotFoundError:
                base_uom = row.base_uom or row.uom
                if row.material_name is None:
                    raise InvalidWarehouseOperationError(
                        f"material_name is required when material_code {row.material_code} does not exist."
                    )
                material = Material(
                    material_code=row.material_code,
                    material_name=row.material_name,
                    material_description=row.material_description,
                    base_uom=base_uom,
                    material_group=row.material_group,
                    is_batch_managed=(
                        row.is_batch_managed
                        if row.is_batch_managed is not None
                        else row.batch_code is not None
                    ),
                    is_serial_managed=row.is_serial_managed or False,
                    is_active=True,
                )
                self._db.add(material)
                self._db.flush()

            if row.base_uom and material.base_uom != row.base_uom:
                raise InvalidWarehouseOperationError(
                    f"base_uom {row.base_uom} does not match existing material base_uom {material.base_uom} for {material.material_code}"
                )

            if material.is_batch_managed and row.batch_code is None:
                raise InvalidWarehouseOperationError(
                    f"batch_code is required for batch-managed material {material.material_code}"
                )

            movement_type = self._get_movement_type_by_code(row.movement_code or "WMSD-101")
            if movement_type.direction != "IN" or movement_type.reference_type not in (None, "GOODS_RECEIPT"):
                raise InvalidWarehouseOperationError(
                    f"movement_code {movement_type.movement_code} is not valid for goods receipt creation"
                )

            from_bin = None
            if row.from_bin_code is not None:
                from_bin = self._get_bin_by_code(row.from_bin_code)
                if from_bin.storage_type.storage_location.warehouse_id != warehouse.id:
                    raise InvalidWarehouseOperationError(
                        "from_bin_code does not belong to the selected warehouse_code"
                    )

            batch = None
            if row.batch_code is not None:
                batch = self._db.scalar(
                    select(MaterialBatch).where(
                        MaterialBatch.material_id == material.id,
                        MaterialBatch.batch_code == row.batch_code,
                    )
                )
                if batch is None:
                    batch = MaterialBatch(
                        material_id=material.id,
                        batch_code=row.batch_code,
                        is_active=True,
                    )
                    self._db.add(batch)
                    self._db.flush()

            storage_unit = None
            if row.su_no is not None:
                storage_unit = self._db.scalar(
                    select(StorageUnit).where(StorageUnit.su_no == row.su_no)
                )
                if storage_unit is None:
                    storage_unit = StorageUnit(
                        su_no=row.su_no,
                        storage_unit_type="PALLET",
                        warehouse_id=warehouse.id,
                        current_bin_id=from_bin.id if from_bin is not None else None,
                        status="CREATED",
                        is_locked=False,
                    )
                    self._db.add(storage_unit)
                    self._db.flush()
                elif storage_unit.warehouse_id not in (None, warehouse.id):
                    raise InvalidWarehouseOperationError(
                        f"su_no {row.su_no} already belongs to another warehouse"
                    )
                else:
                    if storage_unit.warehouse_id is None:
                        storage_unit.warehouse_id = warehouse.id
                    if storage_unit.current_bin_id is None and from_bin is not None:
                        storage_unit.current_bin_id = from_bin.id

            self._db.add(
                WarehouseDocumentItem(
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
                    meta_json={"source": "goods_receipt_popup"},
                )
            )

        self._db.commit()
        created = self._get_document(document.id)
        return self._serialize_document(created)

    def import_goods_receipts(
        self,
        rows: list[dict[str, object]],
        *,
        actor_user_id: int,
    ) -> ImportResult:
        filtered_rows = [
            row
            for row in rows
            if any(self._clean_optional_text(value) is not None for value in row.values())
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
                self._normalize_optional_code(
                    self._coalesce_row_value(row, "document_no", "gr_no")
                )
            ]
            if document_no is not None
        }
        existing_document_numbers = set(
            self._db.scalars(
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
                with self._db.begin_nested():
                    current_document_no = normalize_code(
                        required_field(
                            self._coalesce_row_value(row, "document_no", "gr_no"),
                            "document_no",
                        )
                    )
                    posting_date = self._parse_import_date(
                        self._coalesce_row_value(row, "posting_date"),
                        "posting_date",
                    )
                    document_date = self._parse_optional_import_date(
                        self._coalesce_row_value(row, "document_date")
                    ) or posting_date
                    plant_code = normalize_code(
                        required_field(
                            self._coalesce_row_value(row, "plant_code"),
                            "plant_code",
                        )
                    )
                    warehouse_code = normalize_code(
                        required_field(
                            self._coalesce_row_value(row, "warehouse_code"),
                            "warehouse_code",
                        )
                    )
                    supplier_code = normalize_code(
                        required_field(
                            self._coalesce_row_value(row, "supplier_code"),
                            "supplier_code",
                        )
                    )
                    po_reference_no = required_field(
                        self._coalesce_row_value(row, "po_reference_no", "external_reference_no"),
                        "po_reference_no",
                    ).strip()
                    current_line_no = self._parse_import_line_no(
                        self._coalesce_row_value(row, "line_no")
                    )
                    material_code = normalize_code(
                        required_field(
                            self._coalesce_row_value(row, "material_code"),
                            "material_code",
                        )
                    )
                    material_name = self._clean_optional_text(
                        self._coalesce_row_value(row, "material_name")
                    )
                    material_description = self._clean_optional_text(
                        self._coalesce_row_value(row, "material_description")
                    )
                    material_group = self._normalize_optional_code(
                        self._coalesce_row_value(row, "material_group")
                    )
                    batch_code = self._normalize_optional_code(
                        self._coalesce_row_value(row, "batch_code")
                    )
                    su_no = self._normalize_optional_code(
                        self._coalesce_row_value(row, "su_no")
                    )
                    from_bin_code = self._normalize_optional_code(
                        self._coalesce_row_value(row, "from_bin_code")
                    )
                    quantity = self._parse_import_quantity(
                        self._coalesce_row_value(row, "quantity")
                    )
                    uom = normalize_code(
                        required_field(self._coalesce_row_value(row, "uom"), "uom")
                    )
                    base_uom_input = self._normalize_optional_code(
                        self._coalesce_row_value(row, "base_uom")
                    )
                    base_uom = base_uom_input or uom
                    is_batch_managed = self._parse_import_bool(
                        self._coalesce_row_value(row, "is_batch_managed"),
                        default=batch_code is not None,
                    )
                    is_serial_managed = self._parse_import_bool(
                        self._coalesce_row_value(row, "is_serial_managed"),
                        default=False,
                    )
                    movement_code = self._normalize_optional_code(
                        self._coalesce_row_value(row, "movement_code")
                    ) or "WMSD-101"
                    item_text = self._clean_optional_text(
                        self._coalesce_row_value(row, "item_text")
                    )
                    remarks = self._clean_optional_text(
                        self._coalesce_row_value(row, "remarks")
                    )

                    plant = self._get_plant_by_code(plant_code)
                    warehouse = self._get_warehouse_by_code(warehouse_code)
                    if warehouse.plant_id != plant.id:
                        raise ValueError("warehouse_code does not belong to the selected plant_code")

                    supplier = self._get_supplier_by_code(supplier_code)
                    try:
                        material = self._get_material_by_code(material_code)
                    except NotFoundError:
                        material = Material(
                            material_code=material_code,
                            material_name=required_field(material_name, "material_name"),
                            material_description=material_description,
                            base_uom=base_uom,
                            material_group=material_group,
                            is_batch_managed=is_batch_managed,
                            is_serial_managed=is_serial_managed,
                            is_active=True,
                        )
                        self._db.add(material)
                        self._db.flush()

                    if base_uom_input and material.base_uom != base_uom_input:
                        raise ValueError(
                            f"base_uom {base_uom_input} does not match existing material base_uom {material.base_uom} for {material.material_code}"
                        )
                    if material.is_batch_managed and batch_code is None:
                        raise ValueError(
                            f"batch_code is required for batch-managed material {material.material_code}"
                        )
                    movement_type = self._get_movement_type_by_code(movement_code)
                    if movement_type.direction != "IN" or movement_type.reference_type not in (
                        None,
                        "GOODS_RECEIPT",
                    ):
                        raise ValueError(
                            f"movement_code {movement_type.movement_code} is not valid for goods receipt import"
                        )

                    from_bin = None
                    if from_bin_code is not None:
                        from_bin = self._get_bin_by_code(from_bin_code)
                        if from_bin.storage_type.storage_location.warehouse_id != warehouse.id:
                            raise ValueError(
                                "from_bin_code does not belong to the selected warehouse_code"
                            )

                    batch = None
                    if batch_code is not None:
                        batch_key = (material.id, batch_code)
                        batch = batch_cache.get(batch_key)
                        if batch is None:
                            batch = self._db.scalar(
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
                                self._db.add(batch)
                            batch_cache_updates.append((batch_key, batch))

                    storage_unit = None
                    if su_no is not None:
                        storage_unit = storage_unit_cache.get(su_no)
                        if storage_unit is None:
                            storage_unit = self._db.scalar(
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
                                self._db.add(storage_unit)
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

                    header_signature = self._build_goods_receipt_header_signature(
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
                        self._db.add(pending_document)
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

                    self._db.add(
                        WarehouseDocumentItem(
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
            self._db.commit()
        else:
            self._db.rollback()

        return build_import_result(
            total_rows=len(filtered_rows),
            success_count=success_count,
            errors=errors,
        )

    def get_document_public(
        self,
        document_id: uuid.UUID,
        *,
        allowed_types: tuple[str, ...],
    ) -> WarehouseDocumentPublic:
        return self._serialize_document(
            self._get_document_by_types(document_id, allowed_types)
        )

    def list_document_items(
        self,
        document_id: uuid.UUID,
        *,
        allowed_types: tuple[str, ...],
    ) -> list[WarehouseDocumentItemPublic]:
        document = self._get_document_by_types(document_id, allowed_types)
        items = sorted(document.items, key=lambda item: item.line_no)
        return [self._serialize_document_item(item) for item in items]

    def create_bin_transfer_document(
        self,
        payload: BinTransferCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        movement_code = payload.movement_code or "WMSD-311"
        movement_type = self._get_movement_type_by_code(movement_code)
        if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
            None,
            "TRANSFER",
        ):
            raise InvalidWarehouseOperationError(
                f"movement_code {movement_type.movement_code} is not valid for bin-to-bin transfer."
            )

        document_no = payload.document_no or self._generate_number("BTR")
        existing = self._db.scalar(
            select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
        )
        if existing is not None:
            raise ConflictError("A bin transfer document with this number already exists.")

        requested_warehouse = (
            self._get_warehouse_by_code(payload.warehouse_code)
            if payload.warehouse_code is not None
            else None
        )
        posting_date = payload.posting_date or date.today()
        document_date = payload.document_date or posting_date

        document: WarehouseDocument | None = None
        document_plant_id: int | None = None
        document_warehouse_id: uuid.UUID | None = None

        for line_no, row in enumerate(payload.items, start=1):
            material = self._get_material_by_code(row.material_code)
            from_bin = self._get_bin_by_code(row.from_bin_code)
            to_bin = self._get_bin_by_code(row.to_bin_code)
            if from_bin.id == to_bin.id:
                raise InvalidWarehouseOperationError(
                    "Source bin and destination bin must be different."
                )

            source_context = self._get_bin_context(from_bin.id)
            destination_context = self._get_bin_context(to_bin.id)
            if source_context.plant.id != destination_context.plant.id:
                raise InvalidWarehouseOperationError(
                    "Bin-to-bin transfer must remain within the same plant."
                )
            if source_context.warehouse.id != destination_context.warehouse.id:
                raise InvalidWarehouseOperationError(
                    "Bin-to-bin transfer must remain within the same warehouse."
                )
            if requested_warehouse is not None and requested_warehouse.id != source_context.warehouse.id:
                raise InvalidWarehouseOperationError(
                    "The selected bins do not belong to the provided warehouse_code."
                )

            batch = (
                self._get_material_batch_by_code(
                    material_id=material.id,
                    batch_code=row.batch_code,
                )
                if row.batch_code is not None
                else None
            )
            storage_unit = (
                self._get_storage_unit_by_no(row.su_no)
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

            source_quant = self._resolve_bin_transfer_source_quant(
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
                self._db.add(document)
                document_plant_id = source_context.plant.id
                document_warehouse_id = source_context.warehouse.id
            elif (
                document_plant_id != source_context.plant.id
                or document_warehouse_id != source_context.warehouse.id
            ):
                raise InvalidWarehouseOperationError(
                    "All bin transfer items must belong to the same plant and warehouse."
                )

            self._db.add(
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
        self._db.commit()
        return self.get_document_public(
            document.id,
            allowed_types=("BIN_TRANSFER",),
        )

    def confirm_bin_transfer_document(
        self,
        document_id: uuid.UUID,
        payload: BinTransferConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        document = self._get_document_by_types(document_id, ("BIN_TRANSFER",))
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
            remaining_qty = self._remaining_document_quantity(item)
            if remaining_qty <= 0:
                continue
            if item.from_bin_id is None or item.to_bin_id is None:
                raise InvalidWarehouseOperationError(
                    "Bin transfer item is missing source or destination bin information."
                )

            source_context = self._get_bin_context(item.from_bin_id)
            destination_context = self._get_bin_context(item.to_bin_id)
            source_quant = self._resolve_bin_transfer_source_quant(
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

            destination_quant = self._get_or_create_quant(
                context=destination_context,
                material_id=item.material_id,
                batch_id=item.batch_id,
                storage_unit_id=item.storage_unit_id,
                supplier_id=source_quant.supplier_id,
                uom=item.uom,
            )
            destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
            destination_quant.last_inventory_date = date.today()

            self._db.add(
                InventoryTransaction(
                    transaction_no=self._generate_number("WHTXN"),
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
            self._set_item_status_from_progress(item)
            processed_any = True

            if item.storage_unit_id is not None:
                storage_unit = self._db.get(StorageUnit, item.storage_unit_id)
                if storage_unit is not None:
                    remaining_su_qty_in_source = self._db.scalar(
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
        self._set_document_status_from_items(document)
        self._db.commit()
        return self.get_document_public(
            document.id,
            allowed_types=("BIN_TRANSFER",),
        )

    def create_plant_transfer_document(
        self,
        payload: PlantTransferCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        movement_code = payload.movement_code or "WMSD-351"
        movement_type = self._get_movement_type_by_code(movement_code)
        if movement_type.direction != "TRANSFER" or movement_type.reference_type not in (
            None,
            "TRANSFER",
        ):
            raise InvalidWarehouseOperationError(
                f"movement_code {movement_type.movement_code} is not valid for plant-to-plant transfer."
            )

        document_no = payload.document_no or self._generate_number("PTR")
        existing = self._db.scalar(
            select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no)
        )
        if existing is not None:
            raise ConflictError("A plant transfer document with this number already exists.")

        requested_source_warehouse = (
            self._get_warehouse_by_code(payload.source_warehouse_code)
            if payload.source_warehouse_code is not None
            else None
        )
        requested_destination_warehouse = (
            self._get_warehouse_by_code(payload.destination_warehouse_code)
            if payload.destination_warehouse_code is not None
            else None
        )
        posting_date = payload.posting_date or date.today()
        document_date = payload.document_date or posting_date

        document: WarehouseDocument | None = None
        source_plant_id: int | None = None
        source_warehouse_id: uuid.UUID | None = None
        destination_plant_id: int | None = None
        destination_warehouse_id: uuid.UUID | None = None

        for line_no, row in enumerate(payload.items, start=1):
            material = self._get_material_by_code(row.material_code)
            from_bin = self._get_bin_by_code(row.from_bin_code)
            to_bin = self._get_bin_by_code(row.to_bin_code)
            if from_bin.id == to_bin.id:
                raise InvalidWarehouseOperationError(
                    "Source bin and destination bin must be different."
                )

            source_context = self._get_bin_context(from_bin.id)
            destination_context = self._get_bin_context(to_bin.id)
            if source_context.plant.id == destination_context.plant.id:
                raise InvalidWarehouseOperationError(
                    "Plant-to-plant transfer must move stock to a different plant."
                )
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

            batch = (
                self._get_material_batch_by_code(
                    material_id=material.id,
                    batch_code=row.batch_code,
                )
                if row.batch_code is not None
                else None
            )
            storage_unit = (
                self._get_storage_unit_by_no(row.su_no)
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

            source_quant = self._resolve_bin_transfer_source_quant(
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
                        "operation": "plant_to_plant_transfer",
                        "destination_plant_code": destination_context.plant.code,
                        "destination_plant_name": destination_context.plant.name,
                        "destination_warehouse_code": destination_context.warehouse.warehouse_code,
                        "destination_warehouse_name": destination_context.warehouse.warehouse_name,
                    },
                )
                self._db.add(document)
                source_plant_id = source_context.plant.id
                source_warehouse_id = source_context.warehouse.id
                destination_plant_id = destination_context.plant.id
                destination_warehouse_id = destination_context.warehouse.id
            elif (
                source_plant_id != source_context.plant.id
                or source_warehouse_id != source_context.warehouse.id
            ):
                raise InvalidWarehouseOperationError(
                    "All plant transfer items must belong to the same source plant and warehouse."
                )
            elif (
                destination_plant_id != destination_context.plant.id
                or destination_warehouse_id != destination_context.warehouse.id
            ):
                raise InvalidWarehouseOperationError(
                    "All plant transfer items must belong to the same destination plant and warehouse."
                )

            self._db.add(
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
                        "created_via": "plant_transfer_api",
                        "destination_warehouse_code": destination_context.warehouse.warehouse_code,
                    },
                )
            )

        assert document is not None
        self._db.commit()
        return self.get_document_public(
            document.id,
            allowed_types=("PLANT_TRANSFER",),
        )

    def confirm_plant_transfer_document(
        self,
        document_id: uuid.UUID,
        payload: PlantTransferConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        document = self._get_document_by_types(document_id, ("PLANT_TRANSFER",))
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

        processed_any = False
        remarks = payload.remarks or "Plant-to-plant transfer confirmed"
        for item in items:
            remaining_qty = self._remaining_document_quantity(item)
            if remaining_qty <= 0:
                continue
            if item.from_bin_id is None or item.to_bin_id is None:
                raise InvalidWarehouseOperationError(
                    "Plant transfer item is missing source or destination bin information."
                )

            source_context = self._get_bin_context(item.from_bin_id)
            destination_context = self._get_bin_context(item.to_bin_id)
            if source_context.plant.id == destination_context.plant.id:
                raise InvalidWarehouseOperationError(
                    "Plant transfer confirmation requires source and destination bins in different plants."
                )

            source_quant = self._resolve_bin_transfer_source_quant(
                source_bin_id=item.from_bin_id,
                warehouse_id=source_context.warehouse.id,
                material_id=item.material_id,
                batch_id=item.batch_id,
                storage_unit_id=item.storage_unit_id,
            )
            if Decimal(source_quant.available_qty) < remaining_qty:
                raise ConflictError(
                    "Source stock does not have enough available quantity to confirm this plant transfer."
                )

            source_quant.available_qty = Decimal(source_quant.available_qty) - remaining_qty
            source_quant.last_inventory_date = date.today()

            destination_quant = self._get_or_create_quant(
                context=destination_context,
                material_id=item.material_id,
                batch_id=item.batch_id,
                storage_unit_id=item.storage_unit_id,
                supplier_id=source_quant.supplier_id,
                uom=item.uom,
            )
            destination_quant.available_qty = Decimal(destination_quant.available_qty) + remaining_qty
            destination_quant.last_inventory_date = date.today()

            self._db.add(
                InventoryTransaction(
                    transaction_no=self._generate_number("WHTXN"),
                    movement_type_id=item.movement_type_id,
                    transaction_type="PLANT_TRANSFER_CONFIRM",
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
            self._set_item_status_from_progress(item)
            processed_any = True

            if item.storage_unit_id is not None:
                storage_unit = self._db.get(StorageUnit, item.storage_unit_id)
                if storage_unit is not None:
                    remaining_su_qty_in_source = self._db.scalar(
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
        self._set_document_status_from_items(document)
        self._db.commit()
        return self.get_document_public(
            document.id,
            allowed_types=("PLANT_TRANSFER",),
        )

    def list_pending_putaway(
        self,
        *,
        warehouse_id: uuid.UUID | None = None,
        material_code: str | None = None,
        limit: int = 200,
    ) -> list[WarehouseDocumentItemPublic]:
        stmt = (
            select(WarehouseDocumentItem)
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .options(
                joinedload(WarehouseDocumentItem.document),
                joinedload(WarehouseDocumentItem.material),
                joinedload(WarehouseDocumentItem.batch),
                joinedload(WarehouseDocumentItem.storage_unit),
                joinedload(WarehouseDocumentItem.from_bin),
                joinedload(WarehouseDocumentItem.to_bin),
                joinedload(WarehouseDocumentItem.from_plant),
                joinedload(WarehouseDocumentItem.to_plant),
                joinedload(WarehouseDocumentItem.movement_type),
            )
            .where(
                WarehouseDocument.document_type.in_(PUTAWAY_DOCUMENT_TYPES),
                WarehouseDocumentItem.status.in_(("OPEN", "IN_PROGRESS")),
            )
            .order_by(WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())
            .limit(limit)
        )
        if warehouse_id is not None:
            stmt = stmt.where(WarehouseDocument.warehouse_id == warehouse_id)
        if material_code is not None:
            stmt = stmt.join(WarehouseDocumentItem.material).where(
                Material.material_code == material_code.strip().upper()
            )
        items = self._db.scalars(stmt).all()
        return [self._serialize_document_item(item) for item in items]

    def list_issue_candidates(
        self,
        document_id: uuid.UUID,
        *,
        limit: int = 500,
    ) -> list[WarehouseStockCandidatePublic]:
        document = self._get_document_by_types(document_id, ISSUE_DOCUMENT_TYPES)
        candidates: list[WarehouseStockCandidatePublic] = []
        for item in sorted(document.items, key=lambda row: row.line_no):
            remaining_qty = self._remaining_document_quantity(item)
            if remaining_qty <= 0:
                continue
            stmt = (
                select(InventoryQuant)
                .options(
                    joinedload(InventoryQuant.warehouse),
                    joinedload(InventoryQuant.storage_location),
                    joinedload(InventoryQuant.storage_type),
                    joinedload(InventoryQuant.bin),
                    joinedload(InventoryQuant.material),
                    joinedload(InventoryQuant.batch),
                    joinedload(InventoryQuant.storage_unit),
                )
                .where(
                    InventoryQuant.material_id == item.material_id,
                    InventoryQuant.available_qty > 0,
                )
                .order_by(
                    InventoryQuant.last_inventory_date.asc(),
                    InventoryQuant.updated_at.asc(),
                )
            )
            if document.warehouse_id is not None:
                stmt = stmt.where(InventoryQuant.warehouse_id == document.warehouse_id)
            if item.batch_id is not None:
                stmt = stmt.where(InventoryQuant.batch_id == item.batch_id)

            for quant in self._db.scalars(stmt).all():
                candidates.append(self._serialize_stock_candidate(item, quant))
                if len(candidates) >= limit:
                    return candidates
        return candidates

    def create_issue_tasks(
        self,
        document_id: uuid.UUID,
        *,
        assigned_to_user_id: int | None = None,
        priority: str = "MEDIUM",
        due_at: datetime | None = None,
    ) -> list[WarehouseTaskPublic]:
        document = self._get_document_by_types(document_id, ISSUE_DOCUMENT_TYPES)
        active_task_item_ids = set(
            self._db.scalars(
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
            remaining_qty = self._remaining_document_quantity(item)
            if remaining_qty <= 0 or item.id in active_task_item_ids:
                continue
            task = WarehouseTask(
                task_no=self._generate_number("WHTASK"),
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
            self._db.add(task)
            created_tasks.append(task)

        if not created_tasks:
            raise InvalidWarehouseOperationError(
                "No open issue lines are available to generate pick tasks."
            )

        self._db.flush()
        created_task_ids = [task.id for task in created_tasks]
        self._db.commit()
        stmt = (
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
            .where(WarehouseTask.id.in_(created_task_ids))
            .order_by(WarehouseTask.created_at.asc())
        )
        return [self._serialize_task(task) for task in self._db.scalars(stmt).all()]

    def list_physical_inventory_documents(
        self,
        *,
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        limit: int = 200,
    ) -> list[PhysicalInventoryDocumentPublic]:
        stmt = (
            select(PhysicalInventoryDocument)
            .options(
                joinedload(PhysicalInventoryDocument.plant),
                joinedload(PhysicalInventoryDocument.warehouse),
                selectinload(PhysicalInventoryDocument.items),
            )
            .order_by(PhysicalInventoryDocument.created_at.desc())
            .limit(limit)
        )
        if status_filter is not None:
            stmt = stmt.where(PhysicalInventoryDocument.status == status_filter.strip().upper())
        if plant_id is not None:
            stmt = stmt.where(PhysicalInventoryDocument.plant_id == plant_id)
        if warehouse_id is not None:
            stmt = stmt.where(PhysicalInventoryDocument.warehouse_id == warehouse_id)
        documents = self._db.scalars(stmt).all()
        return [self._serialize_pi_document(document) for document in documents]

    def get_physical_inventory_document_public(
        self,
        document_id: uuid.UUID,
    ) -> PhysicalInventoryDocumentPublic:
        return self._serialize_pi_document(self._get_pi_document(document_id))

    def list_physical_inventory_document_items(
        self,
        document_id: uuid.UUID,
    ) -> list[PhysicalInventoryItemPublic]:
        document = self._get_pi_document(document_id)
        items = sorted(
            document.items,
            key=lambda row: (row.bin.bin_code, row.material.material_code),
        )
        return [self._serialize_pi_item(item) for item in items]

    def create_physical_inventory_document(
        self,
        payload: PhysicalInventoryDocumentCreateRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        warehouse = self._db.get(Warehouse, payload.warehouse_id)
        if warehouse is None:
            raise NotFoundError("Warehouse", str(payload.warehouse_id))
        if warehouse.plant_id != payload.plant_id:
            raise InvalidWarehouseOperationError(
                "The selected warehouse does not belong to the provided plant."
            )

        pi_no = payload.pi_no or self._generate_number("PI")
        existing = self._db.scalar(
            select(PhysicalInventoryDocument).where(PhysicalInventoryDocument.pi_no == pi_no)
        )
        if existing is not None:
            raise ConflictError("A physical inventory document with this number already exists.")

        document = PhysicalInventoryDocument(
            pi_no=pi_no,
            plant_id=payload.plant_id,
            warehouse_id=payload.warehouse_id,
            status="OPEN",
            freeze_book_qty=payload.freeze_book_qty,
            count_due_date=payload.count_due_date,
            created_by_user_id=actor_user_id,
        )
        self._db.add(document)
        self._db.commit()
        return self._serialize_pi_document(self._get_pi_document(document.id))

    def generate_physical_inventory_items(
        self,
        document_id: uuid.UUID,
    ) -> list[PhysicalInventoryItemPublic]:
        document = self._get_pi_document(document_id)
        if document.items:
            raise ConflictError("Physical inventory items have already been generated for this document.")

        stmt = (
            select(InventoryQuant)
            .options(
                joinedload(InventoryQuant.bin),
                joinedload(InventoryQuant.material),
                joinedload(InventoryQuant.batch),
                joinedload(InventoryQuant.storage_unit),
            )
            .where(
                InventoryQuant.plant_id == document.plant_id,
                InventoryQuant.warehouse_id == document.warehouse_id,
                InventoryQuant.bin_id.is_not(None),
            )
            .order_by(InventoryQuant.bin_id.asc(), InventoryQuant.material_id.asc())
        )
        quants = self._db.scalars(stmt).all()
        for quant in quants:
            book_qty = (
                Decimal(quant.available_qty)
                + Decimal(quant.allocated_qty)
                + Decimal(quant.blocked_qty)
            )
            if book_qty <= 0:
                continue
            item = PhysicalInventoryItem(
                document_id=document.id,
                bin_id=quant.bin_id,
                material_id=quant.material_id,
                batch_id=quant.batch_id,
                storage_unit_id=quant.storage_unit_id,
                book_qty=book_qty,
                counted_qty=None,
                variance_qty=None,
                uom=quant.uom,
                count_status="OPEN",
            )
            self._db.add(item)

        self._db.commit()
        self._db.expire_all()
        return self.list_physical_inventory_document_items(document.id)

    def get_storage_unit_public(self, su_no: str) -> StorageUnitPublic:
        return self._serialize_storage_unit(self._get_storage_unit_by_no(su_no.strip().upper()))

    def list_pending_print_items(self, *, limit: int = 200) -> list[PendingLabelItemPublic]:
        stmt = (
            select(WarehouseDocumentItem, WarehouseDocument, Material, MaterialBatch, StorageUnit, func.count(WarehouseLabel.id))
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .join(Material, Material.id == WarehouseDocumentItem.material_id)
            .outerjoin(MaterialBatch, MaterialBatch.id == WarehouseDocumentItem.batch_id)
            .outerjoin(StorageUnit, StorageUnit.id == WarehouseDocumentItem.storage_unit_id)
            .outerjoin(WarehouseLabel, WarehouseLabel.document_item_id == WarehouseDocumentItem.id)
            .where(WarehouseDocument.document_type.in_(("GOODS_RECEIPT", "PUTAWAY")))
            .group_by(
                WarehouseDocumentItem.id,
                WarehouseDocument.id,
                Material.id,
                MaterialBatch.id,
                StorageUnit.id,
            )
            .having(func.count(WarehouseLabel.id) == 0)
            .order_by(WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())
            .limit(limit)
        )
        rows = self._db.execute(stmt).all()
        return [
            PendingLabelItemPublic(
                document_id=document.id,
                document_no=document.document_no,
                document_type=document.document_type,
                item_id=item.id,
                line_no=item.line_no,
                material_id=material.id,
                material_code=material.material_code,
                material_name=material.material_name,
                batch_id=batch.id if batch else None,
                batch_code=batch.batch_code if batch else None,
                storage_unit_id=storage_unit.id if storage_unit else None,
                su_no=storage_unit.su_no if storage_unit else None,
                quantity=item.quantity,
                open_quantity=item.open_quantity,
                uom=item.uom,
                printed_labels=int(label_count or 0),
                status=item.status,
            )
            for item, document, material, batch, storage_unit, label_count in rows
        ]

    def print_labels(
        self,
        *,
        document_id: uuid.UUID,
        item_ids: list[uuid.UUID],
        copies: int,
        printer_name: str | None,
        actor_user_id: int,
    ) -> list[WarehouseLabelPublic]:
        document = self._get_document(document_id)
        selected_ids = set(item_ids)
        items = [item for item in document.items if not selected_ids or item.id in selected_ids]
        if not items:
            raise InvalidWarehouseOperationError("No matching document items found for label printing.")

        printed_labels: list[WarehouseLabel] = []
        timestamp = _utcnow()
        for item in items:
            for _ in range(copies):
                label = WarehouseLabel(
                    label_no=self._generate_number("LBL"),
                    document_id=document.id,
                    document_item_id=item.id,
                    storage_unit_id=item.storage_unit_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    quantity=item.quantity,
                    uom=item.uom,
                    print_count=1,
                    last_printed_at=timestamp,
                    last_printed_by_user_id=actor_user_id,
                    qr_payload={
                        "label_no": None,
                        "document_no": document.document_no,
                        "line_no": item.line_no,
                        "material_code": item.material.material_code,
                        "material_name": item.material.material_name,
                        "printer_name": printer_name,
                    },
                )
                label.qr_payload["label_no"] = label.label_no
                printed_labels.append(label)
                self._db.add(label)

        self._db.commit()

        label_ids = [label.id for label in printed_labels]
        stmt = (
            select(WarehouseLabel)
            .options(
                joinedload(WarehouseLabel.document),
                joinedload(WarehouseLabel.document_item),
                joinedload(WarehouseLabel.storage_unit),
                joinedload(WarehouseLabel.material),
                joinedload(WarehouseLabel.batch),
            )
            .where(WarehouseLabel.id.in_(label_ids))
            .order_by(WarehouseLabel.created_at.asc())
        )
        return [self._serialize_label(label) for label in self._db.scalars(stmt).all()]

    def get_label_public(self, label_no: str) -> WarehouseLabelPublic:
        return self._serialize_label(self._get_label(label_no.strip().upper()))

    def reprint_label(
        self,
        *,
        label_no: str,
        reason: str,
        copies: int,
        actor_user_id: int,
    ) -> list[WarehouseLabelPublic]:
        label = self._get_label(label_no.strip().upper())
        label.print_count += copies
        label.last_printed_at = _utcnow()
        label.last_printed_by_user_id = actor_user_id
        label.last_reprint_reason = reason
        self._db.commit()
        self._db.refresh(label)
        return [self._serialize_label(label)]

    def list_tasks(
        self,
        *,
        status_filter: str | None = None,
        task_type: str | None = None,
        assigned_to_user_id: int | None = None,
        limit: int = 200,
    ) -> list[WarehouseTaskPublic]:
        stmt = (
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
            .order_by(WarehouseTask.created_at.desc())
            .limit(limit)
        )
        if status_filter is not None:
            stmt = stmt.where(WarehouseTask.status == status_filter.strip().upper())
        if task_type is not None:
            stmt = stmt.where(WarehouseTask.task_type == task_type.strip().upper())
        if assigned_to_user_id is not None:
            stmt = stmt.where(WarehouseTask.assigned_to_user_id == assigned_to_user_id)
        return [self._serialize_task(task) for task in self._db.scalars(stmt).all()]

    def get_task_public(self, task_id: uuid.UUID) -> WarehouseTaskPublic:
        return self._serialize_task(self._get_task(task_id))

    def scan_task(
        self,
        *,
        task_id: uuid.UUID,
        scan_type: str,
        scan_value: str,
        actor_user_id: int,
    ) -> tuple[bool, MatchedEntityPublic | None, str, WarehouseTaskPublic]:
        task = self._get_task(task_id)
        normalized_type = scan_type.strip().upper()
        normalized_value = scan_value.strip()

        is_valid = False
        matched: MatchedEntityPublic | None = None
        message = "No matching entity found"

        if normalized_type == "SU":
            stmt = select(StorageUnit).where(StorageUnit.su_no == normalized_value.upper())
            storage_unit = self._db.scalar(stmt)
            if storage_unit is not None:
                is_valid = True
                matched = MatchedEntityPublic(
                    type="storage_unit",
                    id=str(storage_unit.id),
                    code=storage_unit.su_no,
                    description=storage_unit.status,
                )
        elif normalized_type == "BIN":
            stmt = select(Bin).where(Bin.bin_code == normalized_value.upper())
            bin_ = self._db.scalar(stmt)
            if bin_ is not None:
                is_valid = True
                matched = MatchedEntityPublic(
                    type="bin",
                    id=str(bin_.id),
                    code=bin_.bin_code,
                    description=bin_.bin_name,
                )
        elif normalized_type == "MATERIAL":
            stmt = select(Material).where(Material.material_code == normalized_value.upper())
            material = self._db.scalar(stmt)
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
            document = self._db.scalar(stmt)
            if document is not None:
                is_valid = True
                matched = MatchedEntityPublic(
                    type="warehouse_document",
                    id=str(document.id),
                    code=document.document_no,
                    description=document.document_type,
                )

        if matched is not None:
            message = f"{matched.type.replace('_', ' ').title()} validated"

        scan = WarehouseTaskScan(
            task_id=task.id,
            scan_type=normalized_type,
            scan_value=normalized_value,
            is_valid=is_valid,
            message=message,
            scanned_by_user_id=actor_user_id,
        )
        self._db.add(scan)
        self._db.commit()
        self._db.refresh(task)
        return is_valid, matched, message, self._serialize_task(task)

    def _find_source_quant(
        self,
        *,
        task: WarehouseTask,
        material_id: uuid.UUID,
        batch_id: uuid.UUID | None,
        storage_unit_id: uuid.UUID | None,
    ) -> InventoryQuant | None:
        stmt = select(InventoryQuant).where(InventoryQuant.material_id == material_id)
        if batch_id is None:
            stmt = stmt.where(InventoryQuant.batch_id.is_(None))
        else:
            stmt = stmt.where(InventoryQuant.batch_id == batch_id)
        if storage_unit_id is not None:
            stmt = stmt.where(InventoryQuant.storage_unit_id == storage_unit_id)
        if task.from_bin_id is not None:
            stmt = stmt.where(InventoryQuant.bin_id == task.from_bin_id)
        elif task.warehouse_id is not None:
            stmt = stmt.where(InventoryQuant.warehouse_id == task.warehouse_id)
        stmt = stmt.order_by(InventoryQuant.updated_at.desc())
        return self._db.scalar(stmt)

    def _get_or_create_quant(
        self,
        *,
        context: BinContext,
        material_id: uuid.UUID,
        batch_id: uuid.UUID | None,
        storage_unit_id: uuid.UUID | None,
        supplier_id: uuid.UUID | None,
        uom: str,
    ) -> InventoryQuant:
        stmt = select(InventoryQuant).where(
            InventoryQuant.bin_id == context.bin.id,
            InventoryQuant.material_id == material_id,
            InventoryQuant.storage_unit_id == storage_unit_id,
        )
        if batch_id is None:
            stmt = stmt.where(InventoryQuant.batch_id.is_(None))
        else:
            stmt = stmt.where(InventoryQuant.batch_id == batch_id)
        quant = self._db.scalar(stmt)
        if quant is not None:
            return quant

        quant = InventoryQuant(
            plant_id=context.plant.id,
            warehouse_id=context.warehouse.id,
            storage_location_id=context.storage_location.id,
            storage_type_id=context.storage_type.id,
            bin_id=context.bin.id,
            material_id=material_id,
            batch_id=batch_id,
            storage_unit_id=storage_unit_id,
            supplier_id=supplier_id,
            available_qty=Decimal("0"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom=uom,
            last_inventory_date=date.today(),
        )
        self._db.add(quant)
        return quant

    def confirm_putaway_task(
        self,
        *,
        task_id: uuid.UUID,
        destination_bin_id: uuid.UUID,
        storage_unit_id: uuid.UUID | None,
        confirmed_qty: Decimal,
        actor_user_id: int,
    ) -> WarehouseTaskPublic:
        task = self._get_task(task_id)
        if task.task_type != "PUTAWAY":
            raise InvalidWarehouseOperationError("Only PUTAWAY tasks can be confirmed through this endpoint.")

        destination = self._get_bin_context(destination_bin_id)
        item = task.document_item
        material_id = task.material_id or (item.material_id if item else None)
        if material_id is None:
            raise InvalidWarehouseOperationError("Task is missing material context.")
        batch_id = task.batch_id or (item.batch_id if item else None)
        target_storage_unit_id = storage_unit_id or task.storage_unit_id or (item.storage_unit_id if item else None)
        if target_storage_unit_id is None:
            raise InvalidWarehouseOperationError("Storage unit is required to confirm put away.")

        storage_unit = self._db.get(StorageUnit, target_storage_unit_id)
        if storage_unit is None:
            raise NotFoundError("StorageUnit", str(target_storage_unit_id))

        remaining_qty = Decimal(task.planned_qty) - Decimal(task.confirmed_qty)
        if confirmed_qty > remaining_qty:
            raise ConflictError("Confirmed quantity exceeds remaining planned quantity.")

        source_quant = self._find_source_quant(
            task=task,
            material_id=material_id,
            batch_id=batch_id,
            storage_unit_id=target_storage_unit_id,
        )
        if source_quant is not None:
            if Decimal(source_quant.available_qty) < confirmed_qty:
                raise ConflictError("Source stock does not have enough available quantity for put away.")
            source_quant.available_qty = Decimal(source_quant.available_qty) - confirmed_qty

        document = task.document
        supplier_id = document.supplier_id if document is not None else None
        destination_quant = self._get_or_create_quant(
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
            transaction_no=self._generate_number("WHTXN"),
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
        self._db.add(transaction)

        task.to_bin_id = destination.bin.id
        task.storage_unit_id = target_storage_unit_id
        task.confirmed_qty = Decimal(task.confirmed_qty) + confirmed_qty
        task.status = "COMPLETED" if Decimal(task.confirmed_qty) >= Decimal(task.planned_qty) else "IN_PROGRESS"
        task.confirmed_at = _utcnow()
        task.confirmed_by_user_id = actor_user_id

        storage_unit.current_bin_id = destination.bin.id
        storage_unit.warehouse_id = destination.warehouse.id
        storage_unit.status = "STORED"
        storage_unit.last_inventory_date = date.today()

        if item is not None:
            item.to_bin_id = destination.bin.id
            item.storage_unit_id = target_storage_unit_id
            item.processed_quantity = Decimal(item.processed_quantity) + confirmed_qty
            self._set_item_status_from_progress(item)

        if document is not None and document.items:
            self._set_document_status_from_items(document)

        self._db.commit()
        self._db.refresh(task)
        return self._serialize_task(self._get_task(task.id))

    def confirm_pick_task(
        self,
        *,
        task_id: uuid.UUID,
        source_bin_id: uuid.UUID,
        storage_unit_id: uuid.UUID | None,
        confirmed_qty: Decimal,
        actor_user_id: int,
    ) -> WarehouseTaskPublic:
        task = self._get_task(task_id)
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
        batch_id = task.batch_id or item.batch_id
        target_storage_unit_id = storage_unit_id or task.storage_unit_id or item.storage_unit_id
        remaining_qty = self._remaining_task_quantity(task)
        if confirmed_qty > remaining_qty:
            raise ConflictError("Confirmed quantity exceeds remaining planned quantity.")

        source_context = self._get_bin_context(source_bin_id)
        stmt = select(InventoryQuant).where(
            InventoryQuant.bin_id == source_bin_id,
            InventoryQuant.material_id == material_id,
        )
        if task.warehouse_id is not None:
            stmt = stmt.where(InventoryQuant.warehouse_id == task.warehouse_id)
        if batch_id is None:
            stmt = stmt.where(InventoryQuant.batch_id.is_(None))
        else:
            stmt = stmt.where(InventoryQuant.batch_id == batch_id)
        if target_storage_unit_id is not None:
            stmt = stmt.where(InventoryQuant.storage_unit_id == target_storage_unit_id)

        source_quant = self._db.scalar(stmt.order_by(InventoryQuant.updated_at.desc()))
        if source_quant is None:
            raise InvalidWarehouseOperationError(
                "No matching source stock was found for the selected bin/storage unit."
            )
        if Decimal(source_quant.available_qty) < confirmed_qty:
            raise ConflictError(
                "Source stock does not have enough available quantity for pick confirmation."
            )

        source_quant.available_qty = Decimal(source_quant.available_qty) - confirmed_qty
        source_quant.last_inventory_date = date.today()

        transaction = InventoryTransaction(
            transaction_no=self._generate_number("WHTXN"),
            movement_type_id=item.movement_type_id,
            transaction_type="PICK_CONFIRM",
            reference_document_type=document.document_type,
            reference_document_no=document.document_no,
            reference_item_no=str(item.line_no),
            plant_id=source_context.plant.id,
            warehouse_id=source_context.warehouse.id,
            from_bin_id=source_bin_id,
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
        self._db.add(transaction)

        task.from_bin_id = source_bin_id
        task.storage_unit_id = target_storage_unit_id
        task.confirmed_qty = Decimal(task.confirmed_qty) + confirmed_qty
        task.status = (
            "COMPLETED"
            if Decimal(task.confirmed_qty) >= Decimal(task.planned_qty)
            else "IN_PROGRESS"
        )
        task.confirmed_at = _utcnow()
        task.confirmed_by_user_id = actor_user_id

        item.from_bin_id = source_bin_id
        if target_storage_unit_id is not None:
            item.storage_unit_id = target_storage_unit_id
        item.processed_quantity = Decimal(item.processed_quantity) + confirmed_qty
        self._set_item_status_from_progress(item)
        self._set_document_status_from_items(document)

        if target_storage_unit_id is not None:
            storage_unit = self._db.get(StorageUnit, target_storage_unit_id)
            if storage_unit is not None:
                remaining_su_qty = self._db.scalar(
                    select(
                        func.coalesce(func.sum(InventoryQuant.available_qty), 0)
                    ).where(InventoryQuant.storage_unit_id == target_storage_unit_id)
                )
                if Decimal(remaining_su_qty or 0) <= 0:
                    storage_unit.status = "PICKED"
                storage_unit.last_inventory_date = date.today()

        self._db.commit()
        self._db.refresh(task)
        return self._serialize_task(self._get_task(task.id))

    def count_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        counted_qty: Decimal,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        item = self._get_pi_item(item_id)
        item.counted_qty = counted_qty
        item.variance_qty = counted_qty - Decimal(item.book_qty)
        item.count_status = "COUNTED"
        item.counted_by_user_id = actor_user_id
        item.counted_at = _utcnow()
        item.remarks = remarks
        if item.document.status == "OPEN":
            item.document.status = "IN_PROGRESS"
        self._db.commit()
        self._db.refresh(item)
        return self._serialize_pi_item(item)

    def verify_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        item = self._get_pi_item(item_id)
        if item.counted_qty is None:
            raise InvalidWarehouseOperationError("Physical inventory item must be counted before verification.")
        item.count_status = "VERIFIED"
        item.verified_by_user_id = actor_user_id
        item.verified_at = _utcnow()
        if remarks:
            item.remarks = remarks
        if all(line.count_status == "VERIFIED" for line in item.document.items):
            item.document.status = "VERIFIED"
            item.document.verified_by_user_id = actor_user_id
        self._db.commit()
        self._db.refresh(item)
        return self._serialize_pi_item(item)
