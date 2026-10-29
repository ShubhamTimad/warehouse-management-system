from __future__ import annotations

import sys
import uuid
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from sqlalchemy.exc import IntegrityError

# Ensure backend root is on sys.path consistent with other tests
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules.errors import ConflictError, NotFoundError
from modules.platform.hierarchy.model import (
    HierarchyLevelDefinition,
    HierarchyNode,
    ProfileLevelRule,
)
from modules.platform.hierarchy.schema import (
    HierarchyLevelDefinitionCreate,
    HierarchyLevelDefinitionUpdate,
)
from modules.platform.hierarchy.service import HierarchyService


def _create_mock_service() -> tuple[HierarchyService, MagicMock]:
    mock_db = MagicMock()
    service = HierarchyService(mock_db)
    return service, mock_db


def test_create_level_definition_normalizes_code():
    service, mock_db = _create_mock_service()
    mock_db.scalar.return_value = None  # No duplicate exists

    req = HierarchyLevelDefinitionCreate(
        level_code="  bin_shelf-01  ",
        level_name="  Storage Shelf Bin  ",
        description="  A test bin description  ",
        can_hold_stock=True,
    )
    result = service.create_level_definition(req)

    assert result.level_code == "BIN_SHELF-01"
    assert result.level_name == "Storage Shelf Bin"
    assert result.description == "A test bin description"
    assert result.can_hold_stock is True
    assert result.is_active is True
    mock_db.add.assert_called_once()
    mock_db.commit.assert_called_once()
    mock_db.refresh.assert_called_once_with(result)


def test_create_level_definition_duplicate_pre_check():
    service, mock_db = _create_mock_service()
    mock_db.scalar.return_value = uuid.uuid4()  # Existing record found

    req = HierarchyLevelDefinitionCreate(
        level_code="ZONE",
        level_name="Warehouse Zone",
    )
    with pytest.raises(ConflictError) as exc_info:
        service.create_level_definition(req)

    assert "already exists" in str(exc_info.value)
    mock_db.add.assert_not_called()


def test_create_level_definition_disambiguates_integrity_errors():
    # Scenario A: Commit fails with duplicate level_code unique constraint
    service, mock_db = _create_mock_service()
    mock_db.scalar.side_effect = [
        None,  # Pre-check passes
        uuid.uuid4(),  # Verification after rollback confirms duplicate race
    ]
    mock_db.commit.side_effect = IntegrityError(
        "UNIQUE constraint failed: hierarchy_level_definitions.level_code",
        params=None,
        orig=Exception("duplicate key"),
    )

    req = HierarchyLevelDefinitionCreate(
        level_code="AISLE",
        level_name="Aisle Level",
    )
    with pytest.raises(ConflictError) as exc_info:
        service.create_level_definition(req)

    assert "with code 'AISLE' already exists" in str(exc_info.value)
    mock_db.rollback.assert_called_once()

    # Scenario B: Commit fails with unrelated constraint (e.g. check constraint)
    service_b, mock_db_b = _create_mock_service()
    mock_db_b.scalar.side_effect = [
        None,  # Pre-check passes
        None,  # Not a duplicate code
    ]
    mock_db_b.commit.side_effect = IntegrityError(
        "CHECK constraint failed: chk_some_unrelated_rule",
        params=None,
        orig=Exception("check constraint failed"),
    )

    with pytest.raises(ConflictError) as exc_info_b:
        service_b.create_level_definition(req)

    # Must NOT claim it is a duplicate level code
    assert "already exists" not in str(exc_info_b.value)
    assert "database constraint violation" in str(exc_info_b.value)
    mock_db_b.rollback.assert_called_once()


def test_get_level_definition_not_found():
    service, mock_db = _create_mock_service()
    mock_db.get.return_value = None

    missing_id = uuid.uuid4()
    with pytest.raises(NotFoundError) as exc_info:
        service.get_level_definition(missing_id)

    assert "HierarchyLevelDefinition" in str(exc_info.value)


