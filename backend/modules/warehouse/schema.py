from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


def _ensure_batch_serial_exclusive(model: BaseModel) -> BaseModel:
    """Batch and serial tracking cannot both be enabled; both off is allowed (qty-only)."""
    if getattr(model, "is_batch_managed", False) and getattr(
        model, "is_serial_managed", False
    ):
        raise ValueError(
            "Material cannot be both batch managed and serial managed. "
            "Choose one, or leave both off for quantity-only tracking."
        )
    return model


class MaterialPublic(BaseModel):
    id: uuid.UUID
    material_code: str
    material_name: str
    material_description: str | None = None
    base_uom: str
    material_group: str | None = None
    is_batch_managed: bool
    is_serial_managed: bool
    shelf_life_days: int | None = None
    reorder_level: Decimal | None = None
    image_url: str | None = None
    attachment_url: str | None = None
    attachment_name: str | None = None
    available_qty: Decimal = Decimal("0")
    stock_status: str = "Out of Stock"


class MaterialListItemPublic(BaseModel):
    """Lightweight Material Master list row (no image/attachments/detail fields)."""

    id: uuid.UUID
    material_code: str
    material_name: str
    base_uom: str
    reorder_level: Decimal | None = None
    available_qty: Decimal = Decimal("0")
    stock_status: str = "Out of Stock"


class MaterialStockSummaryPublic(BaseModel):
    all: int
    sufficient: int
    low: int
    out: int


class MaterialGoodsReceiptHistoryPublic(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    document_no: str
    document_status: str
    posting_date: date | None = None
    external_reference_no: str | None = None
    line_no: int
    quantity: Decimal
    open_quantity: Decimal | None = None
    processed_quantity: Decimal | None = None
    uom: str
    status: str
    from_bin_code: str | None = None
    to_bin_code: str | None = None
    batch_code: str | None = None
    manufacturing_date: date | None = None
    movement_code: str | None = None
    item_text: str | None = None


class MaterialMovementLinePublic(BaseModel):
    id: uuid.UUID
    transaction_no: str
    transaction_type: str
    reference_document_type: str | None = None
    reference_document_no: str | None = None
    reference_item_no: str | None = None
    master_type: str | None = None
    master_number: str | None = None
    from_bin_code: str | None = None
    to_bin_code: str | None = None
    from_storage_location_code: str | None = None
    to_storage_location_code: str | None = None
    quantity: Decimal
    uom: str
    batch_code: str | None = None
    su_no: str | None = None
    movement_code: str | None = None
    status: str
    posted_at: datetime
    performed_by_username: str | None = None
    remarks: str | None = None


class BinMovementPublic(BaseModel):
    id: uuid.UUID
    transaction_no: str
    transaction_type: str
    reference_document_type: str | None = None
    reference_document_no: str | None = None
    master_number: str | None = None
    material_code: str | None = None
    material_name: str | None = None
    from_bin_code: str | None = None
    to_bin_code: str | None = None
    quantity: Decimal
    uom: str
    posted_at: datetime
    performed_by_username: str | None = None
    remarks: str | None = None


class MaterialMovementHistoryPublic(BaseModel):
    bin_transfers: list[MaterialMovementLinePublic] = Field(default_factory=list)
    storage_location_transfers: list[MaterialMovementLinePublic] = Field(default_factory=list)
    issue_orders: list[MaterialMovementLinePublic] = Field(default_factory=list)
    issue_reservations: list[MaterialMovementLinePublic] = Field(default_factory=list)
    return_orders: list[MaterialMovementLinePublic] = Field(default_factory=list)
    return_reservations: list[MaterialMovementLinePublic] = Field(default_factory=list)


class MaterialCreateRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    material_name: str = Field(min_length=1, max_length=255)
    material_description: str | None = Field(default=None, max_length=500)
    base_uom: str = Field(min_length=1, max_length=32)
    material_group: str | None = Field(default=None, max_length=64)
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    shelf_life_days: int | None = Field(default=None, ge=0)
    reorder_level: Decimal | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=5_000_000)
    attachment_url: str | None = Field(default=None, max_length=50_000_000)
    attachment_name: str | None = Field(default=None, max_length=255)

    @field_validator("material_code", "base_uom")
    @classmethod
    def normalize_required_code_fields(cls, value: str, info) -> str:
        return _required_text(value, info.field_name).upper()

    @field_validator("material_group")
    @classmethod
    def normalize_optional_material_group(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "material_group").upper()

    @field_validator("material_name")
    @classmethod
    def normalize_required_text_fields(cls, value: str, info) -> str:
        return _required_text(value, info.field_name)

    @field_validator("material_description")
    @classmethod
    def normalize_optional_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None

    @model_validator(mode="after")
    def validate_batch_serial_exclusive(self) -> MaterialCreateRequest:
        return _ensure_batch_serial_exclusive(self)


class MaterialUpdateRequest(BaseModel):
    material_name: str = Field(min_length=1, max_length=255)
    material_description: str | None = Field(default=None, max_length=500)
    base_uom: str = Field(min_length=1, max_length=32)
    material_group: str | None = Field(default=None, max_length=64)
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    shelf_life_days: int | None = Field(default=None, ge=0)
    reorder_level: Decimal | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=5_000_000)
    attachment_url: str | None = Field(default=None, max_length=50_000_000)
    attachment_name: str | None = Field(default=None, max_length=255)

    @field_validator("base_uom")
    @classmethod
    def normalize_required_code_fields(cls, value: str, info) -> str:
        return _required_text(value, info.field_name).upper()

    @field_validator("material_group")
    @classmethod
    def normalize_optional_material_group(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "material_group").upper()

    @field_validator("material_name")
    @classmethod
    def normalize_required_text_fields(cls, value: str, info) -> str:
        return _required_text(value, info.field_name)

    @field_validator("material_description")
    @classmethod
    def normalize_optional_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None

    @model_validator(mode="after")
    def validate_batch_serial_exclusive(self) -> MaterialUpdateRequest:
        return _ensure_batch_serial_exclusive(self)


class InventoryQuantPublic(BaseModel):
    id: uuid.UUID
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    storage_location_id: uuid.UUID
    storage_location_code: str | None = None
    storage_location_name: str | None = None
    bin_id: uuid.UUID | None = None
    bin_code: str | None = None
    rack_id: uuid.UUID | None = None
    rack_code: str | None = None
    rack_name: str | None = None
    material_id: uuid.UUID
    material_code: str
    material_name: str
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    supplier_id: uuid.UUID | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    stock_category: str | None = None
    special_stock_indicator: str | None = None
    available_qty: Decimal
    allocated_qty: Decimal
    blocked_qty: Decimal
    uom: str
    last_inventory_date: date | None = None
    manufacturing_date: date | None = None
    expiry_date: date | None = None
    updated_at: datetime


