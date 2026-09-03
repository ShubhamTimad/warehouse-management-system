import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from modules.platform.org_units.schema import OrgUnitPublic
from modules.platform.permissions.schema import PermissionPublic
from modules.platform.warehouse.schema import WarehouseResponse


class RoleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    description: str | None = Field(default=None, max_length=10_000)
    permission_ids: list[int] = Field(default_factory=list)
    org_unit_ids: list[int] = Field(
        default_factory=list,
        description="Plants (org units) this role applies to; empty means all plants.",
    )
    warehouse_ids: list[uuid.UUID] = Field(
        default_factory=list,
        description="Warehouses this role applies to; empty means all warehouses (within plant scope).",
    )


class RoleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    description: str | None = None
    permission_ids: list[int] | None = None
    org_unit_ids: list[int] | None = Field(
        default=None,
        description="When set, replaces linked plants; empty list = all plants.",
    )
    warehouse_ids: list[uuid.UUID] | None = Field(
        default=None,
        description="When set, replaces linked warehouses; empty list = all warehouses.",
    )


class RoleListItem(BaseModel):
    """Built explicitly in the roles router (includes scope ids from associations)."""

    id: int
    name: str
    description: str | None
    created_at: datetime
    org_unit_ids: list[int] = Field(default_factory=list)
    warehouse_ids: list[uuid.UUID] = Field(default_factory=list)


class RoleDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    created_at: datetime
    permissions: list[PermissionPublic]
    org_units: list[OrgUnitPublic]
    warehouses: list[WarehouseResponse] = Field(default_factory=list)
