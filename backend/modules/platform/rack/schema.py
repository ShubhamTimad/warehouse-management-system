from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class StorageLocationSimple(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    storage_location_code: str
    storage_location_name: str


class WarehouseSimple(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    warehouse_code: str
    warehouse_name: str


class PlantSimple(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str


class RackCreate(BaseModel):
    rack_code: str = Field(min_length=1, max_length=64)
    rack_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1_000)
    storage_location_id: uuid.UUID

    @field_validator("rack_code")
    @classmethod
    def normalize_rack_code(cls, value: str) -> str:
        return _required_text(value, "rack_code").upper()

    @field_validator("rack_name")
    @classmethod
    def normalize_rack_name(cls, value: str) -> str:
        return _required_text(value, "rack_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class RackUpdate(BaseModel):
    rack_code: str | None = Field(default=None, min_length=1, max_length=64)
    rack_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=1_000)
    storage_location_id: uuid.UUID | None = None
    is_active: bool | None = None

    @field_validator("rack_code")
    @classmethod
    def normalize_rack_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "rack_code").upper()

    @field_validator("rack_name")
    @classmethod
    def normalize_rack_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "rack_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class RackResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    rack_code: str
    rack_name: str
    description: str | None = None
    storage_location_id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime
    storage_location: StorageLocationSimple | None = None
    warehouse: WarehouseSimple | None = None
    plant: PlantSimple | None = None


class RackListResponse(BaseModel):
    items: list[RackResponse]
    total: int
    skip: int
    limit: int
