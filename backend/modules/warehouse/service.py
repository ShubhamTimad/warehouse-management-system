from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import Select, distinct, func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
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
    EmptyBinPublic,
    InventoryQuantPublic,
    MatchedEntityPublic,
    PendingLabelItemPublic,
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
        occupied_subquery = (
            select(distinct(InventoryQuant.bin_id))
            .where(
                InventoryQuant.bin_id.is_not(None),
                InventoryQuant.available_qty > 0,
            )
            .subquery()
        )

        stmt = (
            select(Bin, StorageType, StorageLocation, Warehouse, OrgUnit)
            .join(StorageType, StorageType.id == Bin.storage_type_id)
            .join(StorageLocation, StorageLocation.id == StorageType.storage_location_id)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(OrgUnit, OrgUnit.id == Warehouse.plant_id)
            .where(~Bin.id.in_(select(occupied_subquery.c.bin_id)))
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