def test_update_level_definition_partial_semantics():
    service, mock_db = _create_mock_service()
    level_id = uuid.uuid4()
    level = HierarchyLevelDefinition(
        id=level_id,
        level_code="RACK",
        level_name="Old Rack Name",
        description="Old Description",
        can_hold_stock=True,
        is_active=True,
    )
    mock_db.get.return_value = level

    # Only update description
    update_data = HierarchyLevelDefinitionUpdate(description="Updated Description")
    updated = service.update_level_definition(level_id, update_data)

    assert updated.level_name == "Old Rack Name"  # Unchanged
    assert updated.description == "Updated Description"
    mock_db.commit.assert_called_once()


def test_update_level_definition_stock_holding_guard():
    service, mock_db = _create_mock_service()
    level_id = uuid.uuid4()
    level = HierarchyLevelDefinition(
        id=level_id,
        level_code="BIN",
        level_name="Storage Bin",
        can_hold_stock=True,
        is_active=True,
    )
    mock_db.get.return_value = level
    mock_db.scalar.return_value = 3  # 3 stockable nodes currently use this level

    # Attempting to disable stock holding when stockable nodes exist must fail
    with pytest.raises(ConflictError) as exc_info:
        service.update_level_definition(
            level_id, HierarchyLevelDefinitionUpdate(can_hold_stock=False)
        )

    assert "Cannot disable stock holding" in str(exc_info.value)
    assert "3 stockable hierarchy node(s)" in str(exc_info.value)


def test_deactivate_level_definition_guards():
    service, mock_db = _create_mock_service()
    level_id = uuid.uuid4()
    level = HierarchyLevelDefinition(
        id=level_id,
        level_code="PALLET_SLOT",
        level_name="Pallet Slot",
        can_hold_stock=True,
        is_active=True,
    )
    mock_db.get.return_value = level

    # Guard 1: Blocked when referenced by nodes
    mock_db.scalar.return_value = 5  # 5 nodes
    with pytest.raises(ConflictError) as exc_info:
        service.deactivate_level_definition(level_id)

    assert "assigned to 5 hierarchy node(s)" in str(exc_info.value)

    # Guard 2: Blocked when referenced by profile rules
    mock_db.scalar.side_effect = [0, 2]  # 0 nodes, 2 profile rules
    with pytest.raises(ConflictError) as exc_info_rules:
        service.deactivate_level_definition(level_id)

    assert "in use by 2 rule(s) in hierarchy profile(s)" in str(exc_info_rules.value)

    # Success case: 0 nodes, 0 profile rules
    mock_db.scalar.side_effect = [0, 0]
    deactivated = service.deactivate_level_definition(level_id)

    assert deactivated.is_active is False
    mock_db.commit.assert_called()


def test_activation_and_deactivation_handle_commit_failures():
    service, mock_db = _create_mock_service()
    level_id = uuid.uuid4()
    level = HierarchyLevelDefinition(
        id=level_id,
        level_code="SLOT",
        level_name="Slot",
        is_active=True,
    )
    mock_db.get.return_value = level
    mock_db.scalar.side_effect = [0, 0]  # Allow deactivation checks
    mock_db.commit.side_effect = IntegrityError("Commit failed", params=None, orig=Exception())

    # Deactivation failure must rollback and raise ConflictError
    with pytest.raises(ConflictError) as exc_info:
        service.deactivate_level_definition(level_id)

    assert "Could not deactivate hierarchy level definition" in str(exc_info.value)
    mock_db.rollback.assert_called_once()

    # Activation failure must rollback and raise ConflictError
    level.is_active = False
    mock_db.rollback.reset_mock()
    mock_db.commit.side_effect = IntegrityError("Commit failed", params=None, orig=Exception())

    with pytest.raises(ConflictError) as exc_info_act:
        service.activate_level_definition(level_id)

    assert "Could not activate hierarchy level definition" in str(exc_info_act.value)
    mock_db.rollback.assert_called_once()
