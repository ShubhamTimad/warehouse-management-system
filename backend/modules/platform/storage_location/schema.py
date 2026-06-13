from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class StorageLocationCreate(BaseModel):
    storage_location_code: str = Field(min_length=1, max_length=64)
    storage_location_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)

    warehouse_id: uuid.UUID

    @field_validator("storage_location_code")
    @classmethod
    def normalize_storage_location_code(cls, value: str) -> str:
        return _required_text(value, "storage_location_code").upper()

    @field_validator("storage_location_name")
    @classmethod
    def normalize_storage_location_name(cls, value: str) -> str:
        return _required_text(value, "storage_location_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StorageLocationUpdate(BaseModel):
    storage_location_code: str | None = Field(default=None, min_length=1, max_length=64)
    storage_location_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)

    warehouse_id: uuid.UUID | None = None

    @field_validator("storage_location_code")
    @classmethod
    def normalize_storage_location_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "storage_location_code").upper()

    @field_validator("storage_location_name")
    @classmethod
    def normalize_storage_location_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "storage_location_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StorageLocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID

    storage_location_code: str
    storage_location_name: str

    description: str | None

    warehouse_id: uuid.UUID

    is_active: bool

    created_at: datetime
    updated_at: datetime


class StorageLocationListResponse(BaseModel):
    items: list[StorageLocationResponse]
    total: int
    skip: int
    limit: int