class EmptyBinPublic(BaseModel):
    bin_id: uuid.UUID
    bin_code: str
    bin_name: str
    rack_id: uuid.UUID | None = None
    rack_code: str | None = None
    rack_name: str | None = None
    storage_location_id: uuid.UUID
    storage_location_code: str
    storage_location_name: str
    warehouse_id: uuid.UUID
    warehouse_code: str
    warehouse_name: str
    plant_id: int
    plant_code: str
    plant_name: str


class WarehouseBinLookupPublic(BaseModel):
    id: uuid.UUID
    bin_code: str
    bin_name: str
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    storage_location_id: uuid.UUID
    storage_location_code: str | None = None
    storage_location_name: str | None = None


class StorageUnitPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    su_no: str
    storage_unit_type: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    current_bin_id: uuid.UUID | None = None
    current_bin_code: str | None = None
    status: str
    is_locked: bool
    last_inventory_date: date | None = None
    created_at: datetime
    updated_at: datetime


class FilterOptionPublic(BaseModel):
    code: str
    name: str


class WarehouseFiltersPublic(BaseModel):
    materials: list[FilterOptionPublic] = Field(default_factory=list)
    suppliers: list[FilterOptionPublic] = Field(default_factory=list)
    racks: list[FilterOptionPublic] = Field(default_factory=list)
    storage_locations: list[FilterOptionPublic] = Field(default_factory=list)


class WarehouseLabelSummaryPublic(BaseModel):
    document_id: uuid.UUID
    document_no: str
    last_printed_at: datetime | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    printed_items: int


class PendingLabelSummaryPublic(BaseModel):
    document_id: uuid.UUID
    document_no: str
    posting_date: date | datetime | None = None
    document_date: date | datetime | None = None
    created_at: datetime | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    pending_items: int
    total_items: int


class PendingLabelItemPublic(BaseModel):
    document_id: uuid.UUID
    document_no: str
    document_type: str
    posting_date: date | datetime | None = None
    document_date: date | datetime | None = None
    created_at: datetime | None = None
    plant_code: str | None = None
    warehouse_code: str | None = None
    item_id: uuid.UUID
    line_no: int
    material_id: uuid.UUID
    material_code: str
    material_name: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    is_serial_managed: bool = False
    serial_number: str | None = None
    quantity: Decimal
    open_quantity: Decimal | None = None
    uom: str
    pack_type: str | None = None
    unit_per_pack: Decimal | None = None
    label_count: int = 1
    supplier_code: str | None = None
    supplier_name: str | None = None
    movement_code: str | None = None
    item_text: str | None = None
    total_items: int | None = None
    printed_labels: int
    status: str


class PendingLabelPreviewPublic(BaseModel):
    """One label that will be produced when the pending item is printed."""

    item_id: uuid.UUID
    line_no: int
    document_no: str
    material_code: str
    material_name: str
    batch_code: str | None = None
    serial_number: str | None = None
    quantity: Decimal
    uom: str
    pack_type: str | None = None
    label_index: int
    label_total: int
    barcode_value: str | None = None
    qrcode_value: str


class WarehouseLabelPublic(BaseModel):
    id: uuid.UUID
    label_no: str
    document_id: uuid.UUID | None = None
    document_no: str | None = None
    document_item_id: uuid.UUID | None = None
    line_no: int | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    material_id: uuid.UUID
    material_code: str
    material_name: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    serial_number: str | None = None
    is_serial_managed: bool = False
    quantity: Decimal
    uom: str
    pack_type: str | None = None
    unit_per_pack: Decimal | None = None
    label_count: int = 1
    print_count: int
    last_printed_at: datetime | None = None
    last_reprint_reason: str | None = None
    label_technology: str | None = None
    print_format: str | None = None
    barcode_value: str | None = None
    qrcode_value: str | None = None
    barcode_image_url: str | None = None
    qrcode_image_url: str | None = None
    warehouse_code: str | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    movement_code: str | None = None
    item_text: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    status: str


