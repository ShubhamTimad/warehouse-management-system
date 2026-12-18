from __future__ import annotations

import math
import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from io import BytesIO

from sqlalchemy import Select, and_, case, func, nulls_last, or_, select
from sqlalchemy.orm import Session, defer, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.template_generator import create_template
from modules.platform.imports.validation import normalize_code, required_field
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.rack.model import Rack
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MaterialSerial,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    QualityInspection,
    StorageUnit,
    Supplier,
    WarehouseCodeScanHistory,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseLabelEvent,
    WarehouseTask,
    WarehouseTaskScan,
    WarehouseDraft,
)
from modules.warehouse.schema import (
    BinTransferConfirmRequest,
    BinTransferCreateRequest,
    BinTransferExecuteRequest,
    BinTransferExecuteResult,
    EmptyBinPublic,
    GoodsReceiptCreateRequest,
    GeneratedCodePublic,
    GoodsReceiptFormBinPublic,
    GoodsReceiptFormMaterialPublic,
    GoodsReceiptFormOptionsPublic,
    GoodsReceiptFormPlantPublic,
    GoodsReceiptFormSupplierPublic,
    SupplierPublic,
    SupplierCreateRequest,
    SupplierUpdateRequest,
    GoodsReceiptFormWarehousePublic,
    InventoryQuantPublic,
    MaterialCreateRequest,
    MaterialGoodsReceiptHistoryPublic,
    MaterialListItemPublic,
    MaterialMovementHistoryPublic,
    MaterialPublic,
    MaterialSerialPublic,
    MaterialStockSummaryPublic,
    MaterialUpdateRequest,
    MatchedEntityPublic,
    PendingLabelItemPublic,
    PendingLabelPreviewPublic,
    PendingLabelSummaryPublic,
    WarehouseDraftCreateRequest,
    WarehouseDraftPublic,
    PlantTransferConfirmRequest,
    PlantTransferCreateRequest,
    PhysicalInventoryApproveRequest,
    PhysicalInventoryCancelRequest,
    PhysicalInventoryDiscrepancyRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryItemPublic,
    PhysicalInventoryRecountCompleteBinRequest,
    PhysicalInventoryRecountSaveRequest,
    PhysicalInventoryRecountScanBinRequest,
    PhysicalInventoryRecountScanBinResponse,
    PhysicalInventoryRecountScanMaterialRequest,
    PhysicalInventoryRejectRequest,
    PhysicalInventorySaveCountsRequest,
    PhysicalInventoryVerifyRequest,
    QualityInspectionBatchSubmitRequest,
    QualityInspectionListItemPublic,
    QualityInspectionRecordPublic,
    QualityInspectionSubmitRequest,
    WarehouseCodeScanHistoryPublic,
    ReturnConfirmRequest,
    ReturnDocumentCreateRequest,
    StorageLocationTransferConfirmRequest,
    StorageLocationTransferCreateRequest,
    StorageUnitPublic,
    SupplierReturnCreateRequest,
    SupplierReturnDispatchRequest,
    WarehouseBinLookupPublic,
    WarehouseCodeScanResponse,
    WarehouseDocumentItemPublic,
    WarehouseDocumentPublic,
    FilterOptionPublic,
    WarehouseFiltersPublic,
    WarehouseLabelPublic,
    WarehouseLabelSummaryPublic,
    WarehouseLabelEventPublic,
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
    bin: Bin


def _utcnow() -> datetime:
    return datetime.now(UTC)


GOODS_RECEIPT_DOCUMENT_TYPES = ("GOODS_RECEIPT",)
PUTAWAY_DOCUMENT_TYPES = ("PUTAWAY", "GOODS_RECEIPT")
ISSUE_DOCUMENT_TYPES = ("ISSUE_ORDER", "ISSUE_RESERVATION")
RETURN_DOCUMENT_TYPES = ("RETURN_ORDER", "RETURN_RESERVATION", "SUPPLIER_RETURN")
TRANSFER_DOCUMENT_TYPES = (
    "BIN_TRANSFER",
    "PLANT_TRANSFER",
    "STORAGE_LOCATION_TRANSFER",
)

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
    "material",
    "material_description",
    "base_uom",
    "material_group",
    "is_batch_managed",
    "is_serial_managed",
    "batch_code",
    "manufacturing_date",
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
        "2026-06-01",
        "WMSD-SU-0101",
        "",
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
        "2026-06-01",
        "WMSD-SU-0102",
        "",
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
    ("po_reference_no", "No", "Optional manual PO or reference number shown in the GR list. No linked purchase order is required.", "PO-WMSD-0101"),
    ("line_no", "Yes", "Unique line number within the document.", "10"),
    ("material_code", "Yes", "Material master code. Existing materials are linked; new codes can be auto-created from this file.", "WMSD-MAT-001"),
    ("material", "Required for new material", "Material name used when material_code does not already exist. Older files may still use material_name.", "Demo Raw Material A"),
    ("material_description", "No", "Optional material description for new material creation.", "New material can be created from GR import"),
    ("base_uom", "Required for new material", "Base UOM for a new material. Defaults to the row uom when blank.", "EA"),
    ("material_group", "No", "Optional material group for new material creation.", "RAW"),
    ("is_batch_managed", "No", "Use Yes/No, True/False, or 1/0 when creating a new material. Defaults to Yes when batch_code is filled.", "Yes"),
    ("is_serial_managed", "No", "Use Yes/No, True/False, or 1/0 when creating a new material.", "No"),
    ("batch_code", "Conditional", "Required for batch-managed materials. Must be more than 4 characters.", "WMSD-BATCH-0101"),
    ("manufacturing_date", "Conditional", "Required for batch-managed or serial-managed materials. Use YYYY-MM-DD. Cannot be later than today.", "2026-06-01"),
    ("su_no", "No", "Storage unit number. New SU numbers are created automatically when missing.", "WMSD-SU-0101"),
    (
        "from_bin_code",
        "No",
        "Optional source receiving bin. Leave blank for fresh GR import so the process continues through label print and putaway. Use it only when stock is already staged in a known receiving bin.",
        "",
    ),
    ("quantity", "Yes", "Received quantity. Must be greater than zero.", "120"),
    ("uom", "Yes", "Unit of measure for the quantity.", "EA"),
    ("movement_code", "No", "Movement type code. Defaults to WMSD-101 when blank.", "WMSD-101"),
    ("item_text", "No", "Optional line description or note.", "Demo GR line item 1"),
    ("remarks", "No", "Optional document-level remarks. Keep the same value for all rows in one document.", "Imported from GR Excel template"),
]

from modules.warehouse.services import goods_receipts, labels, physical_inventory, quality_inspections, returns, tasks, transfers


