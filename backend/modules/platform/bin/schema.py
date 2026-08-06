from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class BinCreate(BaseModel):
    bin_code: str = Field(min_length=1, max_length=64)
    bin_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    storage_location_id: uuid.UUID
    rack_id: uuid.UUID | None = None

    @field_validator("bin_code")
    @classmethod
    def normalize_bin_code(cls, value: str) -> str:
        return _required_text(value, "bin_code").upper()

    @field_validator("bin_name")
    @classmethod
    def normalize_bin_name(cls, value: str) -> str:
        return _required_text(value, "bin_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None

class BinUpdate(BaseModel):
    bin_code: str | None = Field(default=None, min_length=1, max_length=64)
    bin_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    storage_location_id: uuid.UUID | None = None
    rack_id: uuid.UUID | None = None

    @field_validator("bin_code")
    @classmethod
    def normalize_bin_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "bin_code").upper()

    @field_validator("bin_name")
    @classmethod
    def normalize_bin_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "bin_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class BinResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    bin_code: str
    bin_name: str
    description: str | None
    storage_location_id: uuid.UUID
    rack_id: uuid.UUID | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class BinListResponse(BaseModel):
    items: list[BinResponse]
    total: int
    skip: int
    limit: int
