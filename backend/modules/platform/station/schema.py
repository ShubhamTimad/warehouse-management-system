from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


class StationCreate(BaseModel):
    station_code: str = Field(min_length=1, max_length=64)
    station_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    storage_location_id: uuid.UUID

    @field_validator("station_code")
    @classmethod
    def normalize_station_code(cls, value: str) -> str:
        return _required_text(value, "station_code").upper()

    @field_validator("station_name")
    @classmethod
    def normalize_station_name(cls, value: str) -> str:
        return _required_text(value, "station_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StationUpdate(BaseModel):
    station_code: str | None = Field(default=None, min_length=1, max_length=64)
    station_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    storage_location_id: uuid.UUID | None = None
    is_active: bool | None = None

    @field_validator("station_code")
    @classmethod
    def normalize_station_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "station_code").upper()

    @field_validator("station_name")
    @classmethod
    def normalize_station_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _required_text(value, "station_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        return normalized or None


class StationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    station_code: str
    station_name: str
    description: str | None
    storage_location_id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime


class StationListResponse(BaseModel):
    items: list[StationResponse]
    total: int
    skip: int
    limit: int

