from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class LevelCreate(BaseModel):
    level_code: str = Field(min_length=1, max_length=64)
    level_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    rack_id: uuid.UUID

    @field_validator("level_code")
    @classmethod
    def normalize_level_code(cls, value: str) -> str:
        return _required_text(value, "level_code").upper()

    @field_validator("level_name")
    @classmethod
    def normalize_level_name(cls, value: str) -> str:
        return _required_text(value, "level_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class LevelUpdate(BaseModel):
    level_code: str | None = Field(default=None, min_length=1, max_length=64)
    level_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    rack_id: uuid.UUID | None = None
    is_active: bool | None = None

    @field_validator("level_code")
    @classmethod
    def normalize_level_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "level_code").upper()

    @field_validator("level_name")
    @classmethod
    def normalize_level_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "level_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class LevelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    level_code: str
    level_name: str
    description: str | None
    rack_id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime


class LevelListResponse(BaseModel):
    items: list[LevelResponse]
    total: int
    skip: int
    limit: int
