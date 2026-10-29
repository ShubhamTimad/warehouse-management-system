from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _required_text(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError(f"{field_name} is required and cannot be blank")
    return normalized


def _optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


def _validate_code_format(value: str, field_name: str) -> str:
    normalized = _required_text(value, field_name).upper()
    if not re.match(r"^[A-Z0-9_-]{1,64}$", normalized):
        raise ValueError(
            f"{field_name} must be 1-64 characters and contain only uppercase letters, numbers, hyphens, and underscores"
        )
    return normalized


# ==============================================================================
# 1. Hierarchy Level Definition Schemas
# ==============================================================================


class HierarchyLevelDefinitionCreate(BaseModel):
    """Payload to register a new generic hierarchy level type in the catalog."""

    level_code: str = Field(min_length=1, max_length=64)
    level_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    can_hold_stock: bool = True
    default_mode_of_scanning: str | None = Field(default=None, max_length=32)
    default_environmental_type: str | None = Field(default=None, max_length=32)
    is_active: bool = True

    @field_validator("level_code")
    @classmethod
    def validate_level_code(cls, v: str) -> str:
        return _validate_code_format(v, "level_code")

    @field_validator("level_name")
    @classmethod
    def validate_level_name(cls, v: str) -> str:
        return _required_text(v, "level_name")

    @field_validator("description", "default_mode_of_scanning", "default_environmental_type")
    @classmethod
    def normalize_optional_strings(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyLevelDefinitionUpdate(BaseModel):
    """Payload to update an existing hierarchy level definition."""

    level_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    can_hold_stock: bool | None = None
    default_mode_of_scanning: str | None = Field(default=None, max_length=32)
    default_environmental_type: str | None = Field(default=None, max_length=32)
    is_active: bool | None = None

    @field_validator("level_name")
    @classmethod
    def validate_level_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _required_text(v, "level_name")

    @field_validator("description", "default_mode_of_scanning", "default_environmental_type")
    @classmethod
    def normalize_optional_strings(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyLevelDefinitionRead(BaseModel):
    """Read representation of a hierarchy level definition."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    level_code: str
    level_name: str
    description: str | None
    can_hold_stock: bool
    default_mode_of_scanning: str | None
    default_environmental_type: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


HierarchyLevelDefinitionResponse = HierarchyLevelDefinitionRead


class HierarchyLevelDefinitionListResponse(BaseModel):
    items: list[HierarchyLevelDefinitionRead]
    total: int


# ==============================================================================
# 2. Profile Level Rule Schemas
# ==============================================================================


class ProfileLevelRuleCreate(BaseModel):
    """Payload to declare a permitted level parentage rule within a profile."""

    level_definition_id: uuid.UUID
    allowed_parent_level_id: uuid.UUID | None = None
    depth_order: int = Field(default=1, ge=1, le=20)
    is_mandatory: bool = False
    is_transfer_boundary: bool = False


class ProfileLevelRuleUpdate(BaseModel):
    """Payload to update ordering or transfer boundary flags on a profile rule."""

    depth_order: int | None = Field(default=None, ge=1, le=20)
    is_mandatory: bool | None = None
    is_transfer_boundary: bool | None = None


class ProfileLevelRuleRead(BaseModel):
    """Read representation of a profile level rule, including optional shallow level metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_id: uuid.UUID
    level_definition_id: uuid.UUID
    allowed_parent_level_id: uuid.UUID | None
    depth_order: int
    is_mandatory: bool
    is_transfer_boundary: bool
    created_at: datetime
    level_definition: HierarchyLevelDefinitionRead | None = None
    allowed_parent_level: HierarchyLevelDefinitionRead | None = None


ProfileLevelRuleResponse = ProfileLevelRuleRead


# ==============================================================================
# 3. Hierarchy Profile Schemas
# ==============================================================================


class HierarchyProfileCreate(BaseModel):
    """Payload to create a structural hierarchy profile along with initial level rules."""

    profile_code: str = Field(min_length=1, max_length=64)
    profile_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    is_active: bool = True
    rules: list[ProfileLevelRuleCreate] = Field(default_factory=list)

    @field_validator("profile_code")
    @classmethod
    def validate_profile_code(cls, v: str) -> str:
        return _validate_code_format(v, "profile_code")

    @field_validator("profile_name")
    @classmethod
    def validate_profile_name(cls, v: str) -> str:
        return _required_text(v, "profile_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyProfileUpdate(BaseModel):
    """Payload to update profile metadata."""

    profile_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    is_active: bool | None = None

    @field_validator("profile_name")
    @classmethod
    def validate_profile_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _required_text(v, "profile_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyProfileRead(BaseModel):
    """Read representation of a hierarchy profile including its ordered rules."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    profile_name: str
    description: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    rules: list[ProfileLevelRuleRead] = Field(default_factory=list)


HierarchyProfileResponse = HierarchyProfileRead


class HierarchyProfileListResponse(BaseModel):
    items: list[HierarchyProfileRead]
    total: int


# ==============================================================================
# 4. Hierarchy Tree Schemas
# ==============================================================================


class HierarchyTreeCreate(BaseModel):
    """Payload to define an instantiated hierarchy tree.

    Note: is_active is intentionally omitted; trees start as draft (is_active=false)
    and are activated via the tree activation endpoint once a valid root node exists.
    """

    tree_code: str = Field(min_length=1, max_length=64)
    tree_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    profile_id: uuid.UUID
    facility_id: uuid.UUID | None = None

    @field_validator("tree_code")
    @classmethod
    def validate_tree_code(cls, v: str) -> str:
        return _validate_code_format(v, "tree_code")

    @field_validator("tree_name")
    @classmethod
    def validate_tree_name(cls, v: str) -> str:
        return _required_text(v, "tree_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyTreeUpdate(BaseModel):
    """Payload to update tree metadata."""

    tree_name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=10_000)
    facility_id: uuid.UUID | None = None

    @field_validator("tree_name")
    @classmethod
    def validate_tree_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _required_text(v, "tree_name")

    @field_validator("description")
    @classmethod
    def normalize_description(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyTreeRead(BaseModel):
    """Read representation of a hierarchy tree.

    Avoids recursively nesting full node collections to prevent unbounded response sizes.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tree_code: str
    tree_name: str
    description: str | None
    profile_id: uuid.UUID
    facility_id: uuid.UUID | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


HierarchyTreeResponse = HierarchyTreeRead


class HierarchyTreeListResponse(BaseModel):
    items: list[HierarchyTreeRead]
    total: int


# ==============================================================================
# 5. Hierarchy Node Schemas
# ==============================================================================


class HierarchyNodeCreate(BaseModel):
    """Payload to insert a new node into a tree.

    path_codes and depth are derived fields computed synchronously by database triggers;
    clients cannot directly control or set them.
    """

    tree_id: uuid.UUID
    level_definition_id: uuid.UUID
    parent_node_id: uuid.UUID | None = None
    node_code: str = Field(min_length=1, max_length=64)
    node_name: str = Field(min_length=1, max_length=255)
    is_stockable: bool = True
    mode_of_scanning: str | None = Field(default=None, max_length=32)
    environmental_type: str | None = Field(default=None, max_length=32)
    custom_fields: dict[str, Any] | None = None
    is_active: bool = True

    @field_validator("node_code")
    @classmethod
    def validate_node_code(cls, v: str) -> str:
        return _validate_code_format(v, "node_code")

    @field_validator("node_name")
    @classmethod
    def validate_node_name(cls, v: str) -> str:
        return _required_text(v, "node_name")

    @field_validator("mode_of_scanning", "environmental_type")
    @classmethod
    def normalize_optional_fields(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyNodeUpdate(BaseModel):
    """Payload to update mutable node attributes.

    Clients cannot alter tree_id, level_definition_id, parent_node_id, path_codes, or depth
    via this schema. Structural re-parenting requires the dedicated SubtreeMoveRequest schema.
    """

    node_name: str | None = Field(default=None, min_length=1, max_length=255)
    mode_of_scanning: str | None = Field(default=None, max_length=32)
    environmental_type: str | None = Field(default=None, max_length=32)
    custom_fields: dict[str, Any] | None = None
    is_active: bool | None = None

    @field_validator("node_name")
    @classmethod
    def validate_node_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _required_text(v, "node_name")

    @field_validator("mode_of_scanning", "environmental_type")
    @classmethod
    def normalize_optional_fields(cls, v: str | None) -> str | None:
        return _optional_text(v)


class HierarchyNodeRead(BaseModel):
    """Read representation of an individual hierarchy node."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tree_id: uuid.UUID
    level_definition_id: uuid.UUID
    parent_node_id: uuid.UUID | None
    node_code: str
    node_name: str
    path_codes: str
    depth: int
    is_stockable: bool
    mode_of_scanning: str | None
    environmental_type: str | None
    custom_fields: dict[str, Any] | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    level_definition: HierarchyLevelDefinitionRead | None = None


HierarchyNodeResponse = HierarchyNodeRead


class HierarchyNodeListResponse(BaseModel):
    items: list[HierarchyNodeRead]
    total: int


# ==============================================================================
# 6. Traversal, Lineage & Operational Schemas
# ==============================================================================


class SubtreeMoveRequest(BaseModel):
    """Payload to request re-parenting of a node and its entire subtree."""

    node_id: uuid.UUID
    new_parent_node_id: uuid.UUID


class NodeLineageItem(BaseModel):
    """Topological ancestor element in a node's breadcrumb chain."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    parent_node_id: uuid.UUID | None
    node_code: str
    node_name: str
    level_definition_id: uuid.UUID
    level_code: str
    depth: int


class NodeLineageResponse(BaseModel):
    """Full lineage response from leaf to root."""

    node_id: uuid.UUID
    lineage: list[NodeLineageItem]
    breadcrumb_display: str


class BoundaryCheckRequest(BaseModel):
    """Payload to evaluate if a movement crosses an administrative transfer boundary."""

    from_location_id: uuid.UUID
    to_location_id: uuid.UUID


class BoundaryCheckResponse(BaseModel):
    """Evaluation result of transfer boundary analysis."""

    is_boundary_crossed: bool
    least_common_ancestor_id: uuid.UUID | None
    from_boundary_node_id: uuid.UUID | None
    to_boundary_node_id: uuid.UUID | None
    boundary_level_code: str | None


class LocationContextResponse(BaseModel):
    """Comprehensive location context returned for an operational inventory quant location."""

    location_id: uuid.UUID
    node_code: str
    node_name: str
    tree_id: uuid.UUID
    tree_code: str
    facility_id: uuid.UUID | None
    facility_code: str | None
    is_stockable: bool
    path_codes: str
    depth: int
    lineage: list[NodeLineageItem]
