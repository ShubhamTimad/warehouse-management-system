from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

WarehouseProcessType = Literal["ISSUE", "RETURN"]


class WarehouseOrderItemCreate(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    material_name: str | None = Field(default=None, max_length=255)
    material_description: str | None = None
    material_group: str | None = Field(default=None, max_length=64)
    base_uom: str | None = Field(default=None, max_length=32)
    is_batch_managed: bool | None = None
    is_serial_managed: bool | None = None
    quantity: Decimal = Field(gt=0, max_digits=18, decimal_places=3)
    uom: str = Field(min_length=1, max_length=32)
    item_text: str | None = None


class WarehouseOrderCreate(BaseModel):
    order_number: str | None = Field(default=None, max_length=64)
    order_date: date | None = None
    plant_code: str = Field(min_length=1, max_length=64)
    warehouse_code: str | None = Field(default=None, max_length=64)
    external_reference_no: str | None = Field(default=None, max_length=128)
    process_type: WarehouseProcessType = "ISSUE"
    remarks: str | None = None
    items: list[WarehouseOrderItemCreate] = Field(min_length=1)


class WarehouseOrderItemPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    line_no: int
    material_id: uuid.UUID
    material_code: str
    material_name: str
    material_description: str | None = None
    base_uom: str
    material_group: str | None = None
    is_batch_managed: bool
    is_serial_managed: bool
    quantity: Decimal
    reserved_quantity: Decimal = Decimal("0")
    issued_quantity: Decimal
    returned_quantity: Decimal
    net_issued_quantity: Decimal = Decimal("0")
    open_quantity: Decimal
    available_for_reissue_quantity: Decimal = Decimal("0")
    uom: str
    item_text: str | None = None
    updated_at: datetime | None = None


class WarehouseOrderPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_number: str
    transaction_id: str | None = None
    transaction_code: str | None = None
    order_date: date
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    external_reference_no: str | None = None
    process_type: WarehouseProcessType
    status: str
    source_system: str
    remarks: str | None = None
    is_active: bool
    item_count: int = 0
    open_item_count: int = 0
    total_reserved_quantity: Decimal = Decimal("0")
    created_at: datetime
    updated_at: datetime
    items: list[WarehouseOrderItemPublic] = Field(default_factory=list)


class WarehouseOrderListResponse(BaseModel):
    items: list[WarehouseOrderPublic]
    total: int
    skip: int
    limit: int


class WarehouseOrderFormPlantPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str


class WarehouseOrderFormWarehousePublic(BaseModel):
    id: uuid.UUID
    warehouse_code: str
    warehouse_name: str
    plant_id: int
    plant_code: str | None = None


class WarehouseOrderFormMaterialPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    material_code: str
    material_name: str
    material_description: str | None = None
    base_uom: str
    material_group: str | None = None
    is_batch_managed: bool
    is_serial_managed: bool


class WarehouseOrderFormOptionsPublic(BaseModel):
    plants: list[WarehouseOrderFormPlantPublic]
    warehouses: list[WarehouseOrderFormWarehousePublic]
    materials: list[WarehouseOrderFormMaterialPublic]


class WarehouseOrderIssueCreate(BaseModel):
    document_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = None
    movement_code: str | None = Field(default=None, max_length=64)


class WarehouseOrderReturnLineCreate(BaseModel):
    order_item_id: uuid.UUID
    quantity: Decimal | None = Field(default=None, gt=0, max_digits=18, decimal_places=3)
    to_bin_code: str | None = Field(default=None, max_length=64)


class WarehouseOrderReturnCreate(BaseModel):
    document_no: str | None = Field(default=None, max_length=64)
    remarks: str | None = None
    movement_code: str | None = Field(default=None, max_length=64)
    to_bin_code: str = Field(min_length=1, max_length=64)
    items: list[WarehouseOrderReturnLineCreate] | None = None


class WarehouseOrderReturnConfirm(BaseModel):
    item_ids: list[uuid.UUID] = Field(default_factory=list)
    remarks: str | None = None
