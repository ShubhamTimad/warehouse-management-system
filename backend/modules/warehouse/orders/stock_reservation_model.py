from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class StockReservation(Base):
    __tablename__ = "stock_reservations"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    reservation_no: Mapped[str] = mapped_column(
        String(64), nullable=False, unique=True, index=True
    )
    warehouse_order_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    warehouse_order_item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_order_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plant_id: Mapped[int] = mapped_column(
        ForeignKey("org_units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    bin_id: Mapped[uuid.UUID | None] = mapped_column(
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
    storage_unit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("storage_units.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    reserved_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 3), nullable=False
    )
    issued_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 3), nullable=False, server_default="0"
    )
    open_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 3), nullable=False
    )
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, server_default="RESERVED", index=True
    )
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    warehouse_order = relationship("WarehouseOrder", back_populates="stock_reservations")
    warehouse_order_item = relationship("WarehouseOrderItem", back_populates="stock_reservations")
    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    bin = relationship("Bin")
    material = relationship("Material")
    batch = relationship("MaterialBatch")
    storage_unit = relationship("StorageUnit")
    created_by = relationship("User")
    audits = relationship(
        "StockReservationAudit",
        back_populates="stock_reservation",
        cascade="all, delete-orphan",
        order_by="StockReservationAudit.created_at.desc()",
    )


class StockReservationAudit(Base):
    __tablename__ = "stock_reservation_audits"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    stock_reservation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("stock_reservations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    warehouse_order_number: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True
    )
    material_code: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True
    )
    action: Mapped[str] = mapped_column(
        String(32), nullable=False, index=True
    )  # CREATED, QUANTITY_CHANGED, PARTIALLY_ISSUED, FULLY_ISSUED, RELEASED, CANCELLED
    previous_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    new_status: Mapped[str] = mapped_column(String(32), nullable=False)
    previous_quantity: Mapped[Decimal | None] = mapped_column(
        Numeric(18, 3), nullable=True
    )
    new_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 3), nullable=False
    )
    change_quantity: Mapped[Decimal] = mapped_column(
        Numeric(18, 3), nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )

    stock_reservation = relationship("StockReservation", back_populates="audits")
    user = relationship("User")
