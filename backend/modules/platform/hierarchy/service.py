from __future__ import annotations

import uuid
from typing import Sequence

from fastapi import Depends
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.hierarchy.model import (
    HierarchyLevelDefinition,
    HierarchyNode,
    HierarchyProfile,
    HierarchyTree,
    ProfileLevelRule,
)
from modules.platform.hierarchy.schema import (
    HierarchyLevelDefinitionCreate,
    HierarchyLevelDefinitionUpdate,
    HierarchyNodeCreate,
    HierarchyNodeUpdate,
    HierarchyProfileCreate,
    HierarchyTreeCreate,
    ProfileLevelRuleCreate,
    SubtreeMoveRequest,
)

_LEVEL_CODE_UNIQUE_CONSTRAINTS: frozenset[str] = frozenset(
    {
        "hierarchy_level_definitions_level_code_key",
        "uq_hierarchy_level_definitions_level_code",
    }
)

_PROFILE_CODE_UNIQUE_CONSTRAINTS: frozenset[str] = frozenset(
    {
        "hierarchy_profiles_profile_code_key",
        "uq_hierarchy_profiles_profile_code",
        "uq_hierarchy_profile_code",
    }
)


def _extract_sqlstate(orig: object) -> str | None:
    """Extract PostgreSQL 5-character SQLSTATE error code across drivers (psycopg2, asyncpg, psycopg)."""
    pgcode = getattr(orig, "pgcode", None)
    if pgcode:
        return str(pgcode).strip()
    sqlstate = getattr(orig, "sqlstate", None)
    if sqlstate:
        return str(sqlstate).strip()
    diag = getattr(orig, "diag", None)
    if diag is not None:
        diag_sqlstate = getattr(diag, "sqlstate", None)
        if diag_sqlstate:
            return str(diag_sqlstate).strip()
    return None


