from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class OrderReservationCandidateItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_item_id: uuid.UUID
    line_no: int
    material_id: uuid.UUID
    material_code: str
    material_name: str
    material_description: str | None = None
    uom: str
    order_quantity: Decimal
    issued_quantity: Decimal
    open_order_quantity: Decimal
    current_reserved_quantity: Decimal
    remaining_reservable_quantity: Decimal

    # Bin-level stock breakdown
    stock_candidates: list[ReservationQuantCandidate] = Field(default_factory=list)


class ReservationQuantCandidate(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    quant_id: uuid.UUID
    warehouse_id: uuid.UUID
    warehouse_code: str
    warehouse_name: str | None = None
    storage_location_id: uuid.UUID
    storage_location_code: str
    bin_id: uuid.UUID
    bin_code: str
    bin_name: str | None = None
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    physical_stock: Decimal
    allocated_stock: Decimal
    blocked_stock: Decimal
    available_stock: Decimal
    uom: str


class OrderReservationCandidatesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: uuid.UUID
    order_number: str
    plant_code: str
    warehouse_code: str | None = None
    items: list[OrderReservationCandidateItem]


class CreateStockReservationLine(BaseModel):
    order_item_id: uuid.UUID
    bin_id: uuid.UUID
    batch_id: uuid.UUID | None = None
    storage_unit_id: uuid.UUID | None = None
    quantity: Decimal = Field(gt=0)
    remarks: str | None = None


class CreateStockReservationRequest(BaseModel):
    reservations: list[CreateStockReservationLine]
    remarks: str | None = None


class ReleaseStockReservationRequest(BaseModel):
    reason: str = Field(min_length=1)
    quantity: Decimal | None = Field(default=None, gt=0)


class UpdateStockReservationQuantityRequest(BaseModel):
    new_quantity: Decimal = Field(ge=0)
    reason: str | None = None


class StockReservationAuditPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    stock_reservation_id: uuid.UUID
    warehouse_order_number: str
    material_code: str
    action: str
    previous_status: str | None = None
    new_status: str
    previous_quantity: Decimal | None = None
    new_quantity: Decimal
    change_quantity: Decimal
    user_id: int | None = None
    user_name: str | None = None
    remarks: str | None = None
    created_at: datetime


class StockReservationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    reservation_no: str
    warehouse_order_id: uuid.UUID
    warehouse_order_item_id: uuid.UUID
    order_line_no: int | None = None
    material_id: uuid.UUID
    material_code: str
    material_name: str
    plant_id: int
    plant_code: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    bin_id: uuid.UUID | None = None
    bin_code: str | None = None
    batch_id: uuid.UUID | None = None
    batch_code: str | None = None
    storage_unit_id: uuid.UUID | None = None
    su_no: str | None = None
    reserved_quantity: Decimal
    issued_quantity: Decimal
    open_quantity: Decimal
    uom: str
    status: str
    remarks: str | None = None
    created_by_user_id: int | None = None
    created_by_name: str | None = None
    created_at: datetime
    updated_at: datetime
    audits: list[StockReservationAuditPublic] = Field(default_factory=list)
