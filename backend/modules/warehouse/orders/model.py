from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint, Uuid, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base
from modules.warehouse.orders.stock_reservation_model import (
    StockReservation,
    StockReservationAudit,
)  # noqa: F401


class WarehouseOrder(Base):
    __tablename__ = "warehouse_orders"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_number: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    order_date: Mapped[date] = mapped_column(Date, nullable=False)
    plant_id: Mapped[int] = mapped_column(ForeignKey("org_units.id", ondelete="RESTRICT"), nullable=False, index=True)
    warehouse_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    external_reference_no: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    process_type: Mapped[str] = mapped_column(String(16), nullable=False, server_default="ISSUE", index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default="OPEN", index=True)
    source_system: Mapped[str] = mapped_column(String(32), nullable=False, server_default="MANUAL")
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    plant = relationship("OrgUnit")
    warehouse = relationship("Warehouse")
    items = relationship("WarehouseOrderItem", back_populates="warehouse_order", cascade="all, delete-orphan")
    stock_reservations = relationship("StockReservation", back_populates="warehouse_order", cascade="all, delete-orphan")


class WarehouseOrderItem(Base):
    __tablename__ = "warehouse_order_items"
    __table_args__ = (
        UniqueConstraint("warehouse_order_id", "line_no", name="uq_warehouse_order_items_order_line"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    warehouse_order_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("warehouse_orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    line_no: Mapped[int] = mapped_column(nullable=False)
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    issued_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    returned_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False, server_default="0")
    open_quantity: Mapped[Decimal] = mapped_column(Numeric(18, 3), nullable=False)
    uom: Mapped[str] = mapped_column(String(32), nullable=False)
    item_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    warehouse_order = relationship("WarehouseOrder", back_populates="items")
    material = relationship("Material")
    stock_reservations = relationship("StockReservation", back_populates="warehouse_order_item", cascade="all, delete-orphan")
