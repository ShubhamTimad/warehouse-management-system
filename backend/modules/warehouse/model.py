from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class Material(Base):
    __tablename__ = "materials"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    material_name: Mapped[str] = mapped_column(String(255), nullable=False)
    material_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    base_uom: Mapped[str] = mapped_column(String(32), nullable=False)
    material_group: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_batch_managed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    is_serial_managed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    shelf_life_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reorder_level: Mapped[Decimal | None] = mapped_column(Numeric(14, 3), nullable=True)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    attachment_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    attachment_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    batches = relationship("MaterialBatch", back_populates="material")


class MaterialBatch(Base):
    __tablename__ = "material_batches"
    __table_args__ = (UniqueConstraint("material_id", "batch_code", name="uq_material_batches_material_batch"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    batch_code: Mapped[str] = mapped_column(String(64), nullable=False)
    vendor_batch_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    manufacturing_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    material = relationship("Material", back_populates="batches")


class Supplier(Base):
    __tablename__ = "suppliers"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    supplier_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    supplier_name: Mapped[str] = mapped_column(String(255), nullable=False)
    supplier_display: Mapped[str | None] = mapped_column(String(320), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


class StorageUnit(Base):
    __tablename__ = "storage_units"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    su_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    storage_unit_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    current_bin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("bins.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="CREATED")
    is_locked: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    last_inventory_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    warehouse = relationship("Warehouse")
    current_bin = relationship("Bin")


class MovementType(Base):
    __tablename__ = "movement_types"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    movement_code: Mapped[str] = mapped_column(String(16), nullable=False, unique=True, index=True)
    movement_name: Mapped[str] = mapped_column(String(255), nullable=False)
    direction: Mapped[str] = mapped_column(String(16), nullable=False)
    reference_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


class InventoryQuant(Base):
    __tablename__ = "inventory_quants"
    __table_args__ = (
        UniqueConstraint(
            "bin_id",
            "material_id",
            "batch_id",
            "storage_unit_id",
            "stock_category",
            "special_stock_indicator",
            name="uq_inventory_quants_grain",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    storage_location_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("storage_locations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    bin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("bins.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("suppliers.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    stock_category: Mapped[str | None] = mapped_column(String(32), nullable=True)
    special_stock_indicator: Mapped[str | None] = mapped_column(String(16), nullable=True)
    available_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    allocated_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    blocked_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    last_inventory_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    storage_location = relationship("StorageLocation")
    bin = relationship("Bin")
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    storage_unit = relationship("StorageUnit")
    supplier = relationship("Supplier")


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    movement_type_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("movement_types.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    transaction_type: Mapped[str] = mapped_column(String(32), nullable=False)
    reference_document_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reference_document_no: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reference_item_no: Mapped[str | None] = mapped_column(String(32), nullable=True)
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    from_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    to_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    from_storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
    )
    to_storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
    )
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    posting_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    performed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="POSTED")
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    movement_type = relationship("MovementType")
    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    from_bin = relationship("Bin", foreign_keys=[from_bin_id])
    to_bin = relationship("Bin", foreign_keys=[to_bin_id])
    from_storage_unit = relationship("StorageUnit", foreign_keys=[from_storage_unit_id])
    to_storage_unit = relationship("StorageUnit", foreign_keys=[to_storage_unit_id])
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    performer = relationship("User")


class WarehouseDocument(Base):
    __tablename__ = "warehouse_documents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    document_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="OPEN", index=True)
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    source_system: Mapped[str] = mapped_column(String(32), nullable=False, server_default="INTERNAL")
    external_reference_no: Mapped[str | None] = mapped_column(String(64), nullable=True)
    posting_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    document_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("suppliers.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    requested_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    approved_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    meta_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    supplier = relationship("Supplier")
    requested_by = relationship("User", foreign_keys=[requested_by_user_id])
    approved_by = relationship("User", foreign_keys=[approved_by_user_id])
    items = relationship("WarehouseDocumentItem", back_populates="document", cascade="all, delete-orphan")


class WarehouseDocumentItem(Base):
    __tablename__ = "warehouse_document_items"
    __table_args__ = (UniqueConstraint("document_id", "line_no", name="uq_warehouse_document_items_document_line"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    line_no: Mapped[int] = mapped_column(nullable=False)
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    from_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    to_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    from_plant_id: Mapped[int | None] = mapped_column(ForeignKey("org_units.id", ondelete="SET NULL"), nullable=True)
    to_plant_id: Mapped[int | None] = mapped_column(ForeignKey("org_units.id", ondelete="SET NULL"), nullable=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    open_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    processed_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    movement_type_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("movement_types.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    external_item_ref: Mapped[str | None] = mapped_column(String(64), nullable=True)
    item_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="OPEN", index=True)
    meta_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    document = relationship("WarehouseDocument", back_populates="items")
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    storage_unit = relationship("StorageUnit")
    from_bin = relationship("Bin", foreign_keys=[from_bin_id])
    to_bin = relationship("Bin", foreign_keys=[to_bin_id])
    from_plant = relationship("OrgUnit", foreign_keys=[from_plant_id])
    to_plant = relationship("OrgUnit", foreign_keys=[to_plant_id])
    movement_type = relationship("MovementType")


class WarehouseTask(Base):
    __tablename__ = "warehouse_tasks"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    task_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="OPEN", index=True)
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    document_item_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_document_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    from_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    to_bin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bins.id", ondelete="SET NULL"), nullable=True)
    material_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("materials.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    planned_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    confirmed_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    assigned_to_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    priority: Mapped[str] = mapped_column(String(16), nullable=False, server_default="MEDIUM")
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    exception_code: Mapped[str | None] = mapped_column(String(32), nullable=True)
    exception_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    document = relationship("WarehouseDocument")
    document_item = relationship("WarehouseDocumentItem")
    warehouse = relationship("Warehouse")
    from_bin = relationship("Bin", foreign_keys=[from_bin_id])
    to_bin = relationship("Bin", foreign_keys=[to_bin_id])
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    storage_unit = relationship("StorageUnit")
    assigned_to = relationship("User", foreign_keys=[assigned_to_user_id])
    confirmed_by = relationship("User", foreign_keys=[confirmed_by_user_id])
    scans = relationship("WarehouseTaskScan", back_populates="task", cascade="all, delete-orphan")


class WarehouseTaskScan(Base):
    __tablename__ = "warehouse_task_scans"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scan_type: Mapped[str] = mapped_column(String(32), nullable=False)
    scan_value: Mapped[str] = mapped_column(String(255), nullable=False)
    is_valid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    scanned_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    task = relationship("WarehouseTask", back_populates="scans")
    scanned_by = relationship("User")


class WarehouseLabel(Base):
    __tablename__ = "warehouse_labels"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    label_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    document_item_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_document_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    current_bin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("bins.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    print_count: Mapped[int] = mapped_column(nullable=False, server_default="0")
    last_printed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_printed_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    last_reprint_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="ACTIVE")
    qr_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    document = relationship("WarehouseDocument")
    document_item = relationship("WarehouseDocumentItem")
    storage_unit = relationship("StorageUnit")
    current_bin = relationship("Bin", foreign_keys=[current_bin_id])
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    last_printed_by = relationship("User")
    events = relationship("WarehouseLabelEvent", back_populates="label", cascade="all, delete-orphan")


class MaterialSerial(Base):
    __tablename__ = "material_serials"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    serial_number: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    storage_location_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_locations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    bin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("bins.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    material = relationship("Material")
    batch = relationship("MaterialBatch")
    warehouse = relationship("Warehouse")
    storage_location = relationship("StorageLocation")
    bin = relationship("Bin")


class WarehouseLabelEvent(Base):
    __tablename__ = "warehouse_label_events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    label_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_labels.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    label_no: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    label_technology: Mapped[str | None] = mapped_column(String(32), nullable=True)
    print_format: Mapped[str | None] = mapped_column(String(32), nullable=True)
    printer_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    reprint_policy: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    barcode_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    qr_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    details_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    created_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    label = relationship("WarehouseLabel", back_populates="events")
    created_by = relationship("User")


class WarehouseCodeScanHistory(Base):
    __tablename__ = "warehouse_code_scan_history"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    process_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    scan_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    scan_value: Mapped[str] = mapped_column(Text, nullable=False)
    parsed_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    parsed_code: Mapped[str | None] = mapped_column(String(255), nullable=True)
    matched_entity_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    matched_entity_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    matched_entity_code: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_valid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    task_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_tasks.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    context_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    scanned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    scanned_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    task = relationship("WarehouseTask")
    document = relationship("WarehouseDocument")
    scanned_by = relationship("User")


class PhysicalInventoryDocument(Base):
    __tablename__ = "physical_inventory_documents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pi_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="DRAFT")
    freeze_book_qty: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    count_due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejected_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    rejected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    posted_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    posted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    created_by = relationship("User", foreign_keys=[created_by_user_id])
    verified_by = relationship("User", foreign_keys=[verified_by_user_id])
    approved_by = relationship("User", foreign_keys=[approved_by_user_id])
    rejected_by = relationship("User", foreign_keys=[rejected_by_user_id])
    posted_by = relationship("User", foreign_keys=[posted_by_user_id])
    items = relationship("PhysicalInventoryItem", back_populates="document", cascade="all, delete-orphan")


class PhysicalInventoryItem(Base):
    __tablename__ = "physical_inventory_items"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("physical_inventory_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    bin_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("bins.id", ondelete="RESTRICT"), nullable=False, index=True)
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    book_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    system_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    first_physical_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    recount_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    final_physical_quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    difference: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    counted_qty: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    variance_qty: Mapped[Decimal | None] = mapped_column(Numeric(18, 3), nullable=True)
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(128), nullable=True)
    recount_required: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    recount_status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="NONE")
    is_discrepancy: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    count_status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="OPEN")
    count_history: Mapped[str | None] = mapped_column(Text, nullable=True)
    counted_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    counted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recounted_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    recounted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verified_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    document = relationship("PhysicalInventoryDocument", back_populates="items")
    bin = relationship("Bin")
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    storage_unit = relationship("StorageUnit")
    counted_by = relationship("User", foreign_keys=[counted_by_user_id])
    recounted_by = relationship("User", foreign_keys=[recounted_by_user_id])
    verified_by = relationship("User", foreign_keys=[verified_by_user_id])


class WarehouseDraft(Base):
    __tablename__ = "warehouse_drafts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_type: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="DRAFT")
    gr_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    material_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    batch_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    serial_number: Mapped[str | None] = mapped_column(String(255), nullable=True)
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(12, 3), nullable=True)
    source_bin_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    destination_bin_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_storage_location_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    destination_storage_location_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("warehouses.id", ondelete="SET NULL"), nullable=True)
    current_step: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user = relationship("User")
    warehouse = relationship("Warehouse")


class QualityInspection(Base):
    __tablename__ = "quality_inspections"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inspection_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_document_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("suppliers.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("material_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    received_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    accepted_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    rejected_qty: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="PENDING", index=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    rejection_bin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("bins.id", ondelete="SET NULL"),
        nullable=True,
    )
    supplier_return_document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouse_documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    inspected_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    inspected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    meta_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    document = relationship("WarehouseDocument", foreign_keys=[document_id])
    document_item = relationship("WarehouseDocumentItem", foreign_keys=[document_item_id])
    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    supplier = relationship("Supplier")
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    rejection_bin = relationship("Bin", foreign_keys=[rejection_bin_id])
    supplier_return_document = relationship("WarehouseDocument", foreign_keys=[supplier_return_document_id])
    inspected_by = relationship("User", foreign_keys=[inspected_by_user_id])


class PhysicalScanSession(Base):
    __tablename__ = "physical_scan_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_no: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    warehouse_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    plant_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    storage_location_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    assigned_bins: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="DRAFT", index=True)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    created_by = relationship("User", foreign_keys=[created_by_user_id])
    lines = relationship("PhysicalScanLine", back_populates="session", cascade="all, delete-orphan")


class PhysicalScanLine(Base):
    __tablename__ = "physical_scan_lines"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("physical_scan_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    bin_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    material_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    material_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    uom: Mapped[str] = mapped_column(String(32), nullable=False, server_default="EA")
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="1")
    serial_number: Mapped[str | None] = mapped_column(String(255), nullable=True)
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    scanned_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    session = relationship("PhysicalScanSession", back_populates="lines")
    scanned_by = relationship("User", foreign_keys=[scanned_by_user_id])


