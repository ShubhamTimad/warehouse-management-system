from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class StorageTypeCreate(BaseModel):
    storage_type_code: str = Field(min_length=1, max_length=64)
    storage_type_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)

    storage_location_id: uuid.UUID

    @field_validator("storage_type_code")
    @classmethod
    def normalize_storage_type_code(cls, value: str) -> str:
        return _required_text(value, "storage_type_code").upper()

    @field_validator("storage_type_name")
    @classmethod
    def normalize_storage_type_name(cls, value: str) -> str:
        return _required_text(value, "storage_type_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StorageTypeUpdate(BaseModel):
    storage_type_code: str | None = Field(default=None, min_length=1, max_length=64)
    storage_type_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)

    storage_location_id: uuid.UUID | None = None

    @field_validator("storage_type_code")
    @classmethod
    def normalize_storage_type_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "storage_type_code").upper()

    @field_validator("storage_type_name")
    @classmethod
    def normalize_storage_type_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "storage_type_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StorageTypeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    storage_type_code: str
    storage_type_name: str
    description: str | None

    storage_location_id: uuid.UUID

    is_active: bool

    created_at: datetime
    updated_at: datetime


class StorageTypeListResponse(BaseModel):
    items: list[StorageTypeResponse]
    total: int
    skip: int
    limit: int