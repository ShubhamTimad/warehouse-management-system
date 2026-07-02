from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class PurchaseOrderItemCreate(BaseModel):
    material_code: str = Field(min_length=1, max_length=64)
    material_name: str | None = Field(default=None, max_length=255)
    material_description: str | None = Field(default=None, max_length=2_000)
    base_uom: str | None = Field(default=None, max_length=32)
    material_group: str | None = Field(default=None, max_length=64)
    is_batch_managed: bool | None = None
    is_serial_managed: bool | None = None
    quantity: Decimal = Field(gt=0)
    uom: str = Field(min_length=1, max_length=32)
    item_text: str | None = Field(default=None, max_length=2_000)

    @field_validator("material_code", "base_uom", "material_group")
    @classmethod
    def normalize_code_fields(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        return _required_text(value, info.field_name).upper()

    @field_validator("uom")
    @classmethod
    def normalize_uom(cls, value: str) -> str:
        return _required_text(value, "uom").upper()

    @field_validator("material_name", "material_description", "item_text")
    @classmethod
    def normalize_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PurchaseOrderCreate(BaseModel):
    po_number: str = Field(min_length=1, max_length=64)
    po_date: date
    plant_id: int = Field(ge=1)
    warehouse_id: uuid.UUID | None = None
    supplier_code: str = Field(min_length=1, max_length=64)
    supplier_name: str | None = Field(default=None, max_length=255)
    remarks: str | None = Field(default=None, max_length=2_000)
    items: list[PurchaseOrderItemCreate] = Field(min_length=1)

    @field_validator("po_number", "supplier_code")
    @classmethod
    def normalize_codes(cls, value: str, info) -> str:
        return _required_text(value, info.field_name).upper()

    @field_validator("supplier_name", "remarks")
    @classmethod
    def normalize_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class PurchaseOrderItemPublic(BaseModel):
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
    received_quantity: Decimal
    open_quantity: Decimal
    uom: str
    item_text: str | None = None


class PurchaseOrderPublic(BaseModel):
    id: uuid.UUID
    po_number: str
    po_date: date
    plant_id: int
    plant_code: str | None = None
    plant_name: str | None = None
    warehouse_id: uuid.UUID | None = None
    warehouse_code: str | None = None
    warehouse_name: str | None = None
    supplier_id: uuid.UUID
    supplier_code: str
    supplier_name: str
    status: str
    remarks: str | None = None
    is_active: bool
    item_count: int
    open_item_count: int
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseOrderItemPublic] = Field(default_factory=list)


class PurchaseOrderListResponse(BaseModel):
    items: list[PurchaseOrderPublic]
    total: int
    skip: int
    limit: int


class PurchaseOrderFormPlantPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str


class PurchaseOrderFormWarehousePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    warehouse_code: str
    warehouse_name: str
    plant_id: int
    plant_code: str | None = None


class PurchaseOrderFormSupplierPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    supplier_code: str
    supplier_name: str


class PurchaseOrderFormMaterialPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    material_code: str
    material_name: str
    material_description: str | None = None
    base_uom: str
    material_group: str | None = None
    is_batch_managed: bool
    is_serial_managed: bool


class PurchaseOrderFormOptionsPublic(BaseModel):
    plants: list[PurchaseOrderFormPlantPublic]
    warehouses: list[PurchaseOrderFormWarehousePublic]
    suppliers: list[PurchaseOrderFormSupplierPublic]
    materials: list[PurchaseOrderFormMaterialPublic]

