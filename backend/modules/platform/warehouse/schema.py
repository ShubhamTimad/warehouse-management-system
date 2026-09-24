from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator
from modules.platform.imports.schemas import ImportResult

def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class WarehouseCreate(BaseModel):
    warehouse_code: str = Field(min_length=1, max_length=64)
    warehouse_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    plant_id: int = Field(ge=1)
    is_quality_inspection_enabled: bool = False
    is_rfid_enabled: bool = False

    @field_validator("warehouse_code")
    @classmethod
    def normalize_warehouse_code(cls, value: str) -> str:
        return _required_text(value, "warehouse_code").upper()

    @field_validator("warehouse_name")
    @classmethod
    def normalize_warehouse_name(cls, value: str) -> str:
        return _required_text(value, "warehouse_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class WarehouseUpdate(BaseModel):
    warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    warehouse_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    plant_id: int | None = Field(default=None, ge=1)
    is_active: bool | None = None
    is_quality_inspection_enabled: bool | None = None
    is_rfid_enabled: bool | None = None

    @field_validator("warehouse_code")
    @classmethod
    def normalize_warehouse_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "warehouse_code").upper()

    @field_validator("warehouse_name")
    @classmethod
    def normalize_warehouse_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "warehouse_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class WarehouseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    warehouse_code: str
    warehouse_name: str
    description: str | None
    plant_id: int
    is_active: bool
    is_quality_inspection_enabled: bool = False
    is_rfid_enabled: bool = False
    created_at: datetime
    updated_at: datetime


class WarehouseListResponse(BaseModel):
    items: list[WarehouseResponse]
    total: int
    skip: int
    limit: int

class WarehouseImportRow(BaseModel):
    warehouse_code: str
    warehouse_name: str
    description: str | None = None
    plant_code: str
