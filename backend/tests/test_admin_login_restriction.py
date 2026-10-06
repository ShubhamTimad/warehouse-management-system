import pytest
from unittest.mock import MagicMock
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from core.permissions import user_has_admin_access
from modules.platform.auth.login_result import AdminAccessDeniedError, AdminLoginRequiredError
from modules.platform.auth.service import AuthService
from modules.platform.users.model import User
from modules.platform.roles.model import Role


def test_user_has_admin_access_superuser():
    db = MagicMock(spec=Session)
    user = User(
        id=1,
        full_name="Super Admin",
        username="superadmin",
        email="super@example.com",
        is_superuser=True,
        is_active=True,
    )
    assert user_has_admin_access(db, user) is True


def test_user_has_admin_access_admin_role():
    db = MagicMock(spec=Session)
    role = Role(id=1, name="System Admin")
    user = User(
        id=2,
        full_name="Admin User",
        username="adminuser",
        email="admin@example.com",
        is_superuser=False,
        is_active=True,
    )
    user.roles = [role]
    assert user_has_admin_access(db, user) is True


def test_user_has_admin_access_warehouse_user_denied():
    db = MagicMock(spec=Session)
    role = Role(id=2, name="Warehouse Operator")
    user = User(
        id=3,
        full_name="Warehouse Operator",
        username="operator",
        email="op@example.com",
        is_superuser=False,
        is_active=True,
    )
    user.roles = [role]
    # Mock permissions to only return warehouse operations
    db.execute.return_value.all.return_value = []
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr("core.permissions.get_flat_permission_codes_for_user", lambda d, uid: ["warehouse_ops.inventory.view"])
        assert user_has_admin_access(db, user) is False


def test_assert_login_portal_access_blocks_non_admin():
    db = MagicMock(spec=Session)
    auth_service = AuthService(db)
    user = User(
        id=4,
        full_name="Operator",
        username="op2",
        email="op2@example.com",
        is_superuser=False,
        is_active=True,
    )
    user.roles = []

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr("modules.platform.auth.service.user_has_admin_access", lambda d, u: False)
        with pytest.raises(AdminAccessDeniedError):
            auth_service.assert_login_portal_access(user, "admin")


def test_assert_login_portal_access_blocks_superuser_from_workspace():
    db = MagicMock(spec=Session)
    auth_service = AuthService(db)
    user = User(
        id=5,
        full_name="Super",
        username="super",
        email="super@example.com",
        is_superuser=True,
        is_active=True,
    )

    with pytest.raises(AdminLoginRequiredError):
        auth_service.assert_login_portal_access(user, "workspace")
