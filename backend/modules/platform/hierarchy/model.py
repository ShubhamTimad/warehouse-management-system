from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    false,
    func,
    text,
    true,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class HierarchyLevelDefinition(Base):
    """Catalog of generic physical hierarchy level types.

    Represents structural or spatial level classifications (e.g., CAMPUS, BUILDING,
    ZONE, AISLE, RACK, SHELF, BIN, YARD_SLOT) without hardcoding fixed topology.
    """

    __tablename__ = "hierarchy_level_definitions"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    level_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        unique=True,
        index=True,
    )
    level_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    can_hold_stock: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    default_mode_of_scanning: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )
    default_environmental_type: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


class HierarchyProfile(Base):
    """Structural blueprint profile governing allowed physical hierarchy topologies.

    Defines valid level orderings, root eligibility, mandatory levels, and transfer boundaries
    via associated ProfileLevelRule records.
    """

    __tablename__ = "hierarchy_profiles"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    profile_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        unique=True,
        index=True,
    )
    profile_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    rules: Mapped[list[ProfileLevelRule]] = relationship(
        "ProfileLevelRule",
        back_populates="profile",
        cascade="all, delete-orphan",
        order_by="ProfileLevelRule.depth_order.asc()",
    )
    trees: Mapped[list[HierarchyTree]] = relationship(
        "HierarchyTree",
        back_populates="profile",
    )


class ProfileLevelRule(Base):
    """Rule specifying valid level parentage and constraints within a HierarchyProfile.

    When allowed_parent_level_id IS NULL, the level_definition is eligible to serve as a
    root node level in trees governed by this profile.
    """

    __tablename__ = "profile_level_rules"
    __table_args__ = (
        UniqueConstraint(
            "profile_id",
            "level_definition_id",
            "allowed_parent_level_id",
            name="uq_profile_level_parent_rule",
        ),
        Index(
            "uq_profile_level_root_rule",
            "profile_id",
            "level_definition_id",
            unique=True,
            postgresql_where=text("allowed_parent_level_id IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("hierarchy_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    level_definition_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    allowed_parent_level_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    depth_order: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default="1",
    )
    is_mandatory: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=false(),
    )
    is_transfer_boundary: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=false(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    profile: Mapped[HierarchyProfile] = relationship(
        "HierarchyProfile",
        back_populates="rules",
    )
    level_definition: Mapped[HierarchyLevelDefinition] = relationship(
        "HierarchyLevelDefinition",
        foreign_keys=[level_definition_id],
    )
    allowed_parent_level: Mapped[HierarchyLevelDefinition | None] = relationship(
        "HierarchyLevelDefinition",
        foreign_keys=[allowed_parent_level_id],
    )


class HierarchyTree(Base):
    """Instantiated physical location tree representing a facility's spatial hierarchy.

    Decoupled from legal inventory ownership (OrgUnit/Plant). Linked to the physical
    facility perimeter via warehouses.id.
    """

    __tablename__ = "hierarchy_trees"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    tree_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        unique=True,
        index=True,
    )
    tree_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("hierarchy_profiles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    facility_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("warehouses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=false(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    profile: Mapped[HierarchyProfile] = relationship(
        "HierarchyProfile",
        back_populates="trees",
    )
    facility = relationship(
        "Warehouse",
        foreign_keys=[facility_id],
    )
    nodes: Mapped[list[HierarchyNode]] = relationship(
        "HierarchyNode",
        back_populates="tree",
        cascade="all, delete-orphan",
    )


class HierarchyNode(Base):
    """Generic physical hierarchy node representing a spatial location or equipment container.

    Authoritative parentage is maintained strictly through parent_node_id.
    path_codes and depth are derived cache fields maintained synchronously via database triggers.
    Strict-leaf stockability invariant: is_stockable == true requires child_count == 0.
    """

    __tablename__ = "hierarchy_nodes"
    __table_args__ = (
        # Composite uniqueness constraint required for composite parent foreign key
        UniqueConstraint(
            "tree_id",
            "id",
            name="uq_hierarchy_nodes_tree_id",
        ),
        # Enforces that a child node belongs to the exact same tree as its parent
        ForeignKeyConstraint(
            ["tree_id", "parent_node_id"],
            ["hierarchy_nodes.tree_id", "hierarchy_nodes.id"],
            name="fk_hierarchy_nodes_parent_tree_consistency",
            ondelete="RESTRICT",
        ),
        # Node code format check constraint: alphanumeric, hyphen, underscore only (no dots or wildcards)
        CheckConstraint(
            "node_code ~ '^[A-Za-z0-9_-]{1,64}$'",
            name="chk_hierarchy_nodes_code_format",
        ),
        # At-most-one-root partial unique index per tree (exactly one parentless root enforced on active trees)
        Index(
            "uq_hierarchy_nodes_one_root_per_tree",
            "tree_id",
            unique=True,
            postgresql_where=text("parent_node_id IS NULL"),
        ),
        # Unique materialized path per tree
        Index(
            "ix_hierarchy_nodes_tree_path",
            "tree_id",
            "path_codes",
            unique=True,
        ),
        # Sibling code lookup index
        Index(
            "ix_hierarchy_nodes_tree_parent_code",
            "tree_id",
            "parent_node_id",
            "node_code",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    tree_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("hierarchy_trees.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    level_definition_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("hierarchy_level_definitions.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    parent_node_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        nullable=True,
        index=True,
    )
    node_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        index=True,
    )
    node_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    # Derived cache field: dot-delimited path of node_codes from root down to this node (e.g., ROOT.ZONE-A.BIN-01)
    path_codes: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
        index=True,
    )
    # Derived cache field: 1-indexed depth from root (root = 1, root's child = 2, max = 20)
    depth: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default="1",
    )
    is_stockable: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    mode_of_scanning: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )
    environmental_type: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )
    custom_fields: Mapped[dict[str, Any] | None] = mapped_column(
        JSONB,
        nullable=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    tree: Mapped[HierarchyTree] = relationship(
        "HierarchyTree",
        back_populates="nodes",
    )
    level_definition: Mapped[HierarchyLevelDefinition] = relationship(
        "HierarchyLevelDefinition",
    )
    parent_node: Mapped[HierarchyNode | None] = relationship(
        "HierarchyNode",
        remote_side=[id],
        foreign_keys=[parent_node_id],
        back_populates="child_nodes",
    )
    child_nodes: Mapped[list[HierarchyNode]] = relationship(
        "HierarchyNode",
        foreign_keys=[parent_node_id],
        back_populates="parent_node",
    )