class WarehouseDocumentItemPublic(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    document_no: str | None = None
    document_type: str | None = None
    line_no: int
    material_id: uuid.UUID
    material_code: str
    material_name: str
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    from_bin_id: uuid.UUID | None = None
    from_bin_code: str | None = None
    to_bin_id: uuid.UUID | None = None
    to_bin_code: str | None = None
    from_plant_id: int | None = None
    from_plant_code: str | None = None
    from_plant_name: str | None = None
    to_plant_id: int | None = None
    to_plant_code: str | None = None
    to_plant_name: str | None = None
    quantity: Decimal
    open_quantity: Decimal | None = None
    processed_quantity: Decimal
    uom: str
    movement_type_id: uuid.UUID | None = None
    movement_code: str | None = None
    movement_name: str | None = None
    external_item_ref: str | None = None
    item_text: str | None = None
    pack_type: str | None = None
    unit_per_pack: Decimal | None = None
    status: str
    qr_payload: dict | None = None
    created_at: datetime
    updated_at: datetime


class MaterialSerialPublic(BaseModel):
    id: uuid.UUID
    serial_no: str
    material_id: uuid.UUID
    material_code: str
    material_name: str
    current_bin_id: uuid.UUID | None = None
    current_bin_code: str | None = None
    current_bin_name: str | None = None
    document_no: str | None = None
    status: str
    created_at: datetime


class WarehouseDocumentPublic(BaseModel):
    id: uuid.UUID
    document_no: str
    document_type: str
    status: str
    transaction_id: str | None = None
    transaction_code: str | None = None
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    source_system: str
    external_reference_no: str | None = None
    po_no: str | None = None
    reference_no: str | None = None
    po_reference_no: str | None = None
    posting_date: date | None = None
    document_date: date | None = None
    supplier_id: uuid.UUID | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    requested_by_user_id: int | None = None
    approved_by_user_id: int | None = None
    remarks: str | None = None
    meta_json: dict | None = None
    item_count: int
    open_item_count: int
    total_quantity: Decimal
    quantity_uom: str | None = None
    material_codes: list[str]
    movement_codes: list[str]
    created_at: datetime
    updated_at: datetime


class GoodsReceiptItemCreateRequest(BaseModel):
    po_item_id: uuid.UUID | None = None
    material_code: str = Field(min_length=1, max_length=64)
    material_name: str | None = Field(default=None, max_length=255)
    material_description: str | None = Field(default=None, max_length=500)
    base_uom: str | None = Field(default=None, max_length=32)
    material_group: str | None = Field(default=None, max_length=64)
    is_batch_managed: bool | None = None
    is_serial_managed: bool | None = None
    batch_code: str | None = Field(default=None, max_length=64)
    manufacturing_date: date | None = None
    su_no: str | None = Field(default=None, max_length=64)
    from_bin_code: str | None = Field(default=None, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    pack_type: str | None = Field(default=None, max_length=32)
    unit_per_pack: Decimal | None = Field(default=None, gt=0)
    movement_code: str | None = Field(default="WMSD-101", min_length=1, max_length=16)
    item_text: str | None = Field(default=None, max_length=500)

    @field_validator("material_code", "base_uom", "material_group", "batch_code", "su_no", "from_bin_code", "movement_code", "pack_type")
    @classmethod
    def normalize_optional_code_fields(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        normalized = _required_text(value, info.field_name).upper()
        if info.field_name == "batch_code" and len(normalized) <= 4:
            raise ValueError("batch_code must be more than 4 characters")
        return normalized

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("material_name", "material_description", "item_text")
    @classmethod
    def normalize_optional_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class GoodsReceiptCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    posting_date: date
    document_date: date | None = None
    plant_code: str = Field(min_length=1, max_length=64)
    warehouse_code: str = Field(min_length=1, max_length=64)
    supplier_code: str = Field(min_length=1, max_length=64)
    po_no: str | None = Field(default=None, max_length=64)
    reference_no: str | None = Field(default=None, max_length=64)
    po_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None, max_length=500)
    items: list[GoodsReceiptItemCreateRequest] = Field(min_length=1)

    @field_validator("posting_date", "document_date")
    @classmethod
    def validate_goods_receipt_dates(cls, value: date | None, info) -> date | None:
        if value is None:
            return None
        if value > date.today():
            field_name = "Posting date" if info.field_name == "posting_date" else "Document date"
            raise ValueError(f"{field_name} cannot be later than the current date.")
        return value

    @model_validator(mode="after")
    def validate_document_date_order(self) -> GoodsReceiptCreateRequest:
        if self.document_date and self.posting_date and self.document_date > self.posting_date:
            raise ValueError("Document date cannot be later than the posting date.")
        return self

    @field_validator("document_no", "plant_code", "warehouse_code", "supplier_code")
    @classmethod
    def normalize_optional_code_values(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("po_no", "reference_no", "po_reference_no", "remarks")
    @classmethod
    def normalize_optional_text_values(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class GoodsReceiptFormPlantPublic(BaseModel):
    id: int
    code: str
    name: str


class GoodsReceiptFormWarehousePublic(BaseModel):
    id: uuid.UUID
    warehouse_code: str
    warehouse_name: str
    plant_id: int
    plant_code: str | None = None
    is_quality_inspection_enabled: bool = False
    is_rfid_enabled: bool = False
    material_scan_mode: str = "SCANNER_CODE"
    bin_scan_mode: str = "SCANNER_CODE"


class GoodsReceiptFormSupplierPublic(BaseModel):
    id: uuid.UUID
    supplier_code: str
    supplier_name: str


class SupplierPublic(BaseModel):
    id: uuid.UUID
    supplier_code: str
    supplier_name: str
    supplier_display: str | None = None
    is_active: bool = True
    created_at: datetime
    updated_at: datetime


class SupplierCreateRequest(BaseModel):
    supplier_code: str = Field(min_length=1, max_length=64)
    supplier_name: str = Field(min_length=1, max_length=255)
    supplier_display: str | None = Field(default=None, max_length=320)
    is_active: bool = True


class SupplierUpdateRequest(BaseModel):
    supplier_code: str | None = Field(default=None, min_length=1, max_length=64)
    supplier_name: str | None = Field(default=None, min_length=1, max_length=255)
    supplier_display: str | None = Field(default=None, max_length=320)
    is_active: bool | None = None


class GoodsReceiptFormMaterialPublic(MaterialPublic):
    pass


class GoodsReceiptFormBinPublic(BaseModel):
    id: uuid.UUID
    bin_code: str
    bin_name: str
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    plant_id: int | None = None
    plant_code: str | None = None


class GoodsReceiptFormOptionsPublic(BaseModel):
    plants: list[GoodsReceiptFormPlantPublic]
    warehouses: list[GoodsReceiptFormWarehousePublic]
    suppliers: list[GoodsReceiptFormSupplierPublic]
    materials: list[GoodsReceiptFormMaterialPublic]
    bins: list[GoodsReceiptFormBinPublic]


class WarehouseStockCandidatePublic(BaseModel):
    document_item_id: uuid.UUID
    document_line_no: int
    quant_id: uuid.UUID
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    storage_location_id: uuid.UUID
    storage_location_code: str | None = None
    storage_location_name: str | None = None
    bin_id: uuid.UUID | None = None
    bin_code: str | None = None
    material_id: uuid.UUID
    material_code: str
    material_name: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    available_qty: Decimal
    requested_qty: Decimal
    remaining_qty: Decimal
    uom: str
    inventory_date: date | None = None
    stock_received_at: datetime | None = None
    manufacturing_date: date | None = None
    expiry_date: date | None = None
    fifo_rank: int | None = None
    is_fifo_suggested: bool = False


class LabelPrintRequest(BaseModel):
    document_id: uuid.UUID
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    copies: int = Field(default=1, ge=1, le=100)
    printer_name: str | None = Field(default=None, max_length=255)
    label_technology: str | None = Field(default=None, max_length=32)

    @field_validator("printer_name")
    @classmethod
    def normalize_printer_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None

    @field_validator("label_technology")
    @classmethod
    def normalize_label_technology(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = _required_text(value, "label_technology").upper().replace("-", "_").replace(" ", "_")
        if normalized in {"BARCODE", "SCANNER", "SCANNER_CODE", "QR_CODE"}:
            return "SCANNER_CODE"
        if normalized == "RFID":
            return "RFID"
        raise ValueError("label_technology must be SCANNER_CODE or RFID")


class LabelReprintRequest(BaseModel):
    label_no: str = Field(min_length=1, max_length=64)
    reason: str = Field(min_length=1)
    copies: int = Field(default=1, ge=1, le=100)
    reprint_policy: str | None = Field(default=None, max_length=64)

    @field_validator("label_no")
    @classmethod
    def normalize_label_no(cls, value: str) -> str:
        return _required_text(value, "label_no").upper()

    @field_validator("reason")
    @classmethod
    def normalize_reason(cls, value: str) -> str:
        return _required_text(value, "reason")

    @field_validator("reprint_policy")
    @classmethod
    def normalize_reprint_policy(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = _required_text(value, "reprint_policy").upper().replace("-", "_").replace(" ", "_")
        if normalized in {"SAME", "KEEP", "KEEP_SAME_CODE"}:
            return "KEEP_SAME_CODE"
        if normalized in {"NEW", "REPLACE", "REPLACE_WITH_NEW_CODE"}:
            return "REPLACE_WITH_NEW_CODE"
        raise ValueError("reprint_policy must be KEEP_SAME_CODE or REPLACE_WITH_NEW_CODE")


class LabelCancelRequest(BaseModel):
    label_no: str = Field(min_length=1, max_length=64)
    reason: str = Field(min_length=1)

    @field_validator("label_no")
    @classmethod
    def normalize_cancel_label_no(cls, value: str) -> str:
        return _required_text(value, "label_no").upper()

    @field_validator("reason")
    @classmethod
    def normalize_cancel_reason(cls, value: str) -> str:
        return _required_text(value, "reason")


class LabelBatchResponse(BaseModel):
    items: list[WarehouseLabelPublic]
    total_printed: int


class BarcodeGenerateRequest(BaseModel):
    value: str = Field(min_length=1, max_length=512)
    bar_width: float = Field(default=1.2, gt=0, le=10)
    bar_height: float = Field(default=42, gt=0, le=200)
    include_human_readable: bool = True

    @field_validator("value")
    @classmethod
    def normalize_barcode_value(cls, value: str) -> str:
        return _required_text(value, "value")


class QrCodeGenerateRequest(BaseModel):
    value: str = Field(min_length=1, max_length=1024)
    box_size: int = Field(default=8, ge=1, le=30)
    border: int = Field(default=4, ge=0, le=10)
    error_correction: str = Field(default="M", min_length=1, max_length=1)

    @field_validator("value")
    @classmethod
    def normalize_qr_value(cls, value: str) -> str:
        return _required_text(value, "value")

    @field_validator("error_correction")
    @classmethod
    def normalize_error_correction(cls, value: str) -> str:
        normalized = _required_text(value, "error_correction").upper()
        if normalized not in {"L", "M", "Q", "H"}:
            raise ValueError("error_correction must be one of L, M, Q, or H")
        return normalized


class GeneratedCodePublic(BaseModel):
    kind: str
    value: str
    mime_type: str
    svg: str
    data_uri: str
    width: float | None = None
    height: float | None = None


class WarehouseCodeEntityRequest(BaseModel):
    target_type: str = Field(default="RAW", min_length=1, max_length=32)
    value: str | None = Field(default=None, max_length=1_024)
    bin_code: str | None = Field(default=None, max_length=64)
    rack_code: str | None = Field(default=None, max_length=64)
    storage_location_code: str | None = Field(default=None, max_length=64)
    material_code: str | None = Field(default=None, max_length=64)
    document_no: str | None = Field(default=None, max_length=64)
    label_no: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    serial_no: str | None = Field(default=None, max_length=128)

    @field_validator("target_type")
    @classmethod
    def normalize_target_type(cls, value: str) -> str:
        normalized = _required_text(value, "target_type").upper().replace("-", "_").replace(" ", "_")
        aliases = {
            "GR": "GOODS_RECEIPT",
            "GR_DOCUMENT": "GOODS_RECEIPT",
            "GR_LABEL": "LABEL",
            "STORAGE_UNIT": "SU",
            "SERIAL": "SERIAL",
            "RAW": "RAW",
            "BIN": "BIN",
            "STORAGE_LOCATION": "STORAGE_LOCATION",
            "STORAGE_LOC": "STORAGE_LOCATION",
            "SLOC": "STORAGE_LOCATION",
            "MATERIAL": "MATERIAL",
            "GOODS_RECEIPT": "GOODS_RECEIPT",
            "LABEL": "LABEL",
            "SU": "SU",
            "BATCH": "BATCH",
        }
        return aliases.get(normalized, normalized)

    @field_validator(
        "bin_code",
        "storage_location_code",
        "material_code",
        "document_no",
        "label_no",
        "su_no",
        "batch_code",
    )
    @classmethod
    def normalize_optional_code_values(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("value", "serial_no")
    @classmethod
    def normalize_optional_text_values(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class WarehouseCodeScanRequest(BaseModel):
    process_type: str = Field(min_length=1, max_length=32)
    scan_type: str = Field(default="AUTO", min_length=1, max_length=32)
    scan_value: str = Field(min_length=1, max_length=2_000)
    task_id: uuid.UUID | None = None
    document_id: uuid.UUID | None = None
    warehouse_code: str | None = Field(default=None, max_length=64)
    bin_code: str | None = Field(default=None, max_length=64)
    material_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)

    @field_validator("process_type", "scan_type")
    @classmethod
    def normalize_scan_enum(cls, value: str, info) -> str:
        return _required_text(value, info.field_name).upper().replace("-", "_").replace(" ", "_")

    @field_validator("scan_value")
    @classmethod
    def normalize_scan_value(cls, value: str) -> str:
        return _required_text(value, "scan_value")

    @field_validator("warehouse_code", "bin_code", "material_code", "su_no", "batch_code")
    @classmethod
    def normalize_optional_scan_codes(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()


class WarehouseCodeScanResponse(BaseModel):
    valid: bool
    process_type: str
    scan_type: str
    parsed_type: str | None = None
    parsed_code: str | None = None
    matched_entity: MatchedEntityPublic | None = None
    message: str
    task: WarehouseTaskPublic | None = None


class WarehouseLabelEventPublic(BaseModel):
    id: uuid.UUID
    label_id: uuid.UUID | None = None
    label_no: str | None = None
    event_type: str
    label_technology: str | None = None
    print_format: str | None = None
    printer_name: str | None = None
    reprint_policy: str | None = None
    reason: str | None = None
    barcode_value: str | None = None
    qr_value: str | None = None
    details_json: dict | None = None
    created_at: datetime
    created_by_user_id: int | None = None


class WarehouseCodeScanHistoryPublic(BaseModel):
    id: uuid.UUID
    process_type: str
    scan_type: str
    scan_value: str
    parsed_type: str | None = None
    parsed_code: str | None = None
    matched_entity_type: str | None = None
    matched_entity_id: str | None = None
    matched_entity_code: str | None = None
    is_valid: bool
    message: str | None = None
    task_id: uuid.UUID | None = None
    document_id: uuid.UUID | None = None
    context_json: dict | None = None
    scanned_at: datetime
    scanned_by_user_id: int | None = None


class BinTransferItemCreateRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    from_bin_code: str = Field(min_length=1, max_length=64)
    to_bin_code: str = Field(min_length=1, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    quant_id: uuid.UUID | None = Field(default=None)
    item_text: str | None = Field(default=None)

    @field_validator("material_code", "from_bin_code", "to_bin_code", "batch_code", "su_no")
    @classmethod
    def normalize_code_value(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("item_text")
    @classmethod
    def normalize_item_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class BinTransferCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    posting_date: date | None = None
    document_date: date | None = None
    movement_code: str | None = Field(default="WMSD-311", min_length=1, max_length=16)
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)
    items: list[BinTransferItemCreateRequest] = Field(min_length=1)

    @field_validator("document_no", "warehouse_code", "movement_code")
    @classmethod
    def normalize_optional_code(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("external_reference_no", "remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class BinTransferConfirmRequest(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class BinTransferExecuteRequest(BaseModel):
    from_bin_code: str = Field(min_length=1, max_length=64)
    to_bin_code: str = Field(min_length=1, max_length=64)
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str | None = Field(default=None, min_length=1, max_length=32)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    quant_id: uuid.UUID | None = Field(default=None)
    serial_number: str | None = Field(default=None, max_length=128)
    serial_numbers: list[str] | None = Field(default=None)
    movement_code: str | None = Field(default="WMSD-311", min_length=1, max_length=16)
    remarks: str | None = Field(default=None)

    @field_validator("from_bin_code", "to_bin_code", "material_code", "batch_code", "su_no", "movement_code")
    @classmethod
    def normalize_code_value(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "uom").upper()

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class BinTransferExecuteResult(BaseModel):
    transaction_no: str
    from_bin_code: str
    to_bin_code: str
    material_code: str
    material_name: str
    quantity: Decimal
    uom: str
    batch_code: str | None = None
    su_no: str | None = None
    warehouse_code: str | None = None
    plant_code: str | None = None
    posted_at: datetime


class BinTransferBatchItemRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str | None = Field(default=None, min_length=1, max_length=32)
    from_bin_code: str | None = Field(default=None, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    quant_id: uuid.UUID | None = Field(default=None)
    serial_number: str | None = Field(default=None, max_length=128)
    serial_numbers: list[str] | None = Field(default=None)
    item_text: str | None = Field(default=None)


class BinTransferBatchExecuteRequest(BaseModel):
    from_bin_code: str = Field(min_length=1, max_length=64)
    to_bin_code: str = Field(min_length=1, max_length=64)
    movement_code: str | None = Field(default="WMSD-311", min_length=1, max_length=16)
    remarks: str | None = Field(default=None)
    items: list[BinTransferBatchItemRequest] = Field(min_length=1)


class BinTransferBatchExecuteResult(BaseModel):
    total_transferred_items: int
    from_bin_code: str
    to_bin_code: str
    document_no: str | None = None
    document_id: uuid.UUID | None = None
    transactions: list[BinTransferExecuteResult]


class PlantTransferItemCreateRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    from_bin_code: str = Field(min_length=1, max_length=64)
    to_bin_code: str | None = Field(default=None, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    quant_id: uuid.UUID | None = Field(default=None)
    item_text: str | None = Field(default=None)
    serial_number: str | None = Field(default=None, max_length=128)
    serial_numbers: list[str] | None = Field(default=None)

    @field_validator("material_code", "from_bin_code", "to_bin_code", "batch_code", "su_no")
    @classmethod
    def normalize_code_value(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("serial_number")
    @classmethod
    def normalize_serial_number(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        return normalized or None

    @field_validator("serial_numbers")
    @classmethod
    def normalize_serial_numbers(cls, value: list[str] | None) -> list[str] | None:
        if not value:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in value:
            sn = str(raw or "").strip().upper()
            if not sn or sn in seen:
                continue
            seen.add(sn)
            cleaned.append(sn)
        return cleaned or None

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("item_text")
    @classmethod
    def normalize_item_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PlantTransferCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    source_warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_plant_code: str | None = Field(default=None, min_length=1, max_length=64)
    posting_date: date | None = None
    document_date: date | None = None
    movement_code: str | None = Field(default="WMSD-351", min_length=1, max_length=16)
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)
    # Mobile / WH UI send scanned SNs at document level
    serial_numbers: list[str] | None = Field(default=None)
    items: list[PlantTransferItemCreateRequest] = Field(min_length=1)

    @field_validator("document_no", "source_warehouse_code", "destination_warehouse_code", "destination_plant_code", "movement_code")
    @classmethod
    def normalize_optional_code(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("serial_numbers")
    @classmethod
    def normalize_serial_numbers(cls, value: list[str] | None) -> list[str] | None:
        if not value:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in value:
            sn = str(raw or "").strip().upper()
            if not sn or sn in seen:
                continue
            seen.add(sn)
            cleaned.append(sn)
        return cleaned or None

    @field_validator("external_reference_no", "remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PlantTransferConfirmRequest(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    to_bin_code: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)

    @field_validator("to_bin_code")
    @classmethod
    def normalize_to_bin_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        return normalized or None

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StorageLocationTransferItemCreateRequest(BinTransferItemCreateRequest):
    serial_number: str | None = Field(default=None, max_length=128)
    serial_numbers: list[str] | None = Field(default=None)

    @field_validator("serial_number")
    @classmethod
    def normalize_serial_number(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        return normalized or None

    @field_validator("serial_numbers")
    @classmethod
    def normalize_serial_numbers(cls, value: list[str] | None) -> list[str] | None:
        if not value:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in value:
            sn = str(raw or "").strip().upper()
            if not sn or sn in seen:
                continue
            seen.add(sn)
            cleaned.append(sn)
        return cleaned or None


class StorageLocationTransferCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    source_warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    source_storage_location_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    destination_storage_location_code: str | None = Field(default=None, min_length=1, max_length=64)
    posting_date: date | None = None
    document_date: date | None = None
    movement_code: str | None = Field(default="WMSD-311", min_length=1, max_length=16)
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)
    serial_numbers: list[str] | None = Field(default=None)
    items: list[StorageLocationTransferItemCreateRequest] = Field(min_length=1)

    @field_validator(
        "document_no",
        "source_warehouse_code",
        "source_storage_location_code",
        "destination_warehouse_code",
        "destination_storage_location_code",
        "movement_code",
    )
    @classmethod
    def normalize_optional_code(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("external_reference_no", "remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None

    @field_validator("serial_numbers")
    @classmethod
    def normalize_serial_numbers(cls, value: list[str] | None) -> list[str] | None:
        if not value:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in value:
            sn = str(raw or "").strip().upper()
            if not sn or sn in seen:
                continue
            seen.add(sn)
            cleaned.append(sn)
        return cleaned or None


class StorageLocationTransferConfirmRequest(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class ReturnItemCreateRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    to_bin_code: str = Field(min_length=1, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    item_text: str | None = Field(default=None)

    @field_validator("material_code", "to_bin_code", "batch_code", "su_no")
    @classmethod
    def normalize_code_value(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("item_text")
    @classmethod
    def normalize_item_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class ReturnDocumentCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    plant_code: str = Field(min_length=1, max_length=64)
    warehouse_code: str = Field(min_length=1, max_length=64)
    posting_date: date | None = None
    document_date: date | None = None
    movement_code: str | None = Field(default="WMSD-122", min_length=1, max_length=16)
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)
    items: list[ReturnItemCreateRequest] = Field(min_length=1)

    @field_validator("document_no", "plant_code", "warehouse_code", "movement_code")
    @classmethod
    def normalize_optional_code(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("external_reference_no", "remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class ReturnConfirmRequest(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class SupplierReturnItemCreateRequest(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    from_bin_code: str = Field(min_length=1, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    su_no: str | None = Field(default=None, max_length=64)
    item_text: str | None = Field(default=None)

    @field_validator("material_code", "from_bin_code", "batch_code", "su_no")
    @classmethod
    def normalize_code_value(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("item_text")
    @classmethod
    def normalize_item_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class SupplierReturnCreateRequest(BaseModel):
    document_no: str | None = Field(default=None, min_length=1, max_length=64)
    plant_code: str = Field(min_length=1, max_length=64)
    warehouse_code: str = Field(min_length=1, max_length=64)
    supplier_code: str = Field(min_length=1, max_length=64)
    posting_date: date | None = None
    document_date: date | None = None
    movement_code: str | None = Field(default="WMSD-122", min_length=1, max_length=16)
    external_reference_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)
    items: list[SupplierReturnItemCreateRequest] = Field(min_length=1)

    @field_validator("document_no", "plant_code", "warehouse_code", "supplier_code", "movement_code")
    @classmethod
    def normalize_optional_code(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("external_reference_no", "remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class SupplierReturnDispatchRequest(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class WarehouseTaskCreateRequest(BaseModel):
    assigned_to_user_id: int | None = Field(default=None, ge=1)
    priority: str = Field(default="MEDIUM", min_length=1, max_length=16)
    due_at: datetime | None = None

    @field_validator("priority")
    @classmethod
    def normalize_priority(cls, value: str) -> str:
        return _required_text(value, "priority").upper()


class PutawayDocumentSummaryPublic(BaseModel):
    document_id: uuid.UUID
    document_no: str
    status: str
    supplier_code: str | None = None
    supplier_name: str | None = None
    line_count: int
    created_at: datetime | None = None


class WarehouseTaskPublic(BaseModel):
    id: uuid.UUID
    task_no: str
    task_type: str
    status: str
    document_id: uuid.UUID | None = None
    document_no: str | None = None
    document_item_id: uuid.UUID | None = None
    line_no: int | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    total_items: int | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    from_bin_id: uuid.UUID | None = None
    from_bin_code: str | None = None
    to_bin_id: uuid.UUID | None = None
    to_bin_code: str | None = None
    material_id: uuid.UUID | None = None
    material_code: str | None = None
    material_name: str | None = None
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    manufacturing_date: date | None = None
    expiry_date: date | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    material_qr_payload: str | None = None
    required_scan_count: int | None = None
    valid_material_scan_count: int = 0
    valid_serial_scan_count: int = 0
    scanned_serials: list[str] = Field(default_factory=list)
    valid_bin_scan_count: int = 0
    last_valid_bin_code: str | None = None
    planned_qty: Decimal
    confirmed_qty: Decimal
    uom: str
    assigned_to_user_id: int | None = None
    priority: str
    due_at: datetime | None = None
    confirmed_at: datetime | None = None
    confirmed_by_user_id: int | None = None
    exception_code: str | None = None
    exception_note: str | None = None
    created_at: datetime
    updated_at: datetime


class WarehouseTaskScanRequest(BaseModel):
    scan_type: str = Field(min_length=1, max_length=32)
    scan_value: str = Field(min_length=1, max_length=255)

    @field_validator("scan_type")
    @classmethod
    def normalize_scan_type(cls, value: str) -> str:
        return _required_text(value, "scan_type").upper()

    @field_validator("scan_value")
    @classmethod
    def normalize_scan_value(cls, value: str) -> str:
        return _required_text(value, "scan_value")


class MatchedEntityPublic(BaseModel):
    type: str
    id: str
    code: str | None = None
    description: str | None = None


class WarehouseTaskScanResponse(BaseModel):
    valid: bool
    matched_entity: MatchedEntityPublic | None = None
    message: str
    task: WarehouseTaskPublic


class PutawayTaskConfirmRequest(BaseModel):
    destination_bin_id: uuid.UUID
    storage_unit_id: uuid.UUID | None = None
    confirmed_qty: Decimal = Field(gt=0)


class PickTaskConfirmRequest(BaseModel):
    source_bin_id: uuid.UUID
    storage_unit_id: uuid.UUID | None = None
    confirmed_qty: Decimal = Field(gt=0)
    serial_numbers: list[str] | None = None


class PhysicalInventoryDocumentPublic(BaseModel):
    id: uuid.UUID
    pi_no: str
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    status: str
    freeze_book_qty: bool
    count_due_date: date | None = None
    created_by_user_id: int | None = None
    created_by_name: str | None = None
    verified_by_user_id: int | None = None
    verified_by_name: str | None = None
    approved_by_user_id: int | None = None
    approved_by_name: str | None = None
    approved_at: datetime | None = None
    rejected_by_user_id: int | None = None
    rejected_by_name: str | None = None
    rejected_at: datetime | None = None
    rejection_reason: str | None = None
    posted_by_user_id: int | None = None
    posted_by_name: str | None = None
    posted_at: datetime | None = None
    remarks: str | None = None
    item_count: int = 0
    counted_item_count: int = 0
    verified_item_count: int = 0
    difference_item_count: int = 0
    recount_required_item_count: int = 0
    recounted_item_count: int = 0
    created_at: datetime
    updated_at: datetime


class PhysicalInventoryItemPublic(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    pi_no: str
    bin_id: uuid.UUID
    bin_code: str
    material_id: uuid.UUID
    material_code: str
    material_name: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    book_qty: Decimal
    system_quantity: Decimal
    first_physical_quantity: Decimal | None = None
    recount_quantity: Decimal | None = None
    final_physical_quantity: Decimal | None = None
    difference: Decimal | None = None
    counted_qty: Decimal | None = None
    variance_qty: Decimal | None = None
    uom: str
    barcode: str | None = None
    recount_required: bool = False
    recount_status: str = "NONE"
    is_discrepancy: bool = False
    is_serial_managed: bool = False
    is_batch_managed: bool = False
    system_serials: list[str] = []
    counted_serials: list[str] = []
    missing_serials: list[str] = []
    count_status: str = "OPEN"
    count_history: list[dict] = []
    counted_by_user_id: int | None = None
    counted_by_name: str | None = None
    counted_at: datetime | None = None
    recounted_by_user_id: int | None = None
    recounted_by_name: str | None = None
    recounted_at: datetime | None = None
    verified_by_user_id: int | None = None
    verified_by_name: str | None = None
    verified_at: datetime | None = None
    remarks: str | None = None


class PhysicalInventoryDocumentCreateRequest(BaseModel):
    pi_no: str | None = Field(default=None, min_length=1, max_length=64)
    plant_id: int = Field(ge=1)
    warehouse_id: uuid.UUID
    bin_ids: list[uuid.UUID] | None = None
    storage_location_id: uuid.UUID | None = None
    freeze_book_qty: bool = True
    count_due_date: date | None = None
    remarks: str | None = Field(default=None)

    @field_validator("pi_no", "remarks")
    @classmethod
    def normalize_optional_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PhysicalInventoryCountRequest(BaseModel):
    counted_qty: Decimal = Field(ge=0)
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_remarks(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PhysicalInventoryItemCountEntry(BaseModel):
    item_id: uuid.UUID
    first_physical_quantity: Decimal = Field(ge=0)
    counted_serials: list[str] | None = None
    remarks: str | None = Field(default=None)


class PhysicalInventorySaveCountsRequest(BaseModel):
    items: list[PhysicalInventoryItemCountEntry] = Field(min_length=1)


class PhysicalInventoryRecountScanBinRequest(BaseModel):
    bin_code: str = Field(min_length=1, max_length=64)


class PhysicalInventoryRecountScanBinResponse(BaseModel):
    bin_id: uuid.UUID
    bin_code: str
    total_recount_items: int
    completed_recount_items: int
    materials: list[PhysicalInventoryItemPublic]


class PhysicalInventoryRecountScanMaterialRequest(BaseModel):
    bin_id: uuid.UUID
    material_code_or_barcode: str = Field(min_length=1, max_length=128)


class PhysicalInventoryRecountSaveRequest(BaseModel):
    item_id: uuid.UUID
    recount_quantity: Decimal = Field(ge=0)
    counted_serials: list[str] | None = None
    remarks: str | None = Field(default=None)


class PhysicalInventoryRecountCompleteBinRequest(BaseModel):
    bin_id: uuid.UUID


class PhysicalInventoryDiscrepancyRequest(BaseModel):
    bin_id: uuid.UUID
    material_code: str = Field(min_length=1, max_length=64)
    physical_quantity: Decimal = Field(gt=0)
    batch_code: str | None = Field(default=None, max_length=64)
    remarks: str | None = Field(default=None)


class PhysicalInventoryApproveRequest(BaseModel):
    remarks: str | None = Field(default=None)


class PhysicalInventoryRejectRequest(BaseModel):
    rejection_reason: str = Field(min_length=2)


class PhysicalInventoryCancelRequest(BaseModel):
    reason: str | None = Field(default=None)


class PhysicalInventoryVerifyRequest(BaseModel):
    remarks: str | None = Field(default=None)

    @field_validator("remarks")
    @classmethod
    def normalize_remarks(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class WarehouseDraftCreateRequest(BaseModel):
    id: uuid.UUID | None = None
    transaction_type: str = Field(min_length=1, max_length=32)
    status: str = Field(default="DRAFT", max_length=32)
    gr_number: str | None = Field(default=None, max_length=64)
    material_code: str | None = Field(default=None, max_length=64)
    batch_code: str | None = Field(default=None, max_length=64)
    serial_number: str | None = Field(default=None, max_length=255)
    quantity: Decimal | None = None
    source_bin_code: str | None = Field(default=None, max_length=64)
    destination_bin_code: str | None = Field(default=None, max_length=64)
    source_storage_location_code: str | None = Field(default=None, max_length=64)
    destination_storage_location_code: str | None = Field(default=None, max_length=64)
    warehouse_id: uuid.UUID | None = None
    current_step: str | None = Field(default=None, max_length=64)


class WarehouseDraftPublic(BaseModel):
    id: uuid.UUID
    transaction_type: str
    status: str
    gr_number: str | None = None
    material_code: str | None = None
    batch_code: str | None = None
    serial_number: str | None = None
    quantity: Decimal | None = None
    source_bin_code: str | None = None
    destination_bin_code: str | None = None
    source_storage_location_code: str | None = None
    destination_storage_location_code: str | None = None
    user_id: int
    warehouse_id: uuid.UUID | None = None
    current_step: str | None = None
    created_at: datetime
    updated_at: datetime


class MaterialSerialPublic(BaseModel):
    id: uuid.UUID
    material_id: uuid.UUID
    material_code: str | None = None
    material_name: str | None = None
    serial_number: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    storage_location_id: uuid.UUID | None = None
    storage_location_code: str | None = None
    bin_id: uuid.UUID | None = None
    bin_code: str | None = None
    document_no: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class QualityInspectionSubmitRequest(BaseModel):
    accepted_qty: Decimal = Field(ge=0)
    rejected_qty: Decimal = Field(ge=0)
    rejection_reason: str | None = Field(default=None, max_length=255)
    rejection_bin_code: str | None = Field(default=None, max_length=64)
    auto_create_supplier_return: bool = True
    remarks: str | None = Field(default=None)
    checklist: list[dict] | None = None
    certificate_of_analysis: bool = False


class QualityInspectionBatchItemRequest(BaseModel):
    inspection_id: uuid.UUID
    accepted_qty: Decimal = Field(ge=0)
    rejected_qty: Decimal = Field(ge=0)
    rejection_reason: str | None = Field(default=None, max_length=255)
    rejection_bin_code: str | None = Field(default=None, max_length=64)


class QualityInspectionBatchSubmitRequest(BaseModel):
    items: list[QualityInspectionBatchItemRequest] = Field(min_length=1)
    auto_create_supplier_return: bool = True
    remarks: str | None = Field(default=None)
    checklist: list[dict] | None = None
    certificate_of_analysis: bool = False


class QualityInspectionRecordPublic(BaseModel):
    id: uuid.UUID
    inspection_no: str
    document_id: uuid.UUID
    document_no: str
    document_item_id: uuid.UUID
    line_no: int
    plant_id: int
    plant_code: str | None = None
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    supplier_id: uuid.UUID | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    po_no: str | None = None
    reference_no: str | None = None
    material_id: uuid.UUID
    material_code: str
    material_name: str
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    received_qty: Decimal
    accepted_qty: Decimal
    rejected_qty: Decimal
    uom: str
    status: str
    rejection_reason: str | None = None
    rejection_bin_id: uuid.UUID | None = None
    rejection_bin_code: str | None = None
    supplier_return_document_id: uuid.UUID | None = None
    supplier_return_document_no: str | None = None
    inspected_by_user_id: int | None = None
    inspected_by_name: str | None = None
    inspected_at: datetime | None = None
    remarks: str | None = None
    meta_json: dict | None = None
    created_at: datetime
    updated_at: datetime


class QualityInspectionListItemPublic(BaseModel):
    """Lightweight QI list/detail-line row (no checklist meta / inspector graph)."""

    id: uuid.UUID
    inspection_no: str
    document_id: uuid.UUID
    document_no: str
    document_item_id: uuid.UUID
    line_no: int
    warehouse_id: uuid.UUID
    warehouse_code: str | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    po_no: str | None = None
    reference_no: str | None = None
    material_code: str
    material_name: str
    received_qty: Decimal
    accepted_qty: Decimal
    rejected_qty: Decimal
    uom: str
    status: str
    supplier_return_document_no: str | None = None
    inspected_by_name: str | None = None
    inspected_at: datetime | None = None
    remarks: str | None = None
    created_at: datetime


class PhysicalScanLinePublic(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    bin_code: str
    material_code: str
    material_name: str | None = None
    uom: str
    quantity: Decimal
    serial_number: str | None = None
    scanned_at: datetime
    scanned_by_user_id: int | None = None


class PhysicalScanSessionPublic(BaseModel):
    id: uuid.UUID
    session_no: str
    warehouse_code: str
    plant_code: str | None = None
    storage_location_code: str | None = None
    assigned_bins: list[str] = Field(default_factory=list)
    status: str
    remarks: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
    created_by_user_id: int | None = None
    line_count: int = 0
    lines: list[PhysicalScanLinePublic] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class PhysicalScanSessionCreateRequest(BaseModel):
    warehouse_code: str = Field(min_length=1, max_length=64)
    plant_code: str | None = Field(default=None, max_length=64)
    storage_location_code: str | None = Field(default=None, max_length=64)
    bin_codes: list[str] | None = None
    remarks: str | None = Field(default=None)

    @field_validator("warehouse_code", "plant_code", "storage_location_code")
    @classmethod
    def normalize_codes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        return normalized or None

    @field_validator("remarks")
    @classmethod
    def normalize_remarks(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PhysicalScanLineCreateRequest(BaseModel):
    bin_code: str = Field(min_length=1, max_length=64)
    material_code: str = Field(min_length=1, max_length=64)
    material_name: str | None = Field(default=None, max_length=255)
    uom: str = Field(default="EA", min_length=1, max_length=32)
    quantity: Decimal = Field(default=Decimal("1"), gt=0)
    serial_number: str | None = Field(default=None, max_length=255)

    @field_validator("bin_code", "material_code", "uom", "serial_number")
    @classmethod
    def normalize_upper(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        return normalized or None


class PhysicalScanLineUpdateRequest(BaseModel):
    """Set absolute counted qty on an existing batch line (replace, not add)."""

    quantity: Decimal = Field(gt=0)


class PhysicalScanCompareRow(BaseModel):
    key: str
    bin_code: str
    material_code: str
    serial_number: str | None = None
    left_qty: Decimal | None = None
    right_qty: Decimal | None = None
    qty_delta: Decimal | None = None
    side: str  # BOTH | LEFT_ONLY | RIGHT_ONLY


class PhysicalScanComparePublic(BaseModel):
    left_session: PhysicalScanSessionPublic
    right_session: PhysicalScanSessionPublic
    rows: list[PhysicalScanCompareRow]


class PhysicalScanDateSessionPublic(BaseModel):
    id: uuid.UUID
    session_no: str
    warehouse_code: str
    started_at: datetime
    completed_at: datetime | None = None
    line_count: int = 0


class PhysicalScanDateCompareRow(BaseModel):
    key: str
    bin_code: str
    material_code: str
    serial_number: str | None = None
    quantities: list[Decimal | None] = Field(default_factory=list)


class PhysicalScanDateComparePublic(BaseModel):
    date_from: date
    date_to: date
    warehouse_code: str | None = None
    sessions: list[PhysicalScanDateSessionPublic] = Field(default_factory=list)
    rows: list[PhysicalScanDateCompareRow] = Field(default_factory=list)


class GoodsReceiptReportRowPublic(BaseModel):
    po_no: str | None = None
    po_date: date | None = None
    gr_no: str
    gr_date: date | None = None
    line_no: int
    material_code: str
    material_name: str | None = None
    material_description: str
    batch_no: str | None = None
    quantity: Decimal
    uom: str
    manufacturing_date: date | None = None
    shelf_life_days: int | None = None
    supplier_code: str | None = None
    supplier_name: str | None = None
    reference_no: str | None = None
    plant: str | None = None
    warehouse: str | None = None
    storage_location: str | None = None
    bin_code: str | None = None
    status: str | None = None
    created_by: str | None = None
    remarks: str | None = None


class IssuedReservationReportRowPublic(BaseModel):
    reservation_no: str
    reservation_date: date | None = None
    issue_no: str | None = None
    issue_date: date | None = None
    movement_code: str | None = None
    line_no: int
    material_code: str
    material_name: str | None = None
    material_description: str
    batch_no: str | None = None
    issued_qty: Decimal
    remaining: Decimal
    uom: str
    issued_by: str | None = None
    department: str | None = None
    cost_center: str | None = None
    recipient: str | None = None
    plant: str | None = None
    warehouse: str | None = None
    from_bin: str | None = None
    to_bin: str | None = None
    status: str | None = None
    remarks: str | None = None


class PhysicalInventoryReportRowPublic(BaseModel):
    pi_no: str
    count_date: date | None = None
    document_date: date | None = None
    line_no: int = 1
    material_code: str
    material_name: str | None = None
    batch_no: str | None = None
    book_qty: Decimal
    counted_qty: Decimal | None = None
    difference_qty: Decimal | None = None
    uom: str
    bin_code: str | None = None
    storage_location: str | None = None
    plant: str | None = None
    warehouse: str | None = None
    status: str | None = None
    counted_by: str | None = None
    verified_by: str | None = None
    remarks: str | None = None