class HierarchyService:
    """Service orchestrating configurable hierarchy masters, structural validation, and locking protocols."""

    def __init__(self, db: Session) -> None:
        self._db = db

    # ==========================================================================
    # 1. Hierarchy Level Definitions (Active Implementation)
    # ==========================================================================

    def _ensure_unique_level_code(
        self,
        level_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(HierarchyLevelDefinition.id).where(
            HierarchyLevelDefinition.level_code == level_code
        )
        if exclude_id is not None:
            stmt = stmt.where(HierarchyLevelDefinition.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                f"A hierarchy level definition with code '{level_code}' already exists."
            )

    def _is_duplicate_level_code_error(
        self,
        exc: IntegrityError,
        level_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> bool:
        """Determine whether an IntegrityError was caused by a duplicate level_code unique violation."""
        orig = getattr(exc, "orig", None)
        if orig is not None:
            # 1. PostgreSQL diagnostic inspection via driver attributes
            sqlstate = _extract_sqlstate(orig)
            if sqlstate is not None:
                # Must confirm 23505 (unique_violation)
                if sqlstate != "23505":
                    return False

                diag = getattr(orig, "diag", None)
                cname = (
                    getattr(diag, "constraint_name", None)
                    or getattr(orig, "constraint_name", None)
                    or ""
                ).lower()
                if cname:
                    return cname in _LEVEL_CODE_UNIQUE_CONSTRAINTS
                return False

        # 2. Narrowly scoped fallback for SQLite or driver error strings identifying table and column or named constraint
        exc_str = str(exc).lower()
        if "unique constraint failed: hierarchy_level_definitions.level_code" in exc_str:
            return True
        for cname in _LEVEL_CODE_UNIQUE_CONSTRAINTS:
            if (
                f'unique constraint "{cname}"' in exc_str
                or f"unique constraint '{cname}'" in exc_str
                or f"unique constraint {cname}" in exc_str
            ):
                return True

        return False

    def create_level_definition(
        self, data: HierarchyLevelDefinitionCreate
    ) -> HierarchyLevelDefinition:
        """Create a new physical hierarchy level type in the catalog."""
        normalized_code = data.level_code.strip().upper()
        self._ensure_unique_level_code(normalized_code)

        level = HierarchyLevelDefinition(
            level_code=normalized_code,
            level_name=data.level_name.strip(),
            description=data.description.strip() if data.description else None,
            can_hold_stock=data.can_hold_stock,
            default_mode_of_scanning=(
                data.default_mode_of_scanning.strip()
                if data.default_mode_of_scanning
                else None
            ),
            default_environmental_type=(
                data.default_environmental_type.strip()
                if data.default_environmental_type
                else None
            ),
            is_active=data.is_active,
        )
        self._db.add(level)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            if self._is_duplicate_level_code_error(exc, normalized_code):
                raise ConflictError(
                    f"A hierarchy level definition with code '{normalized_code}' already exists."
                ) from exc
            raise ConflictError(
                "Could not create hierarchy level definition due to a database constraint violation."
            ) from exc

        self._db.refresh(level)
        return level

    def get_level_definition(self, level_id: uuid.UUID) -> HierarchyLevelDefinition:
        """Retrieve a hierarchy level definition by primary key."""
        level = self._db.get(HierarchyLevelDefinition, level_id)
        if level is None:
            raise NotFoundError("HierarchyLevelDefinition", str(level_id))
        return level

    def get_level_definition_by_code(
        self, level_code: str
    ) -> HierarchyLevelDefinition | None:
        """Retrieve a hierarchy level definition by its unique code."""
        normalized_code = level_code.strip().upper()
        stmt = select(HierarchyLevelDefinition).where(
            HierarchyLevelDefinition.level_code == normalized_code
        )
        return self._db.scalar(stmt)

    def list_level_definitions(
        self,
        *,
        skip: int = 0,
        limit: int = 100,
        is_active: bool | None = None,
    ) -> tuple[list[HierarchyLevelDefinition], int]:
        """List level definitions with pagination and optional active-status filtering."""
        filters = []
        if is_active is not None:
            filters.append(HierarchyLevelDefinition.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(HierarchyLevelDefinition)
        list_stmt = select(HierarchyLevelDefinition)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                HierarchyLevelDefinition.created_at.desc(),
                HierarchyLevelDefinition.level_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        items = list(self._db.scalars(list_stmt).all())
        return items, total

    def update_level_definition(
        self,
        level_id: uuid.UUID,
        data: HierarchyLevelDefinitionUpdate,
    ) -> HierarchyLevelDefinition:
        """Partially update a level definition adhering to model_fields_set."""
        level = self.get_level_definition(level_id)
        fields = data.model_fields_set

        if "level_name" in fields and data.level_name is not None:
            level.level_name = data.level_name.strip()

        if "description" in fields:
            level.description = data.description.strip() if data.description else None

        if "can_hold_stock" in fields and data.can_hold_stock is not None:
            # If changing can_hold_stock from True to False, assert no stockable nodes exist using this level
            if level.can_hold_stock and not data.can_hold_stock:
                stockable_node_count = (
                    self._db.scalar(
                        select(func.count())
                        .select_from(HierarchyNode)
                        .where(
                            HierarchyNode.level_definition_id == level_id,
                            HierarchyNode.is_stockable.is_(True),
                        )
                    )
                    or 0
                )
                if stockable_node_count > 0:
                    raise ConflictError(
                        f"Cannot disable stock holding on level definition '{level.level_code}' "
                        f"because {stockable_node_count} stockable hierarchy node(s) currently use it."
                    )
            level.can_hold_stock = data.can_hold_stock

        if "default_mode_of_scanning" in fields:
            level.default_mode_of_scanning = (
                data.default_mode_of_scanning.strip()
                if data.default_mode_of_scanning
                else None
            )

        if "default_environmental_type" in fields:
            level.default_environmental_type = (
                data.default_environmental_type.strip()
                if data.default_environmental_type
                else None
            )

        if "is_active" in fields and data.is_active is not None:
            if level.is_active and not data.is_active:
                self._assert_can_deactivate_level(level)
            level.is_active = data.is_active

        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError(
                f"Could not update hierarchy level definition '{level.level_code}' due to a database constraint violation."
            ) from exc

        self._db.refresh(level)
        return level

    def deactivate_level_definition(
        self, level_id: uuid.UUID
    ) -> HierarchyLevelDefinition:
        """Safely deactivate a level definition after asserting it is not in use."""
        level = self.get_level_definition(level_id)
        if not level.is_active:
            return level

        self._assert_can_deactivate_level(level)
        level.is_active = False
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError(
                f"Could not deactivate hierarchy level definition '{level.level_code}' due to a database constraint violation."
            ) from exc

        self._db.refresh(level)
        return level

    def activate_level_definition(
        self, level_id: uuid.UUID
    ) -> HierarchyLevelDefinition:
        """Activate a previously deactivated level definition."""
        level = self.get_level_definition(level_id)
        if level.is_active:
            return level

        level.is_active = True
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError(
                f"Could not activate hierarchy level definition '{level.level_code}' due to a database constraint violation."
            ) from exc

        self._db.refresh(level)
        return level

    def _assert_can_deactivate_level(
        self, level: HierarchyLevelDefinition
    ) -> None:
        """Ensure a level definition is not in use by any hierarchy nodes or profile rules."""
        # 1. Assert no hierarchy nodes reference this level definition
        node_count = (
            self._db.scalar(
                select(func.count())
                .select_from(HierarchyNode)
                .where(HierarchyNode.level_definition_id == level.id)
            )
            or 0
        )
        if node_count > 0:
            raise ConflictError(
                f"Cannot deactivate level definition '{level.level_code}' "
                f"because it is currently assigned to {node_count} hierarchy node(s)."
            )

        # 2. Assert no profile rules reference this level definition
        rule_count = (
            self._db.scalar(
                select(func.count())
                .select_from(ProfileLevelRule)
                .where(
                    or_(
                        ProfileLevelRule.level_definition_id == level.id,
                        ProfileLevelRule.allowed_parent_level_id == level.id,
                    ),
                )
            )
            or 0
        )
        if rule_count > 0:
            raise ConflictError(
                f"Cannot deactivate level definition '{level.level_code}' "
                f"because it is in use by {rule_count} rule(s) in hierarchy profile(s)."
            )

    # ==========================================================================
    # 2. Hierarchy Profiles (Active Implementation)
    # ==========================================================================

    def _base_profile_query(self):
        return (
            select(HierarchyProfile)
            .options(
                selectinload(HierarchyProfile.rules).joinedload(
                    ProfileLevelRule.level_definition
                ),
                selectinload(HierarchyProfile.rules).joinedload(
                    ProfileLevelRule.allowed_parent_level
                ),
            )
        )

    def _ensure_unique_profile_code(
        self,
        profile_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(HierarchyProfile.id).where(
            HierarchyProfile.profile_code == profile_code
        )
        if exclude_id is not None:
            stmt = stmt.where(HierarchyProfile.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                f"A hierarchy profile with code '{profile_code}' already exists."
            )

    def _is_duplicate_profile_code_error(
        self,
        exc: IntegrityError,
        profile_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> bool:
        """Determine whether an IntegrityError was caused by a duplicate profile_code unique violation."""
        orig = getattr(exc, "orig", None)
        if orig is not None:
            # 1. PostgreSQL diagnostic inspection via driver attributes
            sqlstate = _extract_sqlstate(orig)
            if sqlstate is not None:
                # Must confirm 23505 (unique_violation)
                if sqlstate != "23505":
                    return False

                diag = getattr(orig, "diag", None)
                cname = (
                    getattr(diag, "constraint_name", None)
                    or getattr(orig, "constraint_name", None)
                    or ""
                ).lower()
                if cname:
                    return cname in _PROFILE_CODE_UNIQUE_CONSTRAINTS
                return False

        # 2. Narrowly scoped fallback for SQLite or driver error strings identifying table and column or named constraint
        exc_str = str(exc).lower()
        if "unique constraint failed: hierarchy_profiles.profile_code" in exc_str:
            return True
        for cname in _PROFILE_CODE_UNIQUE_CONSTRAINTS:
            if (
                f'unique constraint "{cname}"' in exc_str
                or f"unique constraint '{cname}'" in exc_str
                or f"unique constraint {cname}" in exc_str
            ):
                return True

        return False

    def _validate_profile_rules(
        self,
        profile_code: str,
        rules_data: list[ProfileLevelRuleCreate],
    ) -> None:
        """Validate topological and referential consistency of profile level rules before persistence."""
        if not rules_data:
            raise ConflictError(
                f"Hierarchy profile '{profile_code}' must declare at least one root level rule "
                f"(allowed_parent_level_id is None)."
            )

        # 1. Check for duplicate (level_definition_id, allowed_parent_level_id) within payload
        seen_rules: set[tuple[uuid.UUID, uuid.UUID | None]] = set()
        has_root_rule = False

        for rule in rules_data:
            rule_key = (rule.level_definition_id, rule.allowed_parent_level_id)
            if rule_key in seen_rules:
                raise ConflictError(
                    f"Duplicate profile rule detected for level definition '{rule.level_definition_id}' "
                    f"with parent '{rule.allowed_parent_level_id}'."
                )
            seen_rules.add(rule_key)

            if rule.allowed_parent_level_id is None:
                has_root_rule = True
            elif rule.level_definition_id == rule.allowed_parent_level_id:
                raise ConflictError(
                    f"Level definition '{rule.level_definition_id}' cannot be its own allowed parent."
                )

        # 2. Must declare at least one root-eligible level rule (allowed_parent_level_id is None)
        if not has_root_rule:
            raise ConflictError(
                f"Hierarchy profile '{profile_code}' must declare at least one root level rule "
                f"(allowed_parent_level_id is None)."
            )

        # 3. Collect and verify all referenced level definitions exist and are active
        referenced_ids: set[uuid.UUID] = {
            r.level_definition_id for r in rules_data
        } | {
            r.allowed_parent_level_id
            for r in rules_data
            if r.allowed_parent_level_id is not None
        }

        stmt = select(HierarchyLevelDefinition).where(
            HierarchyLevelDefinition.id.in_(referenced_ids)
        )
        levels_map = {l.id: l for l in self._db.scalars(stmt).all()}

        missing_ids = referenced_ids - set(levels_map.keys())
        if missing_ids:
            first_missing = next(iter(missing_ids))
            raise NotFoundError("HierarchyLevelDefinition", str(first_missing))

        for lid in referenced_ids:
            level_def = levels_map[lid]
            if not level_def.is_active:
                raise ConflictError(
                    f"Hierarchy level definition '{level_def.level_code}' cannot be used in a profile "
                    f"because it is inactive."
                )

        # 4. Any declared parent level must also be declared as an allowed level definition in the profile
        declared_level_ids = {r.level_definition_id for r in rules_data}
        for rule in rules_data:
            if (
                rule.allowed_parent_level_id is not None
                and rule.allowed_parent_level_id not in declared_level_ids
            ):
                parent_code = levels_map[rule.allowed_parent_level_id].level_code
                raise ConflictError(
                    f"Parent level definition '{parent_code}' must also be declared as an allowed level "
                    f"in profile '{profile_code}'."
                )

    def create_profile(self, data: HierarchyProfileCreate) -> HierarchyProfile:
        """Create a structural hierarchy profile along with its initial level rules atomically."""
        normalized_code = data.profile_code.strip().upper()
        self._ensure_unique_profile_code(normalized_code)

        # Validate rule consistency prior to persisting profile
        self._validate_profile_rules(normalized_code, data.rules)

        profile = HierarchyProfile(
            profile_code=normalized_code,
            profile_name=data.profile_name.strip(),
            description=data.description.strip() if data.description else None,
            is_active=data.is_active,
        )

        for rule_data in data.rules:
            rule = ProfileLevelRule(
                level_definition_id=rule_data.level_definition_id,
                allowed_parent_level_id=rule_data.allowed_parent_level_id,
                depth_order=rule_data.depth_order,
                is_mandatory=rule_data.is_mandatory,
                is_transfer_boundary=rule_data.is_transfer_boundary,
            )
            profile.rules.append(rule)

        self._db.add(profile)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            if self._is_duplicate_profile_code_error(exc, normalized_code):
                raise ConflictError(
                    f"A hierarchy profile with code '{normalized_code}' already exists."
                ) from exc
            exc_str = str(exc).lower()
            if (
                "uq_profile_level_parent_rule" in exc_str
                or "uq_profile_level_root_rule" in exc_str
            ):
                raise ConflictError(
                    f"Could not create profile '{normalized_code}' due to duplicate profile level rules."
                ) from exc
            raise ConflictError(
                "Could not create hierarchy profile due to a database constraint violation."
            ) from exc

        return self.get_profile(profile.id)

    def get_profile(self, profile_id: uuid.UUID) -> HierarchyProfile:
        """Retrieve a hierarchy profile by primary key with its ordered rules and level definitions."""
        stmt = self._base_profile_query().where(HierarchyProfile.id == profile_id)
        profile = self._db.scalar(stmt)
        if profile is None:
            raise NotFoundError("HierarchyProfile", str(profile_id))
        return profile

    def get_profile_by_code(self, profile_code: str) -> HierarchyProfile | None:
        """Retrieve a hierarchy profile by its unique code with its ordered rules."""
        normalized_code = profile_code.strip().upper()
        stmt = self._base_profile_query().where(
            HierarchyProfile.profile_code == normalized_code
        )
        return self._db.scalar(stmt)

    def list_profiles(
        self,
        skip: int = 0,
        limit: int = 100,
        is_active: bool | None = None,
    ) -> tuple[list[HierarchyProfile], int]:
        """List hierarchy profiles with pagination and optional active-status filtering."""
        filters = []
        if is_active is not None:
            filters.append(HierarchyProfile.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(HierarchyProfile)
        list_stmt = self._base_profile_query()

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                HierarchyProfile.created_at.desc(),
                HierarchyProfile.profile_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        items = list(self._db.scalars(list_stmt).all())
        return items, total

    # ==========================================================================
    # 3. Hierarchy Trees (Phase 2 Placeholder Stubs)
    # ==========================================================================

    def create_tree(
        self, tree_data: HierarchyTreeCreate, root_node_data: HierarchyNodeCreate
    ) -> HierarchyTree:
        # TODO: Implement atomic tree + root node creation transaction
        raise NotImplementedError("Tree operations will be implemented in subsequent tasks.")

    def get_tree(self, tree_id: uuid.UUID) -> HierarchyTree:
        # TODO: Implement get tree
        raise NotImplementedError("Tree operations will be implemented in subsequent tasks.")

    def list_trees(
        self, skip: int = 0, limit: int = 100
    ) -> tuple[Sequence[HierarchyTree], int]:
        # TODO: Implement list trees
        raise NotImplementedError("Tree operations will be implemented in subsequent tasks.")

    def activate_tree(self, tree_id: uuid.UUID) -> HierarchyTree:
        # TODO: Implement tree activation protocol
        raise NotImplementedError("Tree operations will be implemented in subsequent tasks.")

    # ==========================================================================
    # 4. Hierarchy Nodes (Phase 2 Placeholder Stubs)
    # ==========================================================================

    def get_node(self, node_id: uuid.UUID) -> HierarchyNode:
        # TODO: Implement get node
        raise NotImplementedError("Node operations will be implemented in subsequent tasks.")

    def create_node(self, node_data: HierarchyNodeCreate) -> HierarchyNode:
        # TODO: Implement Concurrency Protocol C (Tree Lock Level 1 + Parent Lock Level 2)
        raise NotImplementedError("Node operations will be implemented in subsequent tasks.")

    def update_node(
        self, node_id: uuid.UUID, node_update: HierarchyNodeUpdate
    ) -> HierarchyNode:
        # TODO: Implement node update
        raise NotImplementedError("Node operations will be implemented in subsequent tasks.")

    def move_node(self, move_req: SubtreeMoveRequest) -> HierarchyNode:
        # TODO: Implement Concurrency Protocol D (Ordered UUID locks + recursive path update)
        raise NotImplementedError("Node operations will be implemented in subsequent tasks.")

    def deactivate_node(self, node_id: uuid.UUID) -> HierarchyNode:
        # TODO: Implement Concurrency Protocol E (Subtree lock + zero-stock assertion)
        raise NotImplementedError("Node operations will be implemented in subsequent tasks.")


def get_hierarchy_service(db: Session = Depends(get_db)) -> HierarchyService:
    """FastAPI dependency provider for HierarchyService."""
    return HierarchyService(db)