class WarehouseOpsService:
    def __init__(self, db: Session) -> None:
        self._db = db

    @property
    def db(self) -> Session:
        return self._db

    def _next_sequence_no(self, model: type, col, attr: str, base_prefix: str) -> str:
        pending_nos = {
            getattr(obj, attr)
            for obj in self._db.new
            if isinstance(obj, model) and getattr(obj, attr, None)
        }
        issued = getattr(self, "_issued_numbers", None)
        if not isinstance(issued, set):
            issued = set()
            self._issued_numbers = issued
        pending_nos |= {val for val in issued if val.startswith(base_prefix)}

        count = (
            self._db.scalar(
                select(func.count(model.id)).where(col.like(f"{base_prefix}%"))
            )
            or 0
        )
        prefix_pending = [val for val in pending_nos if val.startswith(base_prefix)]
        seq = count + len(prefix_pending) + 1
        candidate = f"{base_prefix}{seq:04d}"
        while (
            candidate in pending_nos
            or self._db.scalar(select(model.id).where(col == candidate)) is not None
        ):
            seq += 1
            candidate = f"{base_prefix}{seq:04d}"
        issued.add(candidate)
        return candidate

    def _generate_number(self, prefix: str) -> str:
        now = datetime.now(UTC)
        date_str = now.strftime("%Y%m%d")
        base_prefix = f"{prefix}-{date_str}-"
        try:
            prefix_up = prefix.upper()
            sequence_targets = {
                "LBL": (WarehouseLabel, WarehouseLabel.label_no, "label_no"),
                "WHTASK": (WarehouseTask, WarehouseTask.task_no, "task_no"),
                "TASK": (WarehouseTask, WarehouseTask.task_no, "task_no"),
                "TO": (WarehouseTask, WarehouseTask.task_no, "task_no"),
                "WHTXN": (InventoryTransaction, InventoryTransaction.transaction_no, "transaction_no"),
                "TXN": (InventoryTransaction, InventoryTransaction.transaction_no, "transaction_no"),
                "ADJ": (InventoryTransaction, InventoryTransaction.transaction_no, "transaction_no"),
                "PI": (PhysicalInventoryDocument, PhysicalInventoryDocument.pi_no, "pi_no"),
                "PHY": (PhysicalInventoryDocument, PhysicalInventoryDocument.pi_no, "pi_no"),
                "PHYSICAL_INVENTORY": (PhysicalInventoryDocument, PhysicalInventoryDocument.pi_no, "pi_no"),
                "QI": (QualityInspection, QualityInspection.inspection_no, "inspection_no"),
                "QC": (QualityInspection, QualityInspection.inspection_no, "inspection_no"),
                "INSP": (QualityInspection, QualityInspection.inspection_no, "inspection_no"),
            }
            model, col, attr = sequence_targets.get(
                prefix_up,
                (WarehouseDocument, WarehouseDocument.document_no, "document_no"),
            )
            return self._next_sequence_no(model, col, attr, base_prefix)
        except Exception:
            return f"{prefix}-{now.strftime('%Y%m%d%H%M%S')}"

    def _get_bin_context(self, bin_id: uuid.UUID | str) -> BinContext:
        is_uuid = False
        if isinstance(bin_id, uuid.UUID):
            is_uuid = True
        else:
            try:
                bin_id = uuid.UUID(str(bin_id))
                is_uuid = True
            except (ValueError, AttributeError):
                is_uuid = False

        stmt = (
            select(Bin, StorageLocation, Warehouse, OrgUnit)
            .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(OrgUnit, OrgUnit.id == Warehouse.plant_id)
        )
        if is_uuid:
            stmt = stmt.where(Bin.id == bin_id)
        else:
            stmt = stmt.where(func.upper(Bin.bin_code) == str(bin_id).upper())

        row = self._db.execute(stmt).first()
        if row is None:
            raise NotFoundError("Bin", str(bin_id))
        bin_, storage_location, warehouse, plant = row
        return BinContext(
            plant=plant,
            warehouse=warehouse,
            storage_location=storage_location,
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
            try:
                mat_uuid = uuid.UUID(material_code.strip())
                material = self._db.get(Material, mat_uuid)
            except (ValueError, TypeError):
                pass
        if material is None:
            raise NotFoundError("Material", normalized_code)
        return material

    def list_material_goods_receipt_history(
        self,
        material_code: str,
        *,
        offset: int = 0,
        limit: int = 200,
    ) -> list[MaterialGoodsReceiptHistoryPublic]:
        material = self._get_material_by_code(material_code)
        stmt = (
            select(WarehouseDocumentItem)
            .join(WarehouseDocumentItem.document)
            .options(
                joinedload(WarehouseDocumentItem.document),
                joinedload(WarehouseDocumentItem.from_bin),
                joinedload(WarehouseDocumentItem.to_bin),
                joinedload(WarehouseDocumentItem.batch),
                joinedload(WarehouseDocumentItem.movement_type),
            )
            .where(
                WarehouseDocument.document_type.in_(GOODS_RECEIPT_DOCUMENT_TYPES),
                WarehouseDocumentItem.material_id == material.id,
            )
            .order_by(
                WarehouseDocument.posting_date.desc(),
                WarehouseDocument.document_no.desc(),
                WarehouseDocumentItem.line_no.asc(),
            )
            .offset(offset)
            .limit(limit)
        )
        items = self._db.scalars(stmt).all()
        return [
            self._serialize_material_goods_receipt_history(item)
            for item in items
        ]

    def list_material_movement_history(
        self,
        material_code: str,
        *,
        offset: int = 0,
        limit: int = 200,
    ) -> MaterialMovementHistoryPublic:
        from modules.warehouse.services.material_history import list_material_movement_history

        return list_material_movement_history(self, material_code, offset=offset, limit=limit)

    def list_bin_movements(
        self,
        bin_code: str,
        *,
        offset: int = 0,
        limit: int = 200,
    ):
        from modules.warehouse.services.material_history import list_bin_movements

        return list_bin_movements(self, bin_code, offset=offset, limit=limit)

    _STOCK_STATUS_FILTER_MAP = {
        "OUT": "Out of Stock",
        "OUT_OF_STOCK": "Out of Stock",
        "OUT OF STOCK": "Out of Stock",
        "LOW": "Low Stock",
        "LOW_STOCK": "Low Stock",
        "LOW STOCK": "Low Stock",
        "SUFFICIENT": "Sufficient Stock",
        "SUFFICIENT_STOCK": "Sufficient Stock",
        "SUFFICIENT STOCK": "Sufficient Stock",
    }

    def _build_material_stock_query(
        self,
        *,
        search: str | None = None,
        stock_status: str | None = None,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
    ):
        stock_stmt = select(
            InventoryQuant.material_id.label("material_id"),
            func.sum(InventoryQuant.available_qty).label("qty"),
        ).group_by(InventoryQuant.material_id)
        if warehouse_ids is not None:
            stock_stmt = stock_stmt.where(InventoryQuant.warehouse_id.in_(list(warehouse_ids)))
        stock_subq = stock_stmt.subquery()

        qty_expr = func.coalesce(stock_subq.c.qty, Decimal("0"))
        status_expr = case(
            (qty_expr <= 0, "Out of Stock"),
            (and_(Material.reorder_level.is_not(None), qty_expr <= Material.reorder_level), "Low Stock"),
            else_="Sufficient Stock",
        )

        stmt = (
            select(Material, qty_expr.label("available_qty"), status_expr.label("stock_status"))
            .outerjoin(stock_subq, stock_subq.c.material_id == Material.id)
            .where(Material.is_active.is_(True))
        )

        if search is not None and search.strip():
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Material.material_code.ilike(pattern),
                    Material.material_name.ilike(pattern),
                    Material.material_description.ilike(pattern),
                    Material.material_group.ilike(pattern),
                    Material.base_uom.ilike(pattern),
                    status_expr.ilike(pattern),
                )
            )

        if stock_status is not None and stock_status.strip():
            normalized_status = stock_status.strip().upper()
            if normalized_status != "ALL":
                canonical_status = self._STOCK_STATUS_FILTER_MAP.get(normalized_status)
                if canonical_status is not None:
                    stmt = stmt.where(status_expr == canonical_status)

        return stmt, qty_expr, status_expr

    def list_materials(
        self,
        *,
        search: str | None = None,
        stock_status: str | None = None,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
        include_attachments: bool = True,
        offset: int = 0,
        limit: int = 200,
    ) -> list[MaterialPublic]:
        stmt, _, _ = self._build_material_stock_query(
            search=search,
            stock_status=stock_status,
            warehouse_ids=warehouse_ids,
        )
        if not include_attachments:
            stmt = stmt.options(defer(Material.attachment_url))
        rows = self._db.execute(
            stmt.order_by(Material.material_code.asc()).offset(offset).limit(limit)
        ).all()
        return [
            self._serialize_material(
                material,
                available_qty=available_qty,
                stock_status=computed_status,
                include_attachments=include_attachments,
            )
            for material, available_qty, computed_status in rows
        ]

    def count_materials(
        self,
        *,
        search: str | None = None,
        stock_status: str | None = None,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
    ) -> int:
        stmt, _, _ = self._build_material_stock_query(
            search=search,
            stock_status=stock_status,
            warehouse_ids=warehouse_ids,
        )
        subq = stmt.subquery()
        return int(self._db.scalar(select(func.count()).select_from(subq)) or 0)

    def list_materials_page(
        self,
        *,
        search: str | None = None,
        stock_status: str | None = None,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> list[MaterialListItemPublic]:
        """Material Master list: slim rows, no image/attachment columns loaded."""
        stmt, _, _ = self._build_material_stock_query(
            search=search,
            stock_status=stock_status,
            warehouse_ids=warehouse_ids,
        )
        stmt = stmt.options(
            defer(Material.attachment_url),
            defer(Material.image_url),
            defer(Material.material_description),
        )
        rows = self._db.execute(
            stmt.order_by(Material.material_code.asc()).offset(offset).limit(limit)
        ).all()
        return [
            MaterialListItemPublic(
                id=material.id,
                material_code=material.material_code,
                material_name=material.material_name,
                base_uom=material.base_uom,
                reorder_level=getattr(material, "reorder_level", None),
                available_qty=Decimal(str(available_qty or 0)),
                stock_status=computed_status or "Out of Stock",
            )
            for material, available_qty, computed_status in rows
        ]

    def get_material(
        self,
        material_code: str,
        *,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
    ) -> MaterialPublic:
        material = self._get_material_by_code(material_code)
        qty_stmt = select(func.coalesce(func.sum(InventoryQuant.available_qty), Decimal("0"))).where(
            InventoryQuant.material_id == material.id
        )
        if warehouse_ids is not None:
            qty_stmt = qty_stmt.where(InventoryQuant.warehouse_id.in_(list(warehouse_ids)))
        qty = self._db.scalar(qty_stmt) or Decimal("0")
        return self._serialize_material(material, available_qty=qty)

    def get_material_stock_summary(
        self,
        *,
        search: str | None = None,
        warehouse_ids: list[uuid.UUID] | set[uuid.UUID] | None = None,
    ) -> MaterialStockSummaryPublic:
        stmt, _, _ = self._build_material_stock_query(
            search=search,
            warehouse_ids=warehouse_ids,
        )
        subq = stmt.subquery()
        counts = dict(
            self._db.execute(
                select(subq.c.stock_status, func.count()).group_by(subq.c.stock_status)
            ).all()
        )
        sufficient = int(counts.get("Sufficient Stock", 0))
        low = int(counts.get("Low Stock", 0))
        out = int(counts.get("Out of Stock", 0))
        return MaterialStockSummaryPublic(
            all=sufficient + low + out,
            sufficient=sufficient,
            low=low,
            out=out,
        )

    def create_material(self, payload: MaterialCreateRequest) -> MaterialPublic:
        return self.create_materials([payload])[0]

    def create_materials(self, payloads: list[MaterialCreateRequest]) -> list[MaterialPublic]:
        if not payloads:
            raise ValueError("At least one material is required.")

        material_codes = [payload.material_code for payload in payloads]
        seen_codes: set[str] = set()
        duplicate_codes: set[str] = set()
        for code in material_codes:
            if code in seen_codes:
                duplicate_codes.add(code)
            else:
                seen_codes.add(code)
        if duplicate_codes:
            raise ConflictError(
                f"Material codes already repeated in request: {', '.join(sorted(duplicate_codes))}."
            )

        existing_materials = self._db.scalars(
            select(Material).where(Material.material_code.in_(material_codes))
        ).all()
        if existing_materials:
            existing_codes = sorted(material.material_code for material in existing_materials)
            if len(existing_codes) == 1:
                raise ConflictError(
                    f"Material code '{existing_codes[0]}' already exists. Please choose a different code."
                )
            raise ConflictError(
                f"Material codes already exist: {', '.join(existing_codes)}. Please choose different codes."
            )

        materials = [
            Material(
                material_code=payload.material_code,
                material_name=payload.material_name,
                material_description=payload.material_description,
                base_uom=payload.base_uom,
                material_group=payload.material_group,
                is_batch_managed=payload.is_batch_managed,
                is_serial_managed=payload.is_serial_managed,
                shelf_life_days=payload.shelf_life_days,
                reorder_level=payload.reorder_level,
                image_url=payload.image_url,
                attachment_url=payload.attachment_url,
                attachment_name=payload.attachment_name,
                is_active=True,
            )
            for payload in payloads
        ]
        self._db.add_all(materials)
        self._db.commit()
        for material in materials:
            self._db.refresh(material)
        return [self._serialize_material(material) for material in materials]

    def update_material(
        self,
        material_code: str,
        payload: MaterialUpdateRequest,
    ) -> MaterialPublic:
        material = self._get_material_by_code(material_code)
        material.material_name = payload.material_name
        material.material_description = payload.material_description
        material.base_uom = payload.base_uom
        material.material_group = payload.material_group
        material.is_batch_managed = payload.is_batch_managed
        material.is_serial_managed = payload.is_serial_managed
        material.shelf_life_days = payload.shelf_life_days
        material.reorder_level = payload.reorder_level
        material.image_url = payload.image_url
        material.attachment_url = payload.attachment_url
        material.attachment_name = payload.attachment_name
        self._db.commit()
        self._db.refresh(material)
        return self._serialize_material(material)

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
            .options(
                joinedload(Bin.storage_location)
                .joinedload(StorageLocation.warehouse)
                .joinedload(Warehouse.plant)
            )
            .where(Bin.bin_code == normalized_code)
        )
        if bin_ is None:
            raise NotFoundError("Bin", normalized_code)
        return bin_

    def _get_storage_location_by_code(self, storage_location_code: str) -> StorageLocation:
        normalized_code = normalize_code(storage_location_code)
        location = self._db.scalar(
            select(StorageLocation).where(StorageLocation.storage_location_code == normalized_code)
        )
        if location is None:
            raise NotFoundError("StorageLocation", normalized_code)
        return location


    def get_bin_lookup(self, bin_code: str) -> WarehouseBinLookupPublic:
        bin_ = self._get_bin_by_code(bin_code)
        context = self._get_bin_context(bin_.id)
        return WarehouseBinLookupPublic(
            id=bin_.id,
            bin_code=bin_.bin_code,
            bin_name=bin_.bin_name,
            plant_id=context.plant.id,
            plant_code=context.plant.code,
            plant_name=context.plant.name,
            warehouse_id=context.warehouse.id,
            warehouse_code=context.warehouse.warehouse_code,
            warehouse_name=context.warehouse.warehouse_name,
            storage_location_id=context.storage_location.id,
            storage_location_code=context.storage_location.storage_location_code,
            storage_location_name=context.storage_location.storage_location_name,
            
            
            
        )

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
        po_reference_no: str | None,
        remarks: str | None,
    ) -> tuple[object, ...]:
        return (
            posting_date,
            document_date,
            plant_id,
            warehouse_id,
            supplier_id,
            po_reference_no or "",
            remarks or "",
        )

    def build_goods_receipt_import_template(self) -> bytes:
        return goods_receipts.build_goods_receipt_import_template(self)

    def build_goods_receipt_export(
        self,
        *,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> bytes:
        return goods_receipts.build_goods_receipt_export(
            self,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def _get_task(self, task_id: uuid.UUID, *, load_scans: bool = True) -> WarehouseTask:
        options = [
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
        ]
        if load_scans:
            # Only load when callers need task.scans; scan summary queries the table directly.
            options.append(selectinload(WarehouseTask.scans))
        stmt = (
            select(WarehouseTask)
            .options(*options)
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

    def _get_task_material_context(
        self,
        task: WarehouseTask,
    ) -> tuple[WarehouseDocumentItem | None, Material | None, MaterialBatch | None, StorageUnit | None]:
        item = task.document_item
        material = task.material or (item.material if item else None)
        batch = task.batch or (item.batch if item else None)
        storage_unit = task.storage_unit or (item.storage_unit if item else None)
        return item, material, batch, storage_unit

    def _build_putaway_material_qr_payload(self, task: WarehouseTask) -> str | None:
        if task.task_type != "PUTAWAY":
            return None

        item, material, batch, storage_unit = self._get_task_material_context(task)
        document_no = task.document.document_no if task.document else None
        if document_no is None or material is None:
            return None

        quantity = self._document_target_quantity(item) if item is not None else Decimal(task.planned_qty)
        return "|".join(
            (
                document_no,
                material.material_code,
                str(quantity),
                task.uom,
                batch.batch_code if batch else "",
                storage_unit.su_no if storage_unit else "",
            )
        )

    def _get_putaway_required_scan_count(self, task: WarehouseTask) -> int | None:
        if task.task_type != "PUTAWAY":
            return None

        item, material, _, _ = self._get_task_material_context(task)
        if material is None or not material.is_serial_managed:
            return 1

        raw_qty = item.open_quantity if (item is not None and item.open_quantity is not None) else task.planned_qty
        quantity = Decimal(raw_qty)
        if quantity != quantity.to_integral_value():
            return None
        return max(1, int(quantity))

    def _get_task_scan_summary(self, task: WarehouseTask, *, scans=None) -> tuple[set[str], set[str], list[str]]:
        valid_material_scans: set[str] = set()
        valid_serial_scans: set[str] = set()
        valid_bin_scans: list[str] = []

        from modules.warehouse.services.code_generation import _parse_scan_value

        _, material, _, _ = self._get_task_material_context(task)
        is_serial = bool(material.is_serial_managed) if material is not None else False

        # Mutation callers must query fresh data, rather than trusting task.scans.
        # Read-only queue callers can supply a fresh, ordered batch for the page.
        if scans is None:
            stmt = select(WarehouseTaskScan).where(
                WarehouseTaskScan.task_id == task.id,
                WarehouseTaskScan.is_valid == True,
            ).order_by(WarehouseTaskScan.scanned_at.asc())
            scans = list(self._db.scalars(stmt))

        for scan in scans:
            normalized_type = scan.scan_type.strip().upper()
            raw_value = scan.scan_value.strip()
            parsed_type, parsed_code = _parse_scan_value(raw_value)

            serial_code = raw_value
            if "|SER|" in raw_value:
                _, serial_code = raw_value.rsplit("|SER|", 1)
            elif "|" in raw_value:
                parts = [p.strip() for p in raw_value.split("|") if p.strip()]
                serial_code = parts[-1] if parts else raw_value
            serial_code = serial_code.strip()

            if normalized_type == "BIN":
                valid_bin_scans.append(serial_code.upper())
            elif is_serial:
                if normalized_type in {"SERIAL_QR", "SERIAL"} or parsed_type in {"SERIAL_QR", "SERIAL"} or serial_code.upper().startswith("SN-"):
                    if material is None or serial_code.upper() != material.material_code.upper():
                        valid_serial_scans.add(serial_code)
                elif normalized_type in {"MATERIAL_QR", "MATERIAL"}:
                    valid_material_scans.add(serial_code)
            else:
                if normalized_type in {"MATERIAL_QR", "MATERIAL", "SU", "LABEL"}:
                    valid_material_scans.add(serial_code)

        return valid_material_scans, valid_serial_scans, valid_bin_scans

    def _validate_putaway_material_scan(
        self,
        task: WarehouseTask,
        scan_value: str,
    ) -> tuple[bool, MatchedEntityPublic | None, str]:
        if task.task_type != "PUTAWAY":
            return False, None, "Material QR scans are supported only for PutAway tasks."

        _, material, _, storage_unit = self._get_task_material_context(task)
        if material is None:
            return False, None, "Task is missing material context."

        from modules.warehouse.services.code_generation import _parse_scan_value

        parsed_type, parsed_code = _parse_scan_value(scan_value)
        normalized_value = (parsed_code or scan_value).strip()
        normalized_upper = normalized_value.upper()
        expected_payload = self._build_putaway_material_qr_payload(task)

        matches_payload = expected_payload is not None and (normalized_value == expected_payload or scan_value == expected_payload)
        matches_material_code = normalized_upper == material.material_code
        matches_storage_unit = storage_unit is not None and normalized_upper == storage_unit.su_no
        matches_label = False

        label = self._db.scalar(select(WarehouseLabel).where(WarehouseLabel.label_no == normalized_upper))
        if label is not None and task.document_item_id is not None:
            if label.document_item_id == task.document_item_id and label.status != "ACTIVE":
                return (
                    False,
                    None,
                    f"Label {label.label_no} is {label.status.lower()} and cannot be used for putaway scanning.",
                )
            matches_label = label.document_item_id == task.document_item_id and label.status == "ACTIVE"

        if not any((matches_payload, matches_material_code, matches_storage_unit, matches_label)):
            return False, None, "The scanned material QR does not belong to the selected GR line."

        matched = MatchedEntityPublic(
            type="putaway_material",
            id=str(material.id),
            code=material.material_code,
            description=material.material_name,
        )
        if material.is_serial_managed:
            return (
                True,
                matched,
                "Base material QR validated. Scan each serial QR one by one before PutAway confirmation.",
            )
        return True, matched, f"Material QR validated for {material.material_code}."

    def _validate_putaway_serial_scan(
        self,
        task: WarehouseTask,
        scan_value: str,
    ) -> tuple[bool, MatchedEntityPublic | None, str]:
        if task.task_type != "PUTAWAY":
            return False, None, "Serial QR scans are supported only for PutAway tasks."

        _, material, _, _ = self._get_task_material_context(task)
        if material is None or not material.is_serial_managed:
            return False, None, "The selected GR line is not serial-managed."

        expected_total = self._get_putaway_required_scan_count(task)
        if expected_total is None:
            return False, None, "Serial-managed PutAway requires a whole-number GR quantity."

        from modules.warehouse.services.code_generation import _parse_scan_value
        parsed_type, parsed_code = _parse_scan_value(scan_value)
        normalized_value = (parsed_code or scan_value).strip()
        if not normalized_value:
            return False, None, "Please enter or scan a serial number."

        serial_code = normalized_value
        if "|SER|" in normalized_value:
            _, serial_code = normalized_value.rsplit("|SER|", 1)
        elif "|" in normalized_value:
            parts = [p.strip() for p in normalized_value.split("|") if p.strip()]
            serial_code = parts[-1] if parts else normalized_value

        serial_code = serial_code.strip()

        # Validate that the serial belongs to this GR document line
        if task.document_item_id is not None:
            stmt = select(WarehouseLabel).where(
                WarehouseLabel.document_item_id == task.document_item_id,
                WarehouseLabel.status == "ACTIVE"
            )
            item_labels = list(self._db.scalars(stmt))
            if item_labels:
                valid_expected_serials = set()
                sample_valid_serials = []
                for lbl in item_labels:
                    valid_expected_serials.add(lbl.label_no.upper())
                    payload = lbl.qr_payload if isinstance(lbl.qr_payload, dict) else {}
                    sn = payload.get("serial_no") or payload.get("serial_number")
                    if sn:
                        sn_str = str(sn).strip()
                        valid_expected_serials.add(sn_str.upper())
                        if sn_str not in sample_valid_serials:
                            sample_valid_serials.append(sn_str)
                    qr_val = payload.get("qr_value") or ""
                    if "|" in qr_val:
                        parts = [p.strip() for p in qr_val.split("|") if p.strip()]
                        if parts:
                            valid_expected_serials.add(parts[-1].upper())
                            if parts[-1] not in sample_valid_serials:
                                sample_valid_serials.append(parts[-1])
                
                target_upper = serial_code.upper()
                norm_upper = normalized_value.upper()
                if target_upper not in valid_expected_serials and norm_upper not in valid_expected_serials:
                    sample_hint = ", ".join(sample_valid_serials[:5]) if sample_valid_serials else "printed GR labels"
                    return (
                        False,
                        None,
                        f"Serial '{serial_code}' is invalid for GR line '{task.document.document_no if task.document else task.document_no}'. Valid serials for this line are: {sample_hint}...",
                    )

        # Check if this serial was already confirmed & put away in a previous partial split
        if task.document_item_id is not None:
            confirmed_lbl_stmt = select(WarehouseLabel).where(
                WarehouseLabel.document_item_id == task.document_item_id,
                WarehouseLabel.status.in_(["STORED", "PUTAWAY", "CONFIRMED"]),
            )
            confirmed_labels = list(self._db.scalars(confirmed_lbl_stmt))
            if confirmed_labels:
                for lbl in confirmed_labels:
                    lbl_sn = (lbl.label_no or "").strip().upper()
                    payload = lbl.qr_payload if isinstance(lbl.qr_payload, dict) else {}
                    sn_val = str(payload.get("serial_no") or payload.get("serial_number") or "").strip().upper()
                    if serial_code.upper() in (lbl_sn, sn_val) or normalized_value.upper() in (lbl_sn, sn_val):
                        return (
                            False,
                            None,
                            f"Serial '{serial_code}' has already been put away and confirmed.",
                        )


        _, valid_serial_scans, _ = self._get_task_scan_summary(task)
        if serial_code in valid_serial_scans or normalized_value in valid_serial_scans:
            return False, None, f"Serial '{serial_code}' is already scanned for this PutAway task."

        if len(valid_serial_scans) >= expected_total:
            return False, None, f"All {expected_total} serial items have already been scanned."

        matched = MatchedEntityPublic(
            type="putaway_serial",
            id=str(material.id),
            code=serial_code,
            description=material.material_name,
        )
        return (
            True,
            matched,
            f"Serial '{serial_code}' validated ({len(valid_serial_scans) + 1}/{expected_total}).",
        )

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
        quant_id: uuid.UUID | None = None,
        requested_qty: Decimal | None = None,
        include_empty: bool = False,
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
                InventoryQuant.available_qty >= 0 if include_empty else InventoryQuant.available_qty > 0,
            )
        )
        if quant_id is not None:
            stmt = stmt.where(InventoryQuant.id == quant_id)
        if batch_id is not None:
            stmt = stmt.where(InventoryQuant.batch_id == batch_id)
        if storage_unit_id is not None:
            stmt = stmt.where(InventoryQuant.storage_unit_id == storage_unit_id)

        stmt = stmt.order_by(InventoryQuant.updated_at.desc()).with_for_update(of=InventoryQuant)

        candidates = self._db.scalars(stmt).all()
        if not candidates:
            raise InvalidWarehouseOperationError(
                "No available stock was found in the selected source bin for this material."
            )
        if len(candidates) > 1:
            if requested_qty is not None and requested_qty > 0:
                matching_qty = [c for c in candidates if Decimal(c.available_qty) >= requested_qty]
                if len(matching_qty) == 1:
                    return matching_qty[0]
                elif len(matching_qty) > 1:
                    candidates = matching_qty

            return candidates[0]
        return candidates[0]

    def _get_label(self, label_no: str) -> WarehouseLabel:
        stmt = (
            select(WarehouseLabel)
            .options(
                joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.warehouse),
                joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.supplier),
                joinedload(WarehouseLabel.document_item).joinedload(WarehouseDocumentItem.movement_type),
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

    def _ensure_putaway_task(
        self,
        *,
        document: WarehouseDocument,
        item: WarehouseDocumentItem,
        assigned_to_user_id: int | None = None,
    ) -> WarehouseTask | None:
        if document.document_type not in PUTAWAY_DOCUMENT_TYPES:
            return None

        remaining_qty = self._remaining_document_quantity(item)
        if remaining_qty <= 0:
            return None

        # Flush the session to ensure any newly added labels are written to DB before querying
        self._db.flush()

        has_printed_label = self._db.scalar(
            select(WarehouseLabel.id).where(
                WarehouseLabel.document_item_id == item.id,
                WarehouseLabel.status == "ACTIVE",
            )
        )
        if has_printed_label is None:
            return None

        existing_task = self._db.scalar(
            select(WarehouseTask)
            .where(
                WarehouseTask.document_item_id == item.id,
                WarehouseTask.task_type == "PUTAWAY",
                WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
            )
            .order_by(WarehouseTask.created_at.desc())
        )
        if existing_task is not None:
            existing_task.planned_qty = remaining_qty + Decimal(existing_task.confirmed_qty)
            if assigned_to_user_id is not None and existing_task.assigned_to_user_id is None:
                existing_task.assigned_to_user_id = assigned_to_user_id
            return existing_task

        task = WarehouseTask(
            task_no=self._generate_number("WHTASK"),
            task_type="PUTAWAY",
            status="OPEN",
            document=document,
            document_item=item,
            warehouse_id=document.warehouse_id,
            from_bin_id=item.from_bin_id,
            material_id=item.material_id,
            batch_id=item.batch_id,
            storage_unit_id=item.storage_unit_id,
            planned_qty=remaining_qty,
            confirmed_qty=Decimal("0"),
            uom=item.uom,
            assigned_to_user_id=assigned_to_user_id,
            priority="MEDIUM",
        )
        self._db.add(task)
        return task

    def sync_putaway_tasks(
        self,
        *,
        assigned_to_user_id: int | None = None,
        offset: int = 0,
        limit: int = 500,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
        printed_only: bool = False,
    ) -> list[WarehouseTaskPublic]:
        return tasks.sync_putaway_tasks(
            self,
            assigned_to_user_id=assigned_to_user_id,
            offset=offset,
            limit=limit,
            permitted_warehouse_ids=permitted_warehouse_ids,
            printed_only=printed_only,
        )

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
            
            
            
            bin_id=quant.bin_id,
            bin_code=quant.bin.bin_code if quant.bin else None,
            rack_id=quant.bin.rack_id if quant.bin else None,
            rack_code=quant.bin.rack.rack_code if (quant.bin and quant.bin.rack) else None,
            rack_name=quant.bin.rack.rack_name if (quant.bin and quant.bin.rack) else None,
            material_id=quant.material_id,
            material_code=quant.material.material_code,
            material_name=quant.material.material_name,
            is_batch_managed=bool(quant.material.is_batch_managed) if quant.material else False,
            is_serial_managed=bool(quant.material.is_serial_managed) if quant.material else False,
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
            manufacturing_date=quant.batch.manufacturing_date if quant.batch else None,
            expiry_date=self._resolve_batch_expiry(quant.batch, quant.material),
            updated_at=quant.updated_at,
        )

    @staticmethod
    def _resolve_batch_expiry(batch: MaterialBatch | None, material: Material | None) -> date | None:
        if batch is None:
            return None
        if batch.expiry_date is not None:
            return batch.expiry_date
        if batch.manufacturing_date is None or material is None or material.shelf_life_days is None:
            return None
        return batch.manufacturing_date + timedelta(days=int(material.shelf_life_days))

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

    @staticmethod
    def _compute_label_count(
        quantity: Decimal | float | int | None,
        unit_per_pack: Decimal | float | int | None,
        is_serial_managed: bool,
    ) -> int:
        if quantity is None:
            return 1
        qty = float(quantity)
        if qty <= 0:
            return 1
        if is_serial_managed:
            return max(1, int(math.ceil(qty)))
        if unit_per_pack is not None:
            pack_size = float(unit_per_pack)
            if pack_size > 0:
                return max(1, int(math.ceil(qty / pack_size)))
        return 1

    @staticmethod
    def _extract_packaging(
        document_item: WarehouseDocumentItem | None,
    ) -> tuple[str | None, Decimal | None]:
        if document_item is None or not isinstance(document_item.meta_json, dict):
            return None, None
        raw_pack_type = document_item.meta_json.get("pack_type")
        pack_type = str(raw_pack_type).strip() if raw_pack_type is not None and str(raw_pack_type).strip() else None
        raw_upp = document_item.meta_json.get("unit_per_pack")
        unit_per_pack: Decimal | None = None
        if raw_upp is not None and str(raw_upp).strip() != "":
            try:
                unit_per_pack = Decimal(str(raw_upp))
            except (InvalidOperation, ValueError, TypeError):
                unit_per_pack = None
        return pack_type, unit_per_pack

    def preview_pending_print_labels(self, document_id: uuid.UUID) -> list[PendingLabelPreviewPublic]:
        """Every label that printing this GR would produce, with the QR text the backend would print.

        Mirrors labels.print_labels: serial units get SN-numbers from the same counter,
        pack-based lines get one label per pack, and QI-accepted quantity is respected.
        """
        from modules.warehouse.services.label_qr import build_label_qr_text, split_into_packs
        from modules.warehouse.services.labels import _label_print_quantity

        document = self._get_document(document_id)
        timestamp = _utcnow()
        supplier_name = document.supplier.supplier_name if document.supplier else None
        posting_date = document.posting_date or document.document_date
        preview: list[PendingLabelPreviewPublic] = []

        item_ids = [item.id for item in document.items]
        qi_by_item_id: dict[uuid.UUID, QualityInspection] = {}
        if item_ids:
            qi_rows = self._db.scalars(
                select(QualityInspection).where(QualityInspection.document_item_id.in_(item_ids))
            ).all()
            qi_by_item_id = {row.document_item_id: row for row in qi_rows}

        base_seq: int | None = None
        today_prefix = f"LBL-{timestamp.strftime('%Y%m%d')}-"
        existing_lbl_count = (
            self._db.scalar(
                select(func.count(WarehouseLabel.id)).where(
                    WarehouseLabel.label_no.like(f"{today_prefix}%")
                )
            )
            or 0
        )
        lbl_seq = existing_lbl_count + 1

        def _next_preview_label_no() -> str:
            nonlocal lbl_seq
            val = f"{today_prefix}{lbl_seq:04d}"
            lbl_seq += 1
            return val

        for item in sorted(document.items, key=lambda row: row.line_no or 0):
            material = item.material
            if material is None:
                continue
            qi = qi_by_item_id.get(item.id)
            printable_qty = _label_print_quantity(item, qi)
            if printable_qty <= 0:
                continue

            meta = item.meta_json if isinstance(item.meta_json, dict) else {}
            is_serial = bool(material.is_serial_managed or meta.get("is_serial_managed"))
            batch_code = item.batch.batch_code if item.batch else None
            pack_type, unit_per_pack = self._extract_packaging(item)

            if is_serial:
                if base_seq is None:
                    base_seq = self._db.scalar(select(func.count(WarehouseLabel.id))) or 0
                unit_count = max(1, int(printable_qty))
                for unit_idx in range(1, unit_count + 1):
                    serial_no = f"SN-{(base_seq + unit_idx):06d}"
                    preview.append(
                        PendingLabelPreviewPublic(
                            item_id=item.id,
                            line_no=item.line_no,
                            document_no=document.document_no,
                            material_code=material.material_code,
                            material_name=material.material_name,
                            batch_code=batch_code,
                            serial_number=serial_no,
                            quantity=Decimal("1"),
                            uom=item.uom,
                            pack_type=None,
                            label_index=unit_idx,
                            label_total=unit_count,
                            barcode_value=f"SERIAL NO.: {serial_no}",
                            qrcode_value=build_label_qr_text(
                                material_code=material.material_code,
                                material_name=material.material_name,
                                quantity=1,
                                uom=item.uom,
                                supplier_name=supplier_name,
                                posting_date=posting_date,
                                serial_no=serial_no,
                                batch_code=None,
                                timestamp=timestamp,
                            ),
                        )
                    )
                continue

            pack_quantities = (
                split_into_packs(printable_qty, unit_per_pack)
                if unit_per_pack is not None and unit_per_pack > 0
                else [printable_qty]
            )
            material_barcode = (
                f"MATERIAL CODE: {material.material_code}"
                if material.material_code
                else _next_preview_label_no()
            )
            for pack_index, pack_qty in enumerate(pack_quantities, start=1):
                preview.append(
                    PendingLabelPreviewPublic(
                        item_id=item.id,
                        line_no=item.line_no,
                        document_no=document.document_no,
                        material_code=material.material_code,
                        material_name=material.material_name,
                        batch_code=batch_code,
                        serial_number=None,
                        quantity=pack_qty,
                        uom=item.uom,
                        pack_type=pack_type,
                        label_index=pack_index,
                        label_total=len(pack_quantities),
                        barcode_value=material_barcode,
                        qrcode_value=build_label_qr_text(
                            material_code=material.material_code,
                            material_name=material.material_name,
                            quantity=pack_qty,
                            uom=item.uom,
                            supplier_name=supplier_name,
                            posting_date=posting_date,
                            serial_no=None,
                            batch_code=batch_code,
                            timestamp=timestamp,
                        ),
                    )
                )

        return preview

    def _serialize_label(self, label: WarehouseLabel) -> WarehouseLabelPublic:
        payload = label.qr_payload if isinstance(label.qr_payload, dict) else {}
        serial_number = getattr(label, "serial_number", None) or payload.get("serial_no") or payload.get("serial_number")
        is_serial_managed = bool(
            (label.material and label.material.is_serial_managed)
            or payload.get("is_serial_managed")
        )
        from modules.warehouse.services.code_generation import _build_label_qr_value
        qr_val = _build_label_qr_value(label)
        warehouse_code = None
        if label.document is not None and getattr(label.document, "warehouse", None) is not None:
            warehouse_code = label.document.warehouse.warehouse_code
        elif payload.get("warehouse_code"):
            warehouse_code = str(payload.get("warehouse_code")).strip().upper() or None
        supplier = label.document.supplier if label.document is not None else None
        document_item = label.document_item
        movement_type = document_item.movement_type if document_item is not None else None
        pack_type, unit_per_pack = self._extract_packaging(document_item)
        item_qty = (
            document_item.open_quantity
            if document_item is not None and document_item.open_quantity is not None
            else (document_item.quantity if document_item is not None else label.quantity)
        )
        label_count = self._compute_label_count(item_qty, unit_per_pack, is_serial_managed)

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
            material_code=label.material.material_code if label.material else "",
            material_name=label.material.material_name if label.material else "",
            batch_id=label.batch_id,
            batch_code=label.batch.batch_code if label.batch else None,
            serial_number=serial_number,
            is_serial_managed=is_serial_managed,
            quantity=label.quantity,
            uom=label.uom,
            pack_type=pack_type,
            unit_per_pack=unit_per_pack,
            label_count=label_count,
            print_count=label.print_count,
            last_printed_at=label.last_printed_at,
            last_reprint_reason=label.last_reprint_reason,
            label_technology=payload.get("label_technology"),
            print_format=payload.get("print_format"),
            barcode_value=payload.get("barcode_value"),
            qrcode_value=qr_val,
            barcode_image_url=f"/warehouse/labels/{label.label_no}/barcode.svg",
            qrcode_image_url=f"/warehouse/labels/{label.label_no}/qrcode.svg",
            warehouse_code=warehouse_code,
            supplier_code=supplier.supplier_code if supplier else None,
            supplier_name=supplier.supplier_name if supplier else None,
            movement_code=movement_type.movement_code if movement_type else None,
            item_text=document_item.item_text if document_item is not None else None,
            created_at=label.created_at,
            updated_at=label.updated_at,
            status=label.status,
        )

    @staticmethod
    def _serialize_label_event(event: WarehouseLabelEvent) -> WarehouseLabelEventPublic:
        return WarehouseLabelEventPublic(
            id=event.id,
            label_id=event.label_id,
            label_no=event.label_no,
            event_type=event.event_type,
            label_technology=event.label_technology,
            print_format=event.print_format,
            printer_name=event.printer_name,
            reprint_policy=event.reprint_policy,
            reason=event.reason,
            barcode_value=event.barcode_value,
            qr_value=event.qr_value,
            details_json=event.details_json,
            created_at=event.created_at,
            created_by_user_id=event.created_by_user_id,
        )

    @staticmethod
    def _serialize_code_scan_history(history: WarehouseCodeScanHistory) -> WarehouseCodeScanHistoryPublic:
        return WarehouseCodeScanHistoryPublic(
            id=history.id,
            process_type=history.process_type,
            scan_type=history.scan_type,
            scan_value=history.scan_value,
            parsed_type=history.parsed_type,
            parsed_code=history.parsed_code,
            matched_entity_type=history.matched_entity_type,
            matched_entity_id=history.matched_entity_id,
            matched_entity_code=history.matched_entity_code,
            is_valid=history.is_valid,
            message=history.message,
            task_id=history.task_id,
            document_id=history.document_id,
            context_json=history.context_json,
            scanned_at=history.scanned_at,
            scanned_by_user_id=history.scanned_by_user_id,
        )

    def _record_label_event(
        self,
        *,
        label: WarehouseLabel | None,
        event_type: str,
        created_by_user_id: int | None,
        label_technology: str | None = None,
        print_format: str | None = None,
        printer_name: str | None = None,
        reprint_policy: str | None = None,
        reason: str | None = None,
        barcode_value: str | None = None,
        qr_value: str | None = None,
        details_json: dict | None = None,
    ) -> WarehouseLabelEvent:
        event = WarehouseLabelEvent(
            label=label,
            label_no=label.label_no if label is not None else None,
            event_type=event_type,
            label_technology=label_technology,
            print_format=print_format,
            printer_name=printer_name,
            reprint_policy=reprint_policy,
            reason=reason,
            barcode_value=barcode_value,
            qr_value=qr_value,
            details_json=details_json,
            created_by_user_id=created_by_user_id,
        )
        self._db.add(event)
        return event

    def unscan_task(
        self,
        task_id: uuid.UUID,
        serial_code: str,
        actor_user_id: int,
    ) -> tuple[bool, str, WarehouseTaskPublic]:
        from modules.warehouse.services.tasks import unscan_task_serial

        return unscan_task_serial(
            self,
            task_id=task_id,
            serial_code=serial_code,
            actor_user_id=actor_user_id,
        )

    def _record_code_scan_history(
        self,
        *,
        process_type: str,
        scan_type: str,
        scan_value: str,
        is_valid: bool,
        scanned_by_user_id: int | None,
        message: str | None = None,
        parsed_type: str | None = None,
        parsed_code: str | None = None,
        matched_entity: MatchedEntityPublic | None = None,
        task_id: uuid.UUID | None = None,
        document_id: uuid.UUID | None = None,
        context_json: dict | None = None,
    ) -> WarehouseCodeScanHistory:
        history = WarehouseCodeScanHistory(
            process_type=process_type,
            scan_type=scan_type,
            scan_value=scan_value,
            parsed_type=parsed_type,
            parsed_code=parsed_code,
            matched_entity_type=matched_entity.type if matched_entity is not None else None,
            matched_entity_id=matched_entity.id if matched_entity is not None else None,
            matched_entity_code=matched_entity.code if matched_entity is not None else None,
            is_valid=is_valid,
            message=message,
            task_id=task_id,
            document_id=document_id,
            context_json=context_json,
            scanned_by_user_id=scanned_by_user_id,
        )
        self._db.add(history)
        return history

    def _serialize_task(
        self,
        task: WarehouseTask,
        *,
        scans=None,
        total_items: int | None = None,
    ) -> WarehouseTaskPublic:
        item, material, batch, storage_unit = self._get_task_material_context(task)
        is_batch_managed = bool(material.is_batch_managed) if material is not None else False
        is_serial_managed = bool(material.is_serial_managed) if material is not None else False
        material_qr_payload = self._build_putaway_material_qr_payload(task)
        required_scan_count = self._get_putaway_required_scan_count(task)
        valid_material_scans, valid_serial_scans, valid_bin_scans = self._get_task_scan_summary(task, scans=scans)
        supplier = task.document.supplier if task.document else None
        return WarehouseTaskPublic(
            id=task.id,
            task_no=task.task_no,
            task_type=task.task_type,
            status=task.status,
            document_id=task.document_id,
            document_no=task.document.document_no if task.document else None,
            document_item_id=task.document_item_id,
            line_no=item.line_no if item else None,
            supplier_code=supplier.supplier_code if supplier else None,
            supplier_name=supplier.supplier_name if supplier else None,
            total_items=total_items,
            warehouse_id=task.warehouse_id,
            warehouse_code=task.warehouse.warehouse_code if task.warehouse else None,
            from_bin_id=task.from_bin_id,
            from_bin_code=task.from_bin.bin_code if task.from_bin else None,
            to_bin_id=task.to_bin_id,
            to_bin_code=task.to_bin.bin_code if task.to_bin else None,
            material_id=task.material_id or (item.material_id if item else None),
            material_code=material.material_code if material else None,
            material_name=material.material_name if material else None,
            is_batch_managed=is_batch_managed,
            is_serial_managed=is_serial_managed,
            batch_id=task.batch_id or (item.batch_id if item else None),
            batch_code=batch.batch_code if batch else None,
            manufacturing_date=batch.manufacturing_date if batch else None,
            expiry_date=self._resolve_batch_expiry(batch, material),
            storage_unit_id=task.storage_unit_id or (item.storage_unit_id if item else None),
            su_no=storage_unit.su_no if storage_unit else None,
            material_qr_payload=material_qr_payload,
            required_scan_count=required_scan_count,
            valid_material_scan_count=len(valid_material_scans),
            valid_serial_scan_count=len(valid_serial_scans),
            scanned_serials=valid_serial_scans,
            valid_bin_scan_count=len(valid_bin_scans),
            last_valid_bin_code=valid_bin_scans[-1] if valid_bin_scans else None,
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
        history = []
        if item.count_history:
            try:
                history = json.loads(item.count_history)
            except Exception:
                history = []

        system_qty = item.system_quantity if item.system_quantity is not None else item.book_qty
        first_qty = item.first_physical_quantity if item.first_physical_quantity is not None else item.counted_qty
        final_qty = item.final_physical_quantity if item.final_physical_quantity is not None else (item.recount_quantity if item.recount_quantity is not None else first_qty)
        diff = item.difference if item.difference is not None else item.variance_qty
        if diff is None and final_qty is not None:
            diff = final_qty - system_qty

        counted_by_name = (
            item.counted_by.full_name or item.counted_by.username or item.counted_by.email
            if item.counted_by else None
        )
        recounted_by_name = (
            item.recounted_by.full_name or item.recounted_by.username or item.recounted_by.email
            if item.recounted_by else None
        )
        verified_by_name = (
            item.verified_by.full_name or item.verified_by.username or item.verified_by.email
            if item.verified_by else None
        )

        is_serial_managed = bool(item.material.is_serial_managed) if item.material else False
        is_batch_managed = bool(item.material.is_batch_managed) if item.material else False

        system_serials = []
        if is_serial_managed and item.material_id:
            query = select(MaterialSerial.serial_number).where(
                MaterialSerial.material_id == item.material_id,
                MaterialSerial.status.in_(["STORED", "ACTIVE", "AVAILABLE", "RECEIVED"]),
            )
            if item.bin_id:
                query = query.where(MaterialSerial.bin_id == item.bin_id)
            ser_rows = self._db.scalars(query.order_by(MaterialSerial.serial_number.asc())).all()
            system_serials = list(ser_rows)

        counted_serials = []
        for event in reversed(history):
            if isinstance(event, dict) and event.get("counted_serials"):
                counted_serials = list(event.get("counted_serials"))
                break

        missing_serials = [s for s in system_serials if s not in counted_serials]

        return PhysicalInventoryItemPublic(
            id=item.id,
            document_id=item.document_id,
            pi_no=item.document.pi_no,
            bin_id=item.bin_id,
            bin_code=item.bin.bin_code if item.bin else "",
            material_id=item.material_id,
            material_code=item.material.material_code if item.material else "",
            material_name=item.material.material_name if item.material else "",
            batch_id=item.batch_id,
            batch_code=item.batch.batch_code if item.batch else None,
            storage_unit_id=item.storage_unit_id,
            su_no=item.storage_unit.su_no if item.storage_unit else None,
            book_qty=item.book_qty if item.book_qty is not None else system_qty,
            system_quantity=system_qty,
            first_physical_quantity=first_qty,
            recount_quantity=item.recount_quantity,
            final_physical_quantity=final_qty,
            difference=diff,
            counted_qty=first_qty,
            variance_qty=diff,
            uom=item.uom,
            barcode=item.barcode or (getattr(item.material, "barcode", None) if item.material else None) or (item.material.material_code if item.material else None),
            recount_required=item.recount_required or (diff is not None and diff != 0 and item.recount_status == "PENDING"),
            recount_status=item.recount_status or "NONE",
            is_discrepancy=item.is_discrepancy or False,
            is_serial_managed=is_serial_managed,
            is_batch_managed=is_batch_managed,
            system_serials=system_serials,
            counted_serials=counted_serials,
            missing_serials=missing_serials,
            count_status=item.count_status or "OPEN",
            count_history=history,
            counted_by_user_id=item.counted_by_user_id,
            counted_by_name=counted_by_name,
            counted_at=item.counted_at,
            recounted_by_user_id=item.recounted_by_user_id,
            recounted_by_name=recounted_by_name,
            recounted_at=item.recounted_at,
            verified_by_user_id=item.verified_by_user_id,
            verified_by_name=verified_by_name,
            verified_at=item.verified_at,
            remarks=item.remarks,
        )

    def _serialize_material_goods_receipt_history(
        self,
        item: WarehouseDocumentItem,
    ) -> MaterialGoodsReceiptHistoryPublic:
        document = item.document
        meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        manufacturing_date = item.batch.manufacturing_date if item.batch else None
        if manufacturing_date is None and meta.get("manufacturing_date"):
            raw_date = meta.get("manufacturing_date")
            if isinstance(raw_date, date):
                manufacturing_date = raw_date
            else:
                try:
                    manufacturing_date = date.fromisoformat(str(raw_date)[:10])
                except ValueError:
                    manufacturing_date = None
        return MaterialGoodsReceiptHistoryPublic(
            id=item.id,
            document_id=item.document_id,
            document_no=document.document_no if document else "",
            document_status=document.status if document else "",
            posting_date=document.posting_date if document else None,
            external_reference_no=document.external_reference_no if document else None,
            line_no=item.line_no,
            quantity=item.quantity,
            open_quantity=item.open_quantity,
            processed_quantity=item.processed_quantity,
            uom=item.uom,
            status=item.status,
            from_bin_code=item.from_bin.bin_code if item.from_bin else None,
            to_bin_code=item.to_bin.bin_code if item.to_bin else None,
            batch_code=item.batch.batch_code if item.batch else None,
            manufacturing_date=manufacturing_date,
            movement_code=item.movement_type.movement_code if item.movement_type else None,
            item_text=item.item_text,
        )

    def _serialize_document_item(
        self,
        item: WarehouseDocumentItem,
    ) -> WarehouseDocumentItemPublic:
        document = item.document
        material = item.material
        if material is None and item.material_id:
            material = self._db.get(Material, item.material_id)

        meta = item.meta_json if isinstance(item.meta_json, dict) else {}
        is_batch_managed = bool((material and material.is_batch_managed) or meta.get("is_batch_managed"))
        is_serial_managed = bool((material and material.is_serial_managed) or meta.get("is_serial_managed"))

        return WarehouseDocumentItemPublic(
            id=item.id,
            document_id=item.document_id,
            document_no=document.document_no if document else None,
            document_type=document.document_type if document else None,
            line_no=item.line_no,
            material_id=item.material_id,
            material_code=material.material_code if material else "",
            material_name=material.material_name if material else "",
            is_batch_managed=is_batch_managed,
            is_serial_managed=is_serial_managed,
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
            pack_type=str(meta.get("pack_type")) if meta.get("pack_type") else None,
            unit_per_pack=Decimal(str(meta.get("unit_per_pack"))) if meta.get("unit_per_pack") is not None else None,
            status=item.status,
            meta_json=item.meta_json,
            created_at=item.created_at,
            updated_at=item.updated_at,
        )

    def _serialize_document(self, document: WarehouseDocument) -> WarehouseDocumentPublic:
        item_count = len(document.items)
        open_item_count = sum(1 for item in document.items if item.status != "COMPLETED")
        total_quantity = sum((Decimal(item.quantity or 0) for item in document.items), start=Decimal("0"))
        uoms = sorted({item.uom for item in document.items if item.uom})
        material_codes = sorted({item.material.material_code for item in document.items if item.material})
        movement_codes = sorted({item.movement_type.movement_code for item in document.items if item.movement_type})
        meta = document.meta_json or {}
        po_no = meta.get("po_no")
        reference_no = meta.get("reference_no")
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
            po_no=po_no,
            reference_no=reference_no,
            po_reference_no=po_no,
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
            total_quantity=total_quantity,
            quantity_uom=uoms[0] if len(uoms) == 1 else None,
            material_codes=material_codes,
            movement_codes=movement_codes,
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
            is_quality_inspection_enabled=bool(warehouse.is_quality_inspection_enabled),
            is_rfid_enabled=bool(warehouse.is_rfid_enabled),
            material_scan_mode=getattr(warehouse, "material_scan_mode", None) or "SCANNER_CODE",
            bin_scan_mode=getattr(warehouse, "bin_scan_mode", None) or "SCANNER_CODE",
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

    def _serialize_supplier(self, supplier: Supplier) -> SupplierPublic:
        return SupplierPublic(
            id=supplier.id,
            supplier_code=supplier.supplier_code,
            supplier_name=supplier.supplier_name,
            supplier_display=supplier.supplier_display or f"{supplier.supplier_code} - {supplier.supplier_name}",
            is_active=bool(supplier.is_active),
            created_at=supplier.created_at,
            updated_at=supplier.updated_at,
        )

    def list_suppliers(
        self,
        search: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[SupplierPublic]:
        stmt = select(Supplier).order_by(Supplier.supplier_code.asc())
        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                (Supplier.supplier_code.ilike(term)) | (Supplier.supplier_name.ilike(term))
            )
        stmt = stmt.offset(offset).limit(limit)
        suppliers = list(self._db.scalars(stmt))
        return [self._serialize_supplier(s) for s in suppliers]

    def create_supplier(self, payload: SupplierCreateRequest) -> SupplierPublic:
        normalized_code = normalize_code(payload.supplier_code)
        existing = self._db.scalar(select(Supplier).where(Supplier.supplier_code == normalized_code))
        if existing is not None:
            raise ConflictError(f"Supplier with code '{normalized_code}' already exists.")

        display_name = payload.supplier_display or f"{normalized_code} - {payload.supplier_name.strip()}"
        supplier = Supplier(
            supplier_code=normalized_code,
            supplier_name=payload.supplier_name.strip(),
            supplier_display=display_name,
            is_active=payload.is_active,
        )
        self._db.add(supplier)
        self._db.commit()
        self._db.refresh(supplier)
        return self._serialize_supplier(supplier)

    def update_supplier(self, supplier_id: uuid.UUID | str, payload: SupplierUpdateRequest) -> SupplierPublic:
        supplier_uuid = uuid.UUID(str(supplier_id)) if not isinstance(supplier_id, uuid.UUID) else supplier_id
        supplier = self._db.get(Supplier, supplier_uuid)
        if supplier is None:
            raise NotFoundError("Supplier", str(supplier_id))

        if payload.supplier_code is not None:
            normalized_code = normalize_code(payload.supplier_code)
            if normalized_code != supplier.supplier_code:
                existing = self._db.scalar(select(Supplier).where(Supplier.supplier_code == normalized_code))
                if existing is not None:
                    raise ConflictError(f"Supplier with code '{normalized_code}' already exists.")
                supplier.supplier_code = normalized_code

        if payload.supplier_name is not None:
            supplier.supplier_name = payload.supplier_name.strip()

        if payload.supplier_display is not None:
            supplier.supplier_display = payload.supplier_display.strip()
        elif payload.supplier_name is not None or payload.supplier_code is not None:
            supplier.supplier_display = f"{supplier.supplier_code} - {supplier.supplier_name}"

        if payload.is_active is not None:
            supplier.is_active = payload.is_active

        self._db.commit()
        self._db.refresh(supplier)
        return self._serialize_supplier(supplier)

    def delete_supplier(self, supplier_id: uuid.UUID | str) -> None:
        supplier_uuid = uuid.UUID(str(supplier_id)) if not isinstance(supplier_id, uuid.UUID) else supplier_id
        supplier = self._db.get(Supplier, supplier_uuid)
        if supplier is None:
            raise NotFoundError("Supplier", str(supplier_id))
        self._db.delete(supplier)
        self._db.commit()

    def list_material_serials(
        self,
        search: str | None = None,
        material_code: str | None = None,
        bin_code: str | None = None,
        limit: int = 200,
    ) -> list[MaterialSerialPublic]:
        stmt = (
            select(MaterialSerial)
            .options(
                joinedload(MaterialSerial.material),
                joinedload(MaterialSerial.bin),
                joinedload(MaterialSerial.warehouse),
                joinedload(MaterialSerial.storage_location),
            )
            .order_by(MaterialSerial.created_at.desc())
        )

        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(MaterialSerial.serial_number.ilike(term))
        if material_code and material_code.strip():
            stmt = stmt.join(MaterialSerial.material).where(
                Material.material_code == material_code.strip().upper()
            )
        if bin_code and bin_code.strip():
            stmt = stmt.join(MaterialSerial.bin).where(
                Bin.bin_code == bin_code.strip().upper()
            )

        stmt = stmt.limit(limit)
        mat_serials = list(self._db.scalars(stmt).unique().all())
        gr_by_serial = self._goods_receipt_nos_for_serials(
            [ms.serial_number for ms in mat_serials],
            material_code=material_code,
        )

        results: list[MaterialSerialPublic] = []
        if mat_serials:
            for ms in mat_serials:
                mat_code = ms.material.material_code if ms.material else "UNKNOWN"
                mat_name = ms.material.material_name if ms.material else mat_code

                if material_code and material_code.strip().upper() not in mat_code.upper():
                    continue

                bin_code_val = ms.bin.bin_code if ms.bin else None
                if bin_code and bin_code.strip().upper() not in (bin_code_val or "").upper():
                    continue

                results.append(
                    MaterialSerialPublic(
                        id=ms.id,
                        serial_no=ms.serial_number,
                        material_id=ms.material_id,
                        material_code=mat_code,
                        material_name=mat_name,
                        current_bin_id=ms.bin_id,
                        current_bin_code=bin_code_val,
                        current_bin_name=ms.bin.bin_name if ms.bin else None,
                        document_no=gr_by_serial.get(ms.serial_number.strip().upper()),
                        status=ms.status,
                        created_at=ms.created_at,
                    )
                )

        seen_serials = {row.serial_no.strip().upper() for row in results}
        if len(results) < limit:
            lbl_stmt = (
                select(WarehouseLabel)
                .options(
                    joinedload(WarehouseLabel.material),
                    joinedload(WarehouseLabel.current_bin),
                    joinedload(WarehouseLabel.document),
                )
                .order_by(WarehouseLabel.created_at.desc())
            )
            if material_code and material_code.strip():
                lbl_stmt = lbl_stmt.join(WarehouseLabel.material).where(
                    Material.material_code == material_code.strip().upper()
                )
            if bin_code and bin_code.strip():
                lbl_stmt = lbl_stmt.join(WarehouseLabel.current_bin).where(
                    Bin.bin_code == bin_code.strip().upper()
                )
            lbl_stmt = lbl_stmt.limit(limit)
            labels = list(self._db.scalars(lbl_stmt))
            for lbl in labels:
                payload = lbl.qr_payload if isinstance(lbl.qr_payload, dict) else {}
                sn = payload.get("serial_no") or payload.get("serial_number") or lbl.label_no
                mat_code = lbl.material.material_code if lbl.material else (payload.get("material_code") or "UNKNOWN")
                mat_name = lbl.material.material_name if lbl.material else mat_code
                sn_str = str(sn).strip()

                if material_code and material_code.strip().upper() not in mat_code.upper():
                    continue

                bin_code_val = lbl.current_bin.bin_code if lbl.current_bin else None
                if bin_code and bin_code.strip().upper() not in (bin_code_val or "").upper():
                    continue

                if sn_str.upper() in seen_serials:
                    continue
                if sn_str.upper().startswith("SN-") or "|SER|" in lbl.label_no or (lbl.material and lbl.material.is_serial_managed):
                    results.append(
                        MaterialSerialPublic(
                            id=lbl.id,
                            serial_no=sn_str,
                            material_id=lbl.material_id,
                            material_code=mat_code,
                            material_name=mat_name,
                            current_bin_id=lbl.current_bin_id,
                            current_bin_code=bin_code_val,
                            current_bin_name=lbl.current_bin.bin_name if lbl.current_bin else None,
                            document_no=lbl.document.document_no if lbl.document else None,
                            status=lbl.status,
                            created_at=lbl.created_at,
                        )
                    )

        return results

    def _serialize_material(
        self,
        material: Material,
        *,
        available_qty: Decimal | int | float = Decimal("0"),
        stock_status: str | None = None,
        include_attachments: bool = True,
    ) -> MaterialPublic:
        qty_decimal = Decimal(str(available_qty or 0))
        reorder_level = getattr(material, "reorder_level", None)
        computed_status = stock_status
        if computed_status is None:
            if qty_decimal <= 0:
                computed_status = "Out of Stock"
            elif reorder_level is not None and qty_decimal <= reorder_level:
                computed_status = "Low Stock"
            else:
                computed_status = "Sufficient Stock"
        return MaterialPublic(
            id=material.id,
            material_code=material.material_code,
            material_name=material.material_name,
            material_description=material.material_description,
            base_uom=material.base_uom,
            material_group=material.material_group,
            is_batch_managed=material.is_batch_managed,
            is_serial_managed=material.is_serial_managed,
            shelf_life_days=getattr(material, "shelf_life_days", None),
            reorder_level=reorder_level,
            image_url=getattr(material, "image_url", None),
            attachment_url=getattr(material, "attachment_url", None) if include_attachments else None,
            attachment_name=getattr(material, "attachment_name", None),
            available_qty=qty_decimal,
            stock_status=computed_status,
        )

    def _serialize_goods_receipt_form_material(
        self,
        material: Material,
    ) -> GoodsReceiptFormMaterialPublic:
        return GoodsReceiptFormMaterialPublic(**self._serialize_material(material).model_dump())

    def _serialize_goods_receipt_form_bin(self, bin_: Bin) -> GoodsReceiptFormBinPublic:
        storage_location = bin_.storage_location
        warehouse = storage_location.warehouse if storage_location else None
        plant = warehouse.plant if warehouse else None
        if storage_location is None or warehouse is None or plant is None:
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
        *,
        fifo_rank: int | None = None,
        is_fifo_suggested: bool = False,
    ) -> WarehouseStockCandidatePublic:
        requested_qty = self._document_target_quantity(item)
        remaining_qty = self._remaining_document_quantity(item)
        batch = quant.batch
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
            bin_id=quant.bin_id,
            bin_code=quant.bin.bin_code if quant.bin else None,
            material_id=quant.material_id,
            material_code=quant.material.material_code,
            material_name=quant.material.material_name,
            batch_id=quant.batch_id,
            batch_code=batch.batch_code if batch else None,
            storage_unit_id=quant.storage_unit_id,
            su_no=quant.storage_unit.su_no if quant.storage_unit else None,
            available_qty=quant.available_qty,
            requested_qty=requested_qty,
            remaining_qty=remaining_qty,
            uom=quant.uom,
            inventory_date=quant.last_inventory_date,
            stock_received_at=quant.created_at,
            manufacturing_date=batch.manufacturing_date if batch else None,
            expiry_date=batch.expiry_date if batch else None,
            fifo_rank=fifo_rank,
            is_fifo_suggested=is_fifo_suggested,
        )

    def _serialize_pi_document(
        self,
        document: PhysicalInventoryDocument,
    ) -> PhysicalInventoryDocumentPublic:
        item_count = len(document.items)
        counted_item_count = sum(
            1 for item in document.items
            if item.first_physical_quantity is not None or item.counted_qty is not None or item.final_physical_quantity is not None
        )
        verified_item_count = sum(1 for item in document.items if item.count_status == "VERIFIED")
        difference_item_count = sum(
            1 for item in document.items
            if (item.difference is not None and item.difference != 0) or (item.variance_qty is not None and item.variance_qty != 0)
        )
        recount_required_item_count = sum(1 for item in document.items if item.recount_required)
        recounted_item_count = sum(
            1 for item in document.items
            if item.recount_status == "COMPLETED" or item.recount_quantity is not None
        )

        created_by_name = (
            document.created_by.full_name or document.created_by.username or document.created_by.email
            if document.created_by else None
        )
        verified_by_name = (
            document.verified_by.full_name or document.verified_by.username or document.verified_by.email
            if document.verified_by else None
        )
        approved_by_name = (
            document.approved_by.full_name or document.approved_by.username or document.approved_by.email
            if document.approved_by else None
        )
        rejected_by_name = (
            document.rejected_by.full_name or document.rejected_by.username or document.rejected_by.email
            if document.rejected_by else None
        )
        posted_by_name = (
            document.posted_by.full_name or document.posted_by.username or document.posted_by.email
            if document.posted_by else None
        )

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
            created_by_name=created_by_name,
            verified_by_user_id=document.verified_by_user_id,
            verified_by_name=verified_by_name,
            approved_by_user_id=document.approved_by_user_id,
            approved_by_name=approved_by_name,
            approved_at=document.approved_at,
            rejected_by_user_id=document.rejected_by_user_id,
            rejected_by_name=rejected_by_name,
            rejected_at=document.rejected_at,
            rejection_reason=document.rejection_reason,
            posted_by_user_id=document.posted_by_user_id,
            posted_by_name=posted_by_name,
            posted_at=document.posted_at,
            remarks=document.remarks,
            item_count=item_count,
            counted_item_count=counted_item_count,
            verified_item_count=verified_item_count,
            difference_item_count=difference_item_count,
            recount_required_item_count=recount_required_item_count,
            recounted_item_count=recounted_item_count,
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
        warehouse_code: str | None = None,
        storage_location_id: uuid.UUID | None = None,
        bin_id: uuid.UUID | None = None,
        bin_code: str | None = None,
        material_code: str | None = None,
        batch_code: str | None = None,
        su_no: str | None = None,
        supplier_code: str | None = None,
        only_positive: bool = True,
        offset: int = 0,
        limit: int = 200,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> list[InventoryQuantPublic]:
        stmt: Select[tuple[InventoryQuant]] = (
            select(InventoryQuant)
            .options(
                joinedload(InventoryQuant.plant),
                joinedload(InventoryQuant.warehouse),
                joinedload(InventoryQuant.storage_location),
                joinedload(InventoryQuant.bin).joinedload(Bin.rack),
                joinedload(InventoryQuant.material),
                joinedload(InventoryQuant.batch),
                joinedload(InventoryQuant.storage_unit),
                joinedload(InventoryQuant.supplier),
            )
            .order_by(InventoryQuant.updated_at.desc())
            .offset(offset)
            .limit(limit)
        )

        if plant_id is not None:
            stmt = stmt.where(InventoryQuant.plant_id == plant_id)
        if warehouse_id is not None:
            stmt = stmt.where(InventoryQuant.warehouse_id == warehouse_id)
        if warehouse_code is not None:
            wh = warehouse_code.strip().upper()
            stmt = stmt.join(InventoryQuant.warehouse).where(Warehouse.warehouse_code == wh)
        if storage_location_id is not None:
            stmt = stmt.where(InventoryQuant.storage_location_id == storage_location_id)
        if bin_id is not None:
            stmt = stmt.where(InventoryQuant.bin_id == bin_id)
        if bin_code is not None:
            normalized_bin_code = bin_code.strip().upper()
            stmt = stmt.join(InventoryQuant.bin).where(Bin.bin_code == normalized_bin_code)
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

        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                return []
            stmt = stmt.where(InventoryQuant.warehouse_id.in_(permitted_warehouse_ids))

        return [self._serialize_quant(row) for row in self._db.scalars(stmt).unique().all()]

    def list_empty_bins(
        self,
        *,
        warehouse_id: uuid.UUID | None = None,
        warehouse_code: str | None = None,
        rack_code: str | None = None,
        storage_location_id: uuid.UUID | None = None,
        storage_location_code: str | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        offset: int = 0,
        limit: int = 500,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> list[EmptyBinPublic]:
        occupied_bin_ids = (
            select(InventoryQuant.bin_id)
            .where(
                InventoryQuant.bin_id.is_not(None),
                InventoryQuant.available_qty > 0,
            )
            .distinct()
        )

        order_desc = (sort_order or "").strip().lower() == "desc"
        sort_key = (sort_by or "bin_code").strip().lower()
        if sort_key == "rack_code":
            primary_col = Rack.rack_code
        elif sort_key == "storage_location_code":
            primary_col = StorageLocation.storage_location_code
        else:
            primary_col = Bin.bin_code
        order_expr = primary_col.desc() if order_desc else primary_col.asc()

        stmt = (
            select(Bin, StorageLocation, Warehouse, OrgUnit, Rack)
            .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(OrgUnit, OrgUnit.id == Warehouse.plant_id)
            .outerjoin(Rack, Rack.id == Bin.rack_id)
            .where(~Bin.id.in_(occupied_bin_ids))
            .order_by(order_expr, Bin.bin_code.asc())
            .offset(offset)
            .limit(limit)
        )
        if warehouse_id is not None:
            stmt = stmt.where(Warehouse.id == warehouse_id)
        if warehouse_code is not None:
            stmt = stmt.where(Warehouse.warehouse_code == warehouse_code.strip().upper())
        if rack_code is not None and rack_code.strip():
            stmt = stmt.where(Rack.rack_code == rack_code.strip().upper())
        if storage_location_id is not None:
            stmt = stmt.where(StorageLocation.id == storage_location_id)
        if storage_location_code is not None:
            stmt = stmt.where(StorageLocation.storage_location_code == storage_location_code.strip().upper())
        if search is not None and search.strip():
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Bin.bin_code.ilike(pattern),
                    Rack.rack_code.ilike(pattern),
                    StorageLocation.storage_location_code.ilike(pattern),
                    Warehouse.warehouse_code.ilike(pattern),
                    OrgUnit.code.ilike(pattern),
                )
            )
        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                return []
            stmt = stmt.where(Warehouse.id.in_(permitted_warehouse_ids))

        results: list[EmptyBinPublic] = []
        for bin_, storage_location, warehouse, plant, rack in self._db.execute(stmt).all():
            results.append(
                EmptyBinPublic(
                    bin_id=bin_.id,
                    bin_code=bin_.bin_code,
                    bin_name=bin_.bin_name,
                    rack_id=rack.id if rack else None,
                    rack_code=rack.rack_code if rack else None,
                    rack_name=rack.rack_name if rack else None,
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

    def list_filter_options(
        self,
        *,
        filter_type: str = "all",
        search: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> WarehouseFiltersPublic:
        kind = (filter_type or "all").strip().lower()
        term = f"%{search.strip()}%" if search and search.strip() else None

        materials: list[FilterOptionPublic] = []
        suppliers: list[FilterOptionPublic] = []
        racks: list[FilterOptionPublic] = []
        storage_locations: list[FilterOptionPublic] = []

        if kind in {"all", "materials"}:
            mat_stmt = (
                select(Material.material_code, Material.material_name)
                .where(Material.is_active.is_(True))
                .order_by(Material.material_code.asc())
            )
            if term is not None:
                mat_stmt = mat_stmt.where(
                    or_(
                        Material.material_code.ilike(term),
                        Material.material_name.ilike(term),
                    )
                )
            mat_rows = self._db.execute(mat_stmt.offset(offset).limit(limit)).all()
            materials = [
                FilterOptionPublic(code=code, name=name or "")
                for code, name in mat_rows
            ]

        if kind in {"all", "suppliers"}:
            sup_stmt = (
                select(Supplier.supplier_code, Supplier.supplier_name)
                .where(Supplier.is_active.is_(True))
                .order_by(Supplier.supplier_code.asc())
            )
            if term is not None:
                sup_stmt = sup_stmt.where(
                    or_(
                        Supplier.supplier_code.ilike(term),
                        Supplier.supplier_name.ilike(term),
                    )
                )
            sup_rows = self._db.execute(sup_stmt.offset(offset).limit(limit)).all()
            suppliers = [
                FilterOptionPublic(code=code, name=name or "")
                for code, name in sup_rows
            ]

        if kind in {"all", "racks"}:
            rack_stmt = (
                select(Rack.rack_code, Rack.rack_name)
                .order_by(Rack.rack_code.asc())
            )
            if term is not None:
                rack_stmt = rack_stmt.where(
                    or_(
                        Rack.rack_code.ilike(term),
                        Rack.rack_name.ilike(term),
                    )
                )
            rack_rows = self._db.execute(rack_stmt.offset(offset).limit(limit)).all()
            racks = [
                FilterOptionPublic(code=code, name=name or "")
                for code, name in rack_rows
            ]

        if kind in {"all", "storage_locations"}:
            loc_stmt = (
                select(
                    StorageLocation.storage_location_code,
                    StorageLocation.storage_location_name,
                )
                .order_by(StorageLocation.storage_location_code.asc())
            )
            if term is not None:
                loc_stmt = loc_stmt.where(
                    or_(
                        StorageLocation.storage_location_code.ilike(term),
                        StorageLocation.storage_location_name.ilike(term),
                    )
                )
            loc_rows = self._db.execute(loc_stmt.offset(offset).limit(limit)).all()
            storage_locations = [
                FilterOptionPublic(code=code, name=name or "")
                for code, name in loc_rows
            ]

        return WarehouseFiltersPublic(
            materials=materials,
            suppliers=suppliers,
            racks=racks,
            storage_locations=storage_locations,
        )

    def _label_summary_stmt(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ):
        stmt = (
            select(
                WarehouseDocument.id.label("document_id"),
                WarehouseDocument.document_no.label("document_no"),
                func.max(func.coalesce(WarehouseLabel.last_printed_at, WarehouseLabel.created_at)).label("last_printed_at"),
                Supplier.supplier_code.label("supplier_code"),
                Supplier.supplier_name.label("supplier_name"),
                func.count(
                    func.distinct(func.coalesce(WarehouseLabel.document_item_id, WarehouseLabel.id))
                ).label("printed_items"),
            )
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseLabel.document_id)
            .outerjoin(Material, Material.id == WarehouseLabel.material_id)
            .outerjoin(Supplier, Supplier.id == WarehouseDocument.supplier_id)
            .outerjoin(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .where(WarehouseLabel.document_id.is_not(None))
        )
        if material_code is not None and material_code.strip():
            stmt = stmt.where(Material.material_code == material_code.strip().upper())
        if supplier_code is not None and supplier_code.strip():
            stmt = stmt.where(Supplier.supplier_code == supplier_code.strip().upper())
        if warehouse_code is not None and warehouse_code.strip():
            stmt = stmt.where(func.upper(Warehouse.warehouse_code) == warehouse_code.strip().upper())
        label_date_expr = func.date(
            func.coalesce(WarehouseLabel.last_printed_at, WarehouseLabel.created_at)
        )
        if date_from is not None:
            stmt = stmt.where(label_date_expr >= date_from)
        if date_to is not None:
            stmt = stmt.where(label_date_expr <= date_to)
        if search is not None and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    WarehouseDocument.document_no.ilike(term),
                    Supplier.supplier_code.ilike(term),
                    Supplier.supplier_name.ilike(term),
                )
            )

        return stmt.group_by(
            WarehouseDocument.id,
            WarehouseDocument.document_no,
            Supplier.supplier_code,
            Supplier.supplier_name,
        )

    def count_label_summary(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> int:
        stmt = self._label_summary_stmt(
            search=search,
            material_code=material_code,
            supplier_code=supplier_code,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )
        return int(self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)

    def list_label_summary(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> list[WarehouseLabelSummaryPublic]:
        stmt = self._label_summary_stmt(
            search=search,
            material_code=material_code,
            supplier_code=supplier_code,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )

        last_printed_col = func.max(func.coalesce(WarehouseLabel.last_printed_at, WarehouseLabel.created_at))
        is_desc = (sort_order or "").strip().lower() == "desc"
        sort_key = (sort_by or "").strip().lower()
        if sort_key == "created_at":
            created_col = func.max(WarehouseDocument.created_at)
            stmt = stmt.order_by(created_col.desc() if is_desc else created_col.asc(), WarehouseDocument.id.desc())
        elif sort_key in {"gr_no", "document_no"}:
            order_col = WarehouseDocument.document_no.desc() if is_desc else WarehouseDocument.document_no.asc()
            stmt = stmt.order_by(order_col, last_printed_col.desc())
        elif sort_key == "material":
            order_col = func.min(Material.material_code).desc() if is_desc else func.min(Material.material_code).asc()
            stmt = stmt.order_by(order_col, last_printed_col.desc())
        elif sort_key == "supplier":
            order_col = Supplier.supplier_code.desc() if is_desc else Supplier.supplier_code.asc()
            stmt = stmt.order_by(order_col, last_printed_col.desc())
        else:
            # Default / created_at / date: newest by last printed (or created) first
            date_desc = (sort_order or "desc").strip().lower() != "asc"
            order_col = last_printed_col.desc() if date_desc else last_printed_col.asc()
            stmt = stmt.order_by(order_col)

        rows = self._db.execute(stmt.offset(offset).limit(limit)).all()
        return [
            WarehouseLabelSummaryPublic(
                document_id=row.document_id,
                document_no=row.document_no,
                last_printed_at=row.last_printed_at,
                supplier_code=row.supplier_code,
                supplier_name=row.supplier_name,
                printed_items=int(row.printed_items),
            )
            for row in rows
        ]

    def list_labels(
        self,
        *,
        document_id: uuid.UUID | None = None,
        label_no: str | None = None,
        document_no: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        su_no: str | None = None,
        search: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[WarehouseLabelPublic]:
        stmt = (
            select(WarehouseLabel)
            .options(
                joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.warehouse),
                joinedload(WarehouseLabel.document).joinedload(WarehouseDocument.supplier),
                joinedload(WarehouseLabel.document_item).joinedload(WarehouseDocumentItem.movement_type),
                joinedload(WarehouseLabel.storage_unit),
                joinedload(WarehouseLabel.material),
                joinedload(WarehouseLabel.batch),
            )
        )
        joined_document = False
        joined_material = False
        joined_supplier = False

        if document_id is not None:
            stmt = stmt.where(WarehouseLabel.document_id == document_id)
        if label_no is not None:
            stmt = stmt.where(WarehouseLabel.label_no.ilike(f"%{label_no.strip()}%"))
        if document_no is not None:
            stmt = stmt.join(WarehouseLabel.document)
            joined_document = True
            stmt = stmt.where(
                WarehouseDocument.document_no.ilike(f"%{document_no.strip()}%")
            )
        if material_code is not None and material_code.strip():
            stmt = stmt.join(WarehouseLabel.material)
            joined_material = True
            stmt = stmt.where(Material.material_code == material_code.strip().upper())
        if supplier_code is not None and supplier_code.strip():
            if not joined_document:
                stmt = stmt.outerjoin(WarehouseLabel.document)
                joined_document = True
            stmt = stmt.outerjoin(WarehouseDocument.supplier)
            joined_supplier = True
            stmt = stmt.where(Supplier.supplier_code == supplier_code.strip().upper())
        if su_no is not None:
            stmt = stmt.join(WarehouseLabel.storage_unit)
            stmt = stmt.where(StorageUnit.su_no == su_no.strip().upper())
        if warehouse_code is not None:
            wh = warehouse_code.strip().upper()
            if not joined_document:
                stmt = stmt.join(WarehouseLabel.document)
                joined_document = True
            stmt = stmt.join(WarehouseDocument.warehouse).where(Warehouse.warehouse_code == wh)
        label_date_expr = func.date(
            func.coalesce(WarehouseLabel.last_printed_at, WarehouseLabel.created_at)
        )
        if date_from is not None:
            stmt = stmt.where(label_date_expr >= date_from)
        if date_to is not None:
            stmt = stmt.where(label_date_expr <= date_to)
        if search is not None and search.strip():
            term = f"%{search.strip()}%"
            if not joined_document:
                stmt = stmt.outerjoin(WarehouseLabel.document)
                joined_document = True
            if not joined_material:
                stmt = stmt.outerjoin(WarehouseLabel.material)
                joined_material = True
            if not joined_supplier:
                stmt = stmt.outerjoin(WarehouseDocument.supplier)
                joined_supplier = True
            serial_expr = WarehouseLabel.qr_payload["serial_no"].as_string()
            stmt = stmt.where(
                or_(
                    WarehouseLabel.label_no.ilike(term),
                    serial_expr.ilike(term),
                    WarehouseDocument.document_no.ilike(term),
                    Material.material_code.ilike(term),
                    Material.material_name.ilike(term),
                    Supplier.supplier_code.ilike(term),
                    Supplier.supplier_name.ilike(term),
                )
            )

        is_desc = (sort_order or "").strip().lower() == "desc"
        sort_key = (sort_by or "").strip().lower()
        if sort_key in {"gr_no", "document_no"}:
            if not joined_document:
                stmt = stmt.outerjoin(WarehouseLabel.document)
            order_col = WarehouseDocument.document_no.desc() if is_desc else WarehouseDocument.document_no.asc()
            stmt = stmt.order_by(order_col, WarehouseLabel.created_at.desc())
        elif sort_key == "material":
            if not joined_material:
                stmt = stmt.outerjoin(WarehouseLabel.material)
            order_col = Material.material_code.desc() if is_desc else Material.material_code.asc()
            stmt = stmt.order_by(order_col, WarehouseLabel.created_at.desc())
        elif sort_key == "supplier":
            if not joined_document:
                stmt = stmt.outerjoin(WarehouseLabel.document)
            if not joined_supplier:
                stmt = stmt.outerjoin(WarehouseDocument.supplier)
            order_col = Supplier.supplier_code.desc() if is_desc else Supplier.supplier_code.asc()
            stmt = stmt.order_by(order_col, WarehouseLabel.created_at.desc())
        else:
            stmt = stmt.order_by(WarehouseLabel.created_at.desc())

        stmt = stmt.offset(offset).limit(limit)
        return [self._serialize_label(label) for label in self._db.scalars(stmt).unique().all()]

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
        offset: int = 0,
        limit: int = 200,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> list[WarehouseDocumentPublic]:
        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                return []
            if warehouse_id is not None and warehouse_id not in permitted_warehouse_ids:
                return []

        stmt = (
            select(WarehouseDocument)
            .options(
                joinedload(WarehouseDocument.plant),
                joinedload(WarehouseDocument.warehouse),
                joinedload(WarehouseDocument.supplier),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.material),
                selectinload(WarehouseDocument.items).joinedload(WarehouseDocumentItem.movement_type),
            )
            .where(WarehouseDocument.document_type.in_(document_types))
            .order_by(WarehouseDocument.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if status_filter is not None:
            stmt = stmt.where(WarehouseDocument.status == status_filter.strip().upper())
        if plant_id is not None:
            stmt = stmt.where(WarehouseDocument.plant_id == plant_id)
        if warehouse_id is not None:
            stmt = stmt.where(WarehouseDocument.warehouse_id == warehouse_id)
        elif permitted_warehouse_ids is not None:
            if "PLANT_TRANSFER" in document_types:
                permitted_wh_codes = {
                    wh.warehouse_code
                    for wh in self._db.scalars(
                        select(Warehouse).where(Warehouse.id.in_(permitted_warehouse_ids))
                    ).all()
                    if wh and wh.warehouse_code
                }
                stmt = stmt.where(
                    (WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
                    | (
                        (WarehouseDocument.document_type == "PLANT_TRANSFER")
                        & (
                            WarehouseDocument.meta_json[
                                "destination_warehouse_code"
                            ].as_string().in_(permitted_wh_codes)
                        )
                    )
                )
            else:
                stmt = stmt.where(WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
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

    def build_goods_receipt_form_options(
        self,
        *,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> GoodsReceiptFormOptionsPublic:
        return goods_receipts.build_goods_receipt_form_options(
            self,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def list_goods_receipts(
        self,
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
        return goods_receipts.list_goods_receipts(
            self,
            status_filter=status_filter,
            plant_id=plant_id,
            warehouse_id=warehouse_id,
            document_no=document_no,
            external_reference_no=external_reference_no,
            material_code=material_code,
            offset=offset,
            limit=limit,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def count_goods_receipts(
        self,
        *,
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        document_no: str | None = None,
        external_reference_no: str | None = None,
        material_code: str | None = None,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> int:
        return goods_receipts.count_goods_receipts(
            self,
            status_filter=status_filter,
            plant_id=plant_id,
            warehouse_id=warehouse_id,
            document_no=document_no,
            external_reference_no=external_reference_no,
            material_code=material_code,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def create_goods_receipt(
        self,
        payload: GoodsReceiptCreateRequest,
        *,
        actor_user_id: int,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> WarehouseDocumentPublic:
        return goods_receipts.create_goods_receipt(
            self,
            payload,
            actor_user_id=actor_user_id,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def update_goods_receipt(
        self,
        document_id: uuid.UUID,
        payload: GoodsReceiptCreateRequest,
        *,
        actor_user_id: int,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> WarehouseDocumentPublic:
        return goods_receipts.update_goods_receipt(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def import_goods_receipts(
        self,
        rows: list[dict[str, object]],
        *,
        actor_user_id: int,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> ImportResult:
        return goods_receipts.import_goods_receipts(
            self,
            rows,
            actor_user_id=actor_user_id,
            permitted_warehouse_ids=permitted_warehouse_ids,
        )

    def build_material_import_template(self) -> bytes:
        from modules.warehouse.services import materials as material_service
        return material_service.build_material_import_template(self)

    def import_materials(
        self,
        rows: list[dict[str, object]],
        *,
        actor_user_id: int | None = None,
    ) -> ImportResult:
        from modules.warehouse.services import materials as material_service
        return material_service.import_materials(self, rows, actor_user_id=actor_user_id)

    def export_materials(self) -> bytes:
        from modules.warehouse.services import materials as material_service
        return material_service.export_materials(self)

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
        return transfers.create_bin_transfer_document(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def confirm_bin_transfer_document(
        self,
        document_id: uuid.UUID,
        payload: BinTransferConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return transfers.confirm_bin_transfer_document(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def execute_bin_transfer(
        self,
        payload: BinTransferExecuteRequest,
        *,
        actor_user_id: int,
    ) -> BinTransferExecuteResult:
        return transfers.execute_bin_transfer(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def execute_bin_transfer_batch(
        self,
        payload: BinTransferBatchExecuteRequest,
        *,
        actor_user_id: int,
    ) -> BinTransferBatchExecuteResult:
        return transfers.execute_bin_transfer_batch(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def create_plant_transfer_document(
        self,
        payload: PlantTransferCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return transfers.create_plant_transfer_document(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def confirm_plant_transfer_document(
        self,
        document_id: uuid.UUID,
        payload: PlantTransferConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return transfers.confirm_plant_transfer_document(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def create_storage_location_transfer_document(
        self,
        payload: StorageLocationTransferCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return transfers.create_storage_location_transfer_document(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def confirm_storage_location_transfer_document(
        self,
        document_id: uuid.UUID,
        payload: StorageLocationTransferConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return transfers.confirm_storage_location_transfer_document(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def create_return_document(
        self,
        payload: ReturnDocumentCreateRequest,
        *,
        document_type: str,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return returns.create_return_document(
            self,
            payload,
            document_type=document_type,
            actor_user_id=actor_user_id,
        )

    def confirm_return_document(
        self,
        document_id: uuid.UUID,
        payload: ReturnConfirmRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return returns.confirm_return_document(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def create_supplier_return_document(
        self,
        payload: SupplierReturnCreateRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return returns.create_supplier_return_document(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def dispatch_supplier_return_document(
        self,
        document_id: uuid.UUID,
        payload: SupplierReturnDispatchRequest,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        return returns.dispatch_supplier_return_document(
            self,
            document_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def list_quality_inspections(
        self,
        *,
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        warehouse_code: str | None = None,
        document_id: uuid.UUID | None = None,
        document_no: str | None = None,
        material_code: str | None = None,
        search: str | None = None,
        offset: int = 0,
        limit: int = 20,
        ensure_missing: bool = False,
    ) -> list[QualityInspectionListItemPublic]:
        return quality_inspections.list_quality_inspections(
            self,
            status_filter=status_filter,
            plant_id=plant_id,
            warehouse_id=warehouse_id,
            warehouse_code=warehouse_code,
            document_id=document_id,
            document_no=document_no,
            material_code=material_code,
            search=search,
            offset=offset,
            limit=limit,
            ensure_missing=ensure_missing,
        )

    def count_quality_inspection_documents(
        self,
        *,
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        warehouse_code: str | None = None,
        document_id: uuid.UUID | None = None,
        document_no: str | None = None,
        material_code: str | None = None,
        search: str | None = None,
    ) -> int:
        return quality_inspections.count_quality_inspection_documents(
            self,
            status_filter=status_filter,
            plant_id=plant_id,
            warehouse_id=warehouse_id,
            warehouse_code=warehouse_code,
            document_id=document_id,
            document_no=document_no,
            material_code=material_code,
            search=search,
        )

    def get_quality_inspection(
        self,
        inspection_id: uuid.UUID,
    ) -> QualityInspectionRecordPublic:
        return quality_inspections.get_quality_inspection(self, inspection_id)

    def submit_quality_inspection(
        self,
        inspection_id: uuid.UUID,
        payload: QualityInspectionSubmitRequest,
        *,
        actor_user_id: int,
    ) -> QualityInspectionRecordPublic:
        return quality_inspections.submit_quality_inspection(
            self,
            inspection_id,
            payload,
            actor_user_id=actor_user_id,
        )

    def submit_quality_inspection_batch(
        self,
        payload: QualityInspectionBatchSubmitRequest,
        *,
        actor_user_id: int,
    ) -> list[QualityInspectionRecordPublic]:
        return quality_inspections.submit_quality_inspection_batch(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def list_pending_putaway(
        self,
        *,
        warehouse_id: uuid.UUID | None = None,
        material_code: str | None = None,
        offset: int = 0,
        limit: int = 200,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> list[WarehouseDocumentItemPublic]:
        if permitted_warehouse_ids is not None:
            if len(permitted_warehouse_ids) == 0:
                return []
            if warehouse_id is not None and warehouse_id not in permitted_warehouse_ids:
                return []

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
            .offset(offset)
            .limit(limit)
        )
        if permitted_warehouse_ids is not None:
            stmt = stmt.where(WarehouseDocument.warehouse_id.in_(permitted_warehouse_ids))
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
        offset: int = 0,
        limit: int = 500,
    ) -> list[WarehouseStockCandidatePublic]:
        """Return pick stock for an issue document in FIFO order (oldest first)."""
        document = self._get_document_by_types(document_id, ISSUE_DOCUMENT_TYPES)
        candidates: list[WarehouseStockCandidatePublic] = []
        for item in sorted(document.items, key=lambda row: row.line_no):
            remaining_qty = self._remaining_document_quantity(item)
            if remaining_qty <= 0:
                continue
            stmt = (
                select(InventoryQuant)
                .outerjoin(MaterialBatch, MaterialBatch.id == InventoryQuant.batch_id)
                .options(
                    joinedload(InventoryQuant.warehouse),
                    joinedload(InventoryQuant.storage_location),
                    joinedload(InventoryQuant.bin),
                    joinedload(InventoryQuant.material),
                    joinedload(InventoryQuant.batch),
                    joinedload(InventoryQuant.storage_unit),
                )
                .where(
                    InventoryQuant.material_id == item.material_id,
                    InventoryQuant.available_qty > 0,
                    InventoryQuant.bin_id.is_not(None),
                )
                # FIFO: oldest manufacturing / receipt stock first
                .order_by(
                    nulls_last(MaterialBatch.manufacturing_date.asc()),
                    nulls_last(MaterialBatch.created_at.asc()),
                    InventoryQuant.created_at.asc(),
                    nulls_last(InventoryQuant.last_inventory_date.asc()),
                    InventoryQuant.available_qty.asc(),
                )
            )
            if document.warehouse_id is not None:
                stmt = stmt.where(InventoryQuant.warehouse_id == document.warehouse_id)
            if item.batch_id is not None:
                stmt = stmt.where(InventoryQuant.batch_id == item.batch_id)

            fifo_rank = 0
            for quant in self._db.scalars(stmt).unique().all():
                fifo_rank += 1
                candidates.append(
                    self._serialize_stock_candidate(
                        item,
                        quant,
                        fifo_rank=fifo_rank,
                        is_fifo_suggested=fifo_rank == 1,
                    )
                )
                if len(candidates) >= offset + limit:
                    return candidates[offset : offset + limit]
        return candidates[offset : offset + limit]

    def create_issue_tasks(
        self,
        document_id: uuid.UUID,
        *,
        assigned_to_user_id: int | None = None,
        priority: str = "MEDIUM",
        due_at: datetime | None = None,
    ) -> list[WarehouseTaskPublic]:
        return tasks.create_issue_tasks(
            self,
            document_id,
            assigned_to_user_id=assigned_to_user_id,
            priority=priority,
            due_at=due_at,
        )

    def list_physical_inventory_documents(
        self,
        *,
        status_filter: str | None = None,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        offset: int = 0,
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
            .offset(offset)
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
        return physical_inventory.create_physical_inventory_document(
            self,
            payload,
            actor_user_id=actor_user_id,
        )

    def generate_physical_inventory_items(
        self,
        document_id: uuid.UUID,
    ) -> list[PhysicalInventoryItemPublic]:
        return physical_inventory.generate_physical_inventory_items(self, document_id)

    def start_counting_physical_inventory(
        self,
        document_id: uuid.UUID,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.start_counting(self, document_id, actor_user_id=actor_user_id)

    def save_physical_inventory_counts(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventorySaveCountsRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.save_physical_counts(self, document_id, payload, actor_user_id=actor_user_id)

    def count_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        counted_qty: Decimal,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.count_physical_inventory_item(
            self,
            item_id=item_id,
            counted_qty=counted_qty,
            remarks=remarks,
            actor_user_id=actor_user_id,
        )

    def recount_scan_bin(
        self,
        document_id: uuid.UUID,
        bin_code: str,
    ) -> PhysicalInventoryRecountScanBinResponse:
        return physical_inventory.recount_scan_bin(self, document_id, bin_code)

    def recount_scan_material(
        self,
        document_id: uuid.UUID,
        *,
        bin_id: uuid.UUID,
        material_code_or_barcode: str,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.recount_scan_material(
            self,
            document_id,
            bin_id=bin_id,
            material_code_or_barcode=material_code_or_barcode,
        )

    def save_physical_inventory_recount(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryRecountSaveRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.save_recount(self, document_id, payload, actor_user_id=actor_user_id)

    def complete_physical_inventory_bin_recount(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryRecountCompleteBinRequest,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.complete_bin_recount(self, document_id, payload)

    def record_physical_inventory_discrepancy(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryDiscrepancyRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.record_discrepancy(self, document_id, payload, actor_user_id=actor_user_id)

    def submit_physical_inventory_for_approval(
        self,
        document_id: uuid.UUID,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.submit_for_approval(self, document_id, actor_user_id=actor_user_id)

    def approve_physical_inventory(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryApproveRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.approve_physical_inventory(self, document_id, payload, actor_user_id=actor_user_id)

    def reject_physical_inventory(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryRejectRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.reject_physical_inventory(self, document_id, payload, actor_user_id=actor_user_id)

    def post_physical_inventory_stock_adjustment(
        self,
        document_id: uuid.UUID,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.post_stock_adjustment(self, document_id, actor_user_id=actor_user_id)

    def cancel_physical_inventory(
        self,
        document_id: uuid.UUID,
        payload: PhysicalInventoryCancelRequest,
        *,
        actor_user_id: int,
    ) -> PhysicalInventoryDocumentPublic:
        return physical_inventory.cancel_physical_inventory(self, document_id, payload, actor_user_id=actor_user_id)

    def verify_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.verify_physical_inventory_item(
            self,
            item_id=item_id,
            remarks=remarks,
            actor_user_id=actor_user_id,
        )

    def get_storage_unit_public(self, su_no: str) -> StorageUnitPublic:
        return self._serialize_storage_unit(self._get_storage_unit_by_no(su_no.strip().upper()))

    def _pending_print_summary_stmt(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ):
        printed_item_ids = (
            select(WarehouseLabel.document_item_id)
            .where(
                WarehouseLabel.document_item_id.is_not(None),
                WarehouseLabel.status == "ACTIVE",
            )
            .distinct()
        )
        unready_qi_item_ids = (
            select(WarehouseDocumentItem.id)
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .join(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .outerjoin(QualityInspection, QualityInspection.document_item_id == WarehouseDocumentItem.id)
            .where(
                WarehouseDocument.document_type == "GOODS_RECEIPT",
                Warehouse.is_quality_inspection_enabled.is_(True),
                (
                    QualityInspection.id.is_(None)
                    | QualityInspection.status.in_(("PENDING", "REJECTED"))
                    | (QualityInspection.accepted_qty <= 0)
                ),
            )
        )
        stmt = (
            select(
                WarehouseDocument.id.label("document_id"),
                WarehouseDocument.document_no.label("document_no"),
                WarehouseDocument.posting_date.label("posting_date"),
                WarehouseDocument.document_date.label("document_date"),
                WarehouseDocument.created_at.label("created_at"),
                Supplier.supplier_code.label("supplier_code"),
                Supplier.supplier_name.label("supplier_name"),
                func.count(WarehouseDocumentItem.id).label("pending_items"),
            )
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .join(Material, Material.id == WarehouseDocumentItem.material_id)
            .outerjoin(Supplier, Supplier.id == WarehouseDocument.supplier_id)
            .outerjoin(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .where(
                WarehouseDocument.document_type.in_(("GOODS_RECEIPT", "PUTAWAY")),
                WarehouseDocumentItem.id.not_in(printed_item_ids),
                WarehouseDocumentItem.id.not_in(unready_qi_item_ids),
            )
        )
        if material_code is not None and material_code.strip():
            stmt = stmt.where(Material.material_code == material_code.strip().upper())
        if supplier_code is not None and supplier_code.strip():
            stmt = stmt.where(Supplier.supplier_code == supplier_code.strip().upper())
        if warehouse_code is not None and warehouse_code.strip():
            stmt = stmt.where(func.upper(Warehouse.warehouse_code) == warehouse_code.strip().upper())
        doc_date_expr = func.coalesce(
            WarehouseDocument.posting_date,
            WarehouseDocument.document_date,
            func.date(WarehouseDocument.created_at),
        )
        if date_from is not None:
            stmt = stmt.where(doc_date_expr >= date_from)
        if date_to is not None:
            stmt = stmt.where(doc_date_expr <= date_to)
        if search is not None and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    WarehouseDocument.document_no.ilike(term),
                    Supplier.supplier_code.ilike(term),
                    Supplier.supplier_name.ilike(term),
                )
            )

        return stmt.group_by(
            WarehouseDocument.id,
            WarehouseDocument.document_no,
            WarehouseDocument.posting_date,
            WarehouseDocument.document_date,
            WarehouseDocument.created_at,
            Supplier.supplier_code,
            Supplier.supplier_name,
        )

    def count_pending_print_summary(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> int:
        stmt = self._pending_print_summary_stmt(
            search=search,
            material_code=material_code,
            supplier_code=supplier_code,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )
        return int(self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)

    def list_pending_print_summary(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        warehouse_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> list[PendingLabelSummaryPublic]:
        stmt = self._pending_print_summary_stmt(
            search=search,
            material_code=material_code,
            supplier_code=supplier_code,
            warehouse_code=warehouse_code,
            date_from=date_from,
            date_to=date_to,
        )

        is_desc = (sort_order or "").strip().lower() == "desc"
        sort_key = (sort_by or "").strip().lower()
        if sort_key == "created_at":
            created_col = WarehouseDocument.created_at
            stmt = stmt.order_by(created_col.desc() if is_desc else created_col.asc(), WarehouseDocument.id.desc())
        elif sort_key in {"gr_no", "document_no"}:
            order_col = WarehouseDocument.document_no.desc() if is_desc else WarehouseDocument.document_no.asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
        elif sort_key == "material":
            order_col = func.min(Material.material_code).desc() if is_desc else func.min(Material.material_code).asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
        elif sort_key == "supplier":
            order_col = Supplier.supplier_code.desc() if is_desc else Supplier.supplier_code.asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc())
        else:
            # Default / created_at / date: newest GR first (desc unless sort_order=asc)
            date_desc = (sort_order or "desc").strip().lower() != "asc"
            order_col = WarehouseDocument.created_at.desc() if date_desc else WarehouseDocument.created_at.asc()
            stmt = stmt.order_by(order_col)

        rows = self._db.execute(stmt.offset(offset).limit(limit)).all()
        doc_ids = {row.document_id for row in rows}
        total_by_doc: dict[uuid.UUID, int] = {}
        if doc_ids:
            count_rows = self._db.execute(
                select(
                    WarehouseDocumentItem.document_id,
                    func.count(WarehouseDocumentItem.id),
                )
                .where(WarehouseDocumentItem.document_id.in_(doc_ids))
                .group_by(WarehouseDocumentItem.document_id)
            ).all()
            total_by_doc = {doc_id: int(count) for doc_id, count in count_rows}

        return [
            PendingLabelSummaryPublic(
                document_id=row.document_id,
                document_no=row.document_no,
                posting_date=row.posting_date,
                document_date=row.document_date,
                created_at=row.created_at,
                supplier_code=row.supplier_code,
                supplier_name=row.supplier_name,
                pending_items=int(row.pending_items),
                total_items=total_by_doc.get(row.document_id, int(row.pending_items)),
            )
            for row in rows
        ]

    def list_pending_print_items(
        self,
        *,
        document_id: uuid.UUID | None = None,
        search: str | None = None,
        material_code: str | None = None,
        supplier_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[PendingLabelItemPublic]:
        printed_item_ids = (
            select(WarehouseLabel.document_item_id)
            .where(
                WarehouseLabel.document_item_id.is_not(None),
                WarehouseLabel.status == "ACTIVE",
            )
            .distinct()
        )
        unready_qi_item_ids = (
            select(WarehouseDocumentItem.id)
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .join(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .outerjoin(QualityInspection, QualityInspection.document_item_id == WarehouseDocumentItem.id)
            .where(
                WarehouseDocument.document_type == "GOODS_RECEIPT",
                Warehouse.is_quality_inspection_enabled.is_(True),
                (
                    QualityInspection.id.is_(None)
                    | QualityInspection.status.in_(("PENDING", "REJECTED"))
                    | (QualityInspection.accepted_qty <= 0)
                ),
            )
        )
        stmt = (
            select(
                WarehouseDocumentItem,
                WarehouseDocument,
                Material,
                MaterialBatch,
                StorageUnit,
                Warehouse,
                OrgUnit,
                Supplier,
                MovementType,
            )
            .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
            .join(Material, Material.id == WarehouseDocumentItem.material_id)
            .outerjoin(MaterialBatch, MaterialBatch.id == WarehouseDocumentItem.batch_id)
            .outerjoin(StorageUnit, StorageUnit.id == WarehouseDocumentItem.storage_unit_id)
            .outerjoin(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .outerjoin(OrgUnit, OrgUnit.id == WarehouseDocument.plant_id)
            .outerjoin(Supplier, Supplier.id == WarehouseDocument.supplier_id)
            .outerjoin(MovementType, MovementType.id == WarehouseDocumentItem.movement_type_id)
            .where(
                WarehouseDocument.document_type.in_(("GOODS_RECEIPT", "PUTAWAY")),
                WarehouseDocumentItem.id.not_in(printed_item_ids),
                WarehouseDocumentItem.id.not_in(unready_qi_item_ids),
            )
        )
        if document_id is not None:
            stmt = stmt.where(WarehouseDocument.id == document_id)
        if material_code is not None and material_code.strip():
            stmt = stmt.where(Material.material_code == material_code.strip().upper())
        if supplier_code is not None and supplier_code.strip():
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
        if search is not None and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    WarehouseDocument.document_no.ilike(term),
                    Material.material_code.ilike(term),
                    Material.material_name.ilike(term),
                    Supplier.supplier_code.ilike(term),
                    Supplier.supplier_name.ilike(term),
                )
            )

        is_desc = (sort_order or "").strip().lower() == "desc"
        sort_key = (sort_by or "").strip().lower()
        if sort_key in {"gr_no", "document_no"}:
            order_col = WarehouseDocument.document_no.desc() if is_desc else WarehouseDocument.document_no.asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())
        elif sort_key == "material":
            order_col = Material.material_code.desc() if is_desc else Material.material_code.asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())
        elif sort_key == "supplier":
            order_col = Supplier.supplier_code.desc() if is_desc else Supplier.supplier_code.asc()
            stmt = stmt.order_by(order_col, WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())
        else:
            stmt = stmt.order_by(WarehouseDocument.created_at.desc(), WarehouseDocumentItem.line_no.asc())

        stmt = stmt.offset(offset).limit(limit)
        rows = self._db.execute(stmt).all()
        doc_ids = {document.id for _, document, *_ in rows}
        total_by_doc: dict[uuid.UUID, int] = {}
        if doc_ids:
            count_rows = self._db.execute(
                select(
                    WarehouseDocumentItem.document_id,
                    func.count(WarehouseDocumentItem.id),
                )
                .where(WarehouseDocumentItem.document_id.in_(doc_ids))
                .group_by(WarehouseDocumentItem.document_id)
            ).all()
            total_by_doc = {doc_id: int(count) for doc_id, count in count_rows}
        results: list[PendingLabelItemPublic] = []
        for item, document, material, batch, storage_unit, warehouse, plant, supplier, movement_type in rows:
            pack_type, unit_per_pack = self._extract_packaging(item)
            effective_qty = item.open_quantity if item.open_quantity is not None else item.quantity
            serial_managed = bool(material.is_serial_managed if material else False)
            results.append(
                PendingLabelItemPublic(
                    document_id=document.id,
                    document_no=document.document_no,
                    document_type=document.document_type,
                    posting_date=document.posting_date,
                    document_date=document.document_date,
                    created_at=document.created_at,
                    plant_code=plant.code if plant else None,
                    warehouse_code=warehouse.warehouse_code if warehouse else None,
                    item_id=item.id,
                    line_no=item.line_no,
                    material_id=material.id,
                    material_code=material.material_code,
                    material_name=material.material_name,
                    batch_id=batch.id if batch else None,
                    batch_code=batch.batch_code if batch else None,
                    storage_unit_id=storage_unit.id if storage_unit else None,
                    su_no=storage_unit.su_no if storage_unit else None,
                    is_serial_managed=serial_managed,
                    # Prefer open_quantity so label print list shows QI accepted qty after partial reject.
                    quantity=effective_qty,
                    open_quantity=item.open_quantity,
                    uom=item.uom,
                    pack_type=pack_type,
                    unit_per_pack=unit_per_pack,
                    label_count=self._compute_label_count(effective_qty, unit_per_pack, serial_managed),
                    supplier_code=supplier.supplier_code if supplier else None,
                    supplier_name=supplier.supplier_name if supplier else None,
                    movement_code=movement_type.movement_code if movement_type else None,
                    item_text=item.item_text,
                    total_items=total_by_doc.get(document.id),
                    printed_labels=0,
                    status=item.status,
                )
            )
        return results

    def print_labels(
        self,
        *,
        document_id: uuid.UUID,
        item_ids: list[uuid.UUID],
        copies: int,
        printer_name: str | None,
        actor_user_id: int,
        label_technology: str | None = None,
    ) -> list[WarehouseLabelPublic]:
        return labels.print_labels(
            self,
            document_id=document_id,
            item_ids=item_ids,
            copies=copies,
            printer_name=printer_name,
            actor_user_id=actor_user_id,
            label_technology=label_technology,
        )

    def get_label_public(self, label_no: str) -> WarehouseLabelPublic:
        return self._serialize_label(self._get_label(label_no.strip().upper()))

    def list_label_events(
        self,
        *,
        label_no: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[WarehouseLabelEventPublic]:
        stmt = (
            select(WarehouseLabelEvent)
            .order_by(WarehouseLabelEvent.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if label_no is not None and label_no.strip():
            stmt = stmt.where(WarehouseLabelEvent.label_no == label_no.strip().upper())
        return [self._serialize_label_event(row) for row in self._db.scalars(stmt).all()]

    def reprint_label(
        self,
        *,
        label_no: str,
        reason: str,
        copies: int,
        actor_user_id: int,
        reprint_policy: str | None = None,
    ) -> list[WarehouseLabelPublic]:
        return labels.reprint_label(
            self,
            label_no=label_no,
            reason=reason,
            copies=copies,
            actor_user_id=actor_user_id,
            reprint_policy=reprint_policy,
        )

    def cancel_label(
        self,
        *,
        label_no: str,
        reason: str,
        actor_user_id: int,
    ) -> WarehouseLabelPublic:
        return labels.cancel_label(
            self,
            label_no=label_no,
            reason=reason,
            actor_user_id=actor_user_id,
        )

    def list_tasks(
        self,
        *,
        status_filter: str | None = None,
        task_type: str | None = None,
        assigned_to_user_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        offset: int = 0,
        limit: int = 200,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> list[WarehouseTaskPublic]:
        if permitted_warehouse_ids is not None:
            if len(permitted_warehouse_ids) == 0:
                return []
            if warehouse_id is not None and warehouse_id not in permitted_warehouse_ids:
                return []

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
                selectinload(WarehouseTask.scans),
            )
            .order_by(WarehouseTask.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if permitted_warehouse_ids is not None:
            stmt = stmt.where(WarehouseTask.warehouse_id.in_(permitted_warehouse_ids))
        if warehouse_id is not None:
            stmt = stmt.where(WarehouseTask.warehouse_id == warehouse_id)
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
        result = tasks.scan_task(
            self,
            task_id=task_id,
            scan_type=scan_type,
            scan_value=scan_value,
            actor_user_id=actor_user_id,
        )
        valid, matched, message, task = result
        self._record_code_scan_history(
            process_type=task.task_type,
            scan_type=scan_type.strip().upper(),
            scan_value=scan_value.strip(),
            is_valid=valid,
            scanned_by_user_id=actor_user_id,
            message=message,
            parsed_type=matched.type if matched is not None else None,
            parsed_code=matched.code if matched is not None else None,
            matched_entity=matched,
            task_id=task_id,
            document_id=task.document_id,
            context_json={"source": "warehouse_tasks.scan"},
        )
        self._db.commit()
        return valid, matched, message, task

    def list_code_scan_history(
        self,
        *,
        process_type: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[WarehouseCodeScanHistoryPublic]:
        stmt = (
            select(WarehouseCodeScanHistory)
            .order_by(WarehouseCodeScanHistory.scanned_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if process_type is not None and process_type.strip():
            stmt = stmt.where(WarehouseCodeScanHistory.process_type == process_type.strip().upper())
        return [self._serialize_code_scan_history(row) for row in self._db.scalars(stmt).all()]

    def _find_source_quant(
        self,
        *,
        task: WarehouseTask,
        material_id: uuid.UUID,
        batch_id: uuid.UUID | None,
        storage_unit_id: uuid.UUID | None,
        required_qty: Decimal | None = None,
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

        if required_qty is not None:
            sufficient_quant = self._db.scalar(
                stmt.where(InventoryQuant.available_qty >= required_qty).order_by(
                    InventoryQuant.updated_at.desc()
                )
            )
            if sufficient_quant is not None:
                return sufficient_quant

        return self._db.scalar(
            stmt.order_by(InventoryQuant.available_qty.desc(), InventoryQuant.updated_at.desc())
        )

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
        return tasks.confirm_putaway_task(
            self,
            task_id=task_id,
            destination_bin_id=destination_bin_id,
            storage_unit_id=storage_unit_id,
            confirmed_qty=confirmed_qty,
            actor_user_id=actor_user_id,
        )

    def confirm_pick_task(
        self,
        *,
        task_id: uuid.UUID,
        source_bin_id: uuid.UUID,
        storage_unit_id: uuid.UUID | None,
        confirmed_qty: Decimal,
        serial_numbers: list[str] | None = None,
        actor_user_id: int,
    ) -> WarehouseTaskPublic:
        return tasks.confirm_pick_task(
            self,
            task_id=task_id,
            source_bin_id=source_bin_id,
            storage_unit_id=storage_unit_id,
            confirmed_qty=confirmed_qty,
            serial_numbers=serial_numbers,
            actor_user_id=actor_user_id,
        )

    def count_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        counted_qty: Decimal,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.count_physical_inventory_item(
            self,
            item_id=item_id,
            counted_qty=counted_qty,
            remarks=remarks,
            actor_user_id=actor_user_id,
        )

    def verify_physical_inventory_item(
        self,
        *,
        item_id: uuid.UUID,
        remarks: str | None,
        actor_user_id: int,
    ) -> PhysicalInventoryItemPublic:
        return physical_inventory.verify_physical_inventory_item(
            self,
            item_id=item_id,
            remarks=remarks,
            actor_user_id=actor_user_id,
        )

    def save_draft(
        self,
        *,
        payload: WarehouseDraftCreateRequest,
        actor_user_id: int,
    ) -> WarehouseDraftPublic:
        normalized_transaction_type = payload.transaction_type.strip().upper()
        normalized_status = payload.status.strip().upper()
        draft = None
        if payload.id is not None:
            draft = self._db.scalar(
                select(WarehouseDraft).where(
                    WarehouseDraft.id == payload.id,
                    WarehouseDraft.user_id == actor_user_id,
                )
            )

        if draft is None:
            stmt = select(WarehouseDraft).where(
                WarehouseDraft.user_id == actor_user_id,
                WarehouseDraft.transaction_type == normalized_transaction_type,
                WarehouseDraft.status != "COMPLETED",
            )
            if payload.gr_number:
                stmt = stmt.where(WarehouseDraft.gr_number == payload.gr_number)
            elif payload.source_bin_code:
                stmt = stmt.where(WarehouseDraft.source_bin_code == payload.source_bin_code)

            draft = self._db.scalar(stmt)

        if draft is None:
            draft = WarehouseDraft(
                id=payload.id or uuid.uuid4(),
                transaction_type=normalized_transaction_type,
                status=normalized_status,
                gr_number=payload.gr_number,
                material_code=payload.material_code,
                batch_code=payload.batch_code,
                serial_number=payload.serial_number,
                quantity=payload.quantity,
                source_bin_code=payload.source_bin_code,
                destination_bin_code=payload.destination_bin_code,
                source_storage_location_code=payload.source_storage_location_code,
                destination_storage_location_code=payload.destination_storage_location_code,
                user_id=actor_user_id,
                warehouse_id=payload.warehouse_id,
                current_step=payload.current_step,
            )
            self._db.add(draft)
        else:
            draft.transaction_type = normalized_transaction_type
            draft.status = normalized_status
            if payload.gr_number is not None:
                draft.gr_number = payload.gr_number
            if payload.material_code is not None:
                draft.material_code = payload.material_code
            if payload.batch_code is not None:
                draft.batch_code = payload.batch_code
            if payload.serial_number is not None:
                draft.serial_number = payload.serial_number
            if payload.quantity is not None:
                draft.quantity = payload.quantity
            if payload.source_bin_code is not None:
                draft.source_bin_code = payload.source_bin_code
            if payload.destination_bin_code is not None:
                draft.destination_bin_code = payload.destination_bin_code
            if payload.source_storage_location_code is not None:
                draft.source_storage_location_code = payload.source_storage_location_code
            if payload.destination_storage_location_code is not None:
                draft.destination_storage_location_code = payload.destination_storage_location_code
            if payload.warehouse_id is not None:
                draft.warehouse_id = payload.warehouse_id
            if payload.current_step is not None:
                draft.current_step = payload.current_step

        self._db.commit()
        self._db.refresh(draft)
        return self._serialize_draft(draft)

    def list_drafts(
        self,
        *,
        actor_user_id: int,
        transaction_type: str | None = None,
        offset: int = 0,
        limit: int = 100,
    ) -> list[WarehouseDraftPublic]:
        stmt = (
            select(WarehouseDraft)
            .where(
                WarehouseDraft.user_id == actor_user_id,
                WarehouseDraft.status != "COMPLETED",
            )
            .order_by(WarehouseDraft.updated_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if transaction_type:
            stmt = stmt.where(WarehouseDraft.transaction_type == transaction_type.strip().upper())
        return [self._serialize_draft(row) for row in self._db.scalars(stmt).all()]

    def delete_draft(self, draft_id: uuid.UUID, *, actor_user_id: int) -> None:
        draft = self._db.scalar(
            select(WarehouseDraft).where(
                WarehouseDraft.id == draft_id,
                WarehouseDraft.user_id == actor_user_id,
            )
        )
        if draft is not None:
            self._db.delete(draft)
            self._db.commit()

    def _serialize_draft(self, draft: WarehouseDraft) -> WarehouseDraftPublic:
        return WarehouseDraftPublic(
            id=draft.id,
            transaction_type=draft.transaction_type,
            status=draft.status,
            gr_number=draft.gr_number,
            material_code=draft.material_code,
            batch_code=draft.batch_code,
            serial_number=draft.serial_number,
            quantity=draft.quantity,
            source_bin_code=draft.source_bin_code,
            destination_bin_code=draft.destination_bin_code,
            source_storage_location_code=draft.source_storage_location_code,
            destination_storage_location_code=draft.destination_storage_location_code,
            user_id=draft.user_id,
            warehouse_id=draft.warehouse_id,
            current_step=draft.current_step,
            created_at=draft.created_at,
            updated_at=draft.updated_at,
        )

    def _goods_receipt_nos_for_serials(
        self,
        serial_numbers: list[str],
        *,
        material_code: str | None = None,
    ) -> dict[str, str]:
        wanted = {str(value).strip().upper() for value in serial_numbers if str(value).strip()}
        if not wanted:
            return {}

        stmt = (
            select(WarehouseLabel)
            .options(joinedload(WarehouseLabel.document), joinedload(WarehouseLabel.material))
            .where(WarehouseLabel.document_id.is_not(None))
            .order_by(WarehouseLabel.created_at.desc())
            .limit(1000)
        )
        if material_code and material_code.strip():
            stmt = stmt.join(WarehouseLabel.material).where(
                Material.material_code == material_code.strip().upper()
            )

        found: dict[str, str] = {}
        for label in self._db.scalars(stmt).unique().all():
            document_no = label.document.document_no if label.document else None
            if not document_no:
                continue
            payload = label.qr_payload if isinstance(label.qr_payload, dict) else {}
            for raw in (payload.get("serial_no"), payload.get("serial_number")):
                serial = str(raw or "").strip().upper()
                if serial in wanted and serial not in found:
                    found[serial] = document_no
            if len(found) == len(wanted):
                break
        return found

    def list_material_serials(
        self,
        *,
        search: str | None = None,
        material_code: str | None = None,
        bin_code: str | None = None,
        offset: int = 0,
        limit: int = 200,
    ) -> list[MaterialSerialPublic]:
        stmt = (
            select(MaterialSerial)
            .options(
                joinedload(MaterialSerial.material),
                joinedload(MaterialSerial.batch),
                joinedload(MaterialSerial.warehouse),
                joinedload(MaterialSerial.storage_location),
                joinedload(MaterialSerial.bin),
            )
            .order_by(MaterialSerial.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(MaterialSerial.serial_number.ilike(term))
        if material_code and material_code.strip():
            stmt = stmt.join(MaterialSerial.material).where(Material.material_code == material_code.strip().upper())
        if bin_code and bin_code.strip():
            stmt = stmt.join(MaterialSerial.bin).where(Bin.bin_code == bin_code.strip().upper())

        rows = self._db.scalars(stmt).unique().all()
        gr_by_serial = self._goods_receipt_nos_for_serials(
            [row.serial_number for row in rows],
            material_code=material_code,
        )
        return [
            self._serialize_material_serial(
                row,
                document_no=gr_by_serial.get(row.serial_number.strip().upper()),
            )
            for row in rows
        ]

    def _serialize_material_serial(
        self,
        row: MaterialSerial,
        document_no: str | None = None,
    ) -> MaterialSerialPublic:
        return MaterialSerialPublic(
            id=row.id,
            material_id=row.material_id,
            material_code=row.material.material_code if row.material else None,
            material_name=row.material.material_name if row.material else None,
            serial_number=row.serial_number,
            batch_id=row.batch_id,
            batch_code=row.batch.batch_code if row.batch else None,
            warehouse_id=row.warehouse_id,
            warehouse_code=row.warehouse.warehouse_code if row.warehouse else None,
            storage_location_id=row.storage_location_id,
            storage_location_code=row.storage_location.storage_location_code if row.storage_location else None,
            bin_id=row.bin_id,
            bin_code=row.bin.bin_code if row.bin else None,
            document_no=document_no,
            status=row.status,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
