from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from modules.platform.imports.schemas import ImportResult

SCAN_MODE_RFID = "RFID"
SCAN_MODE_SCANNER_CODE = "SCANNER_CODE"
DEFAULT_SCAN_MODE = SCAN_MODE_SCANNER_CODE
_SCAN_MODE_ALIASES = {
    "BARCODE": SCAN_MODE_SCANNER_CODE,
    "QR": SCAN_MODE_SCANNER_CODE,
    "QR_CODE": SCAN_MODE_SCANNER_CODE,
    "CAMERA": SCAN_MODE_SCANNER_CODE,
    "SCANNER": SCAN_MODE_SCANNER_CODE,
    "SCANNER_CODE": SCAN_MODE_SCANNER_CODE,
    "RFID": SCAN_MODE_RFID,
}


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


def normalize_scan_mode(value: str | None, *, field_name: str, allow_none: bool = False) -> str | None:
    if value is None:
        return None if allow_none else DEFAULT_SCAN_MODE
    normalized = str(value).strip().upper().replace("-", "_").replace(" ", "_")
    mapped = _SCAN_MODE_ALIASES.get(normalized)
    if mapped is None:
        raise ValueError(f"{field_name} must be SCANNER_CODE or RFID")
    return mapped


def rfid_enabled_from_scan_modes(material_scan_mode: str, bin_scan_mode: str) -> bool:
    return material_scan_mode == SCAN_MODE_RFID or bin_scan_mode == SCAN_MODE_RFID


def scan_modes_from_rfid(enabled: bool) -> tuple[str, str]:
    mode = SCAN_MODE_RFID if enabled else SCAN_MODE_SCANNER_CODE
    return mode, mode


class WarehouseCreate(BaseModel):
    warehouse_code: str = Field(min_length=1, max_length=64)
    warehouse_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    plant_id: int = Field(ge=1)
    is_quality_inspection_enabled: bool = False
    is_rfid_enabled: bool = False
    material_scan_mode: str | None = Field(default=None, max_length=32)
    bin_scan_mode: str | None = Field(default=None, max_length=32)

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

    @field_validator("material_scan_mode", "bin_scan_mode")
    @classmethod
    def normalize_create_scan_mode(cls, value: str | None, info) -> str | None:
        return normalize_scan_mode(value, field_name=info.field_name, allow_none=True)

    @model_validator(mode="after")
    def resolve_scan_modes(self) -> WarehouseCreate:
        default_mode = SCAN_MODE_RFID if self.is_rfid_enabled else SCAN_MODE_SCANNER_CODE
        self.material_scan_mode = self.material_scan_mode or default_mode
        self.bin_scan_mode = self.bin_scan_mode or default_mode
        self.is_rfid_enabled = rfid_enabled_from_scan_modes(
            self.material_scan_mode,
            self.bin_scan_mode,
        )
        return self


class WarehouseUpdate(BaseModel):
    warehouse_code: str | None = Field(default=None, min_length=1, max_length=64)
    warehouse_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    plant_id: int | None = Field(default=None, ge=1)
    is_active: bool | None = None
    is_quality_inspection_enabled: bool | None = None
    is_rfid_enabled: bool | None = None
    material_scan_mode: str | None = Field(default=None, max_length=32)
    bin_scan_mode: str | None = Field(default=None, max_length=32)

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

    @field_validator("material_scan_mode", "bin_scan_mode")
    @classmethod
    def normalize_update_scan_mode(cls, value: str | None, info) -> str | None:
        return normalize_scan_mode(value, field_name=info.field_name, allow_none=True)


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
    material_scan_mode: str = DEFAULT_SCAN_MODE
    bin_scan_mode: str = DEFAULT_SCAN_MODE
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
