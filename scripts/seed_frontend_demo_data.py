#!/usr/bin/env python3
"""Seed demo accounts and warehouse data for the React frontend.

Run from the project root::

    ./engin/bin/python scripts/seed_frontend_demo_data.py

This script is idempotent for the demo identities it manages. It creates:

- a dedicated admin login for the admin panel
- a dedicated normal warehouse user login for the workspace
- a warehouse operator role with ``warehouse_ops.*`` permissions
- warehouse demo transactions by reusing ``seed_warehouse_demo_data.py``
  (materials, posted goods receipts, warehouse stock, and issue/return masters)
"""

from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

_SCRIPTS_ROOT = Path(__file__).resolve().parent
_BACKEND_ROOT = _SCRIPTS_ROOT.parents[0] / "backend"
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))
if str(_SCRIPTS_ROOT) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_ROOT))

import db.models  # noqa: F401
from core.password_policy import PasswordPolicyError, validate_password
from core.security import hash_password
from db.session import SessionLocal
from modules.platform.org_units.model import OrgUnit
from modules.platform.permissions.model import Permission
from modules.platform.roles.model import Role
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.rbac_association import user_org_unit
from modules.rbac_sync import sync_all_modules_to_db
from seed_warehouse_demo_data import seed_warehouse_demo


TAKEDA_PLANT_CODE = "TAKEDA"
DEFAULT_PASSWORD = "ChangeMe@123"
DEMO_WAREHOUSE_CODE = "WMSD-WH1"


@dataclass(frozen=True, slots=True)
class DemoUserSpec:
    email: str
    username: str
    phone: str
    full_name: str
    is_superuser: bool
    role_name: str | None


DEMO_USERS: tuple[DemoUserSpec, ...] = (
    DemoUserSpec(
        email="wms.admin@demo.com",
        username="wmsadmin",
        phone="+15553100001",
        full_name="WMS Demo Admin",
        is_superuser=True,
        role_name="WMS Admin",
    ),
    DemoUserSpec(
        email="operator@demo.com",
        username="wmsoperator",
        phone="+15553100002",
        full_name="WMS Demo Operator",
        is_superuser=False,
        role_name="WMS Warehouse Operator",
    ),
    DemoUserSpec(
        email="supervisor@demo.com",
        username="wmssupervisor",
        phone="+15553100003",
        full_name="WMS Demo Supervisor",
        is_superuser=False,
        role_name="WMS Warehouse Supervisor",
    ),
    DemoUserSpec(
        email="viewer@demo.com",
        username="wmsviewer",
        phone="+15553100004",
        full_name="WMS Demo Viewer",
        is_superuser=False,
        role_name="WMS Warehouse Viewer",
    ),
    DemoUserSpec(
        email="auditor@demo.com",
        username="wmsauditor",
        phone="+15553100005",
        full_name="WMS Inventory Auditor",
        is_superuser=False,
        role_name="WMS Inventory Auditor",
    ),
    DemoUserSpec(
        email="plantmgr@demo.com",
        username="wmsplantmgr",
        phone="+15553100006",
        full_name="WMS Plant Manager",
        is_superuser=False,
        role_name="WMS Plant Manager",
    ),
    DemoUserSpec(
        email="fullaccess@demo.com",
        username="fullaccess",
        phone="+15559999001",
        full_name="Full Access User",
        is_superuser=True,
        role_name="WMS Full Access",
    ),
)

FULL_ACCESS_ROLE_NAME = "WMS Full Access"

FULL_WAREHOUSE_PERMISSION_CODES: tuple[str, ...] = (
    "warehouse_ops.inventory.view",
    "warehouse_ops.inventory.export",
    "warehouse_ops.materials.view",
    "warehouse_ops.materials.create",
    "warehouse_ops.materials.update",
    "warehouse_ops.storage_units.view",
    "warehouse_ops.labels.view",
    "warehouse_ops.labels.print",
    "warehouse_ops.labels.reprint",
    "warehouse_ops.tasks.view",
    "warehouse_ops.tasks.scan",
    "warehouse_ops.tasks.confirm",
    "warehouse_ops.physical_inventory.view",
    "warehouse_ops.physical_inventory.count",
    "warehouse_ops.physical_inventory.verify",
)

ROLE_PERMISSION_CODES: dict[str, tuple[str, ...]] = {
    "WMS Warehouse Supervisor": FULL_WAREHOUSE_PERMISSION_CODES,
    "WMS Warehouse Operator": (
        "warehouse_ops.inventory.view",
        "warehouse_ops.materials.view",
        "warehouse_ops.materials.create",
        "warehouse_ops.storage_units.view",
        "warehouse_ops.labels.view",
        "warehouse_ops.labels.print",
        "warehouse_ops.labels.reprint",
        "warehouse_ops.tasks.view",
        "warehouse_ops.tasks.scan",
        "warehouse_ops.tasks.confirm",
        "warehouse_ops.physical_inventory.view",
        "warehouse_ops.physical_inventory.count",
    ),
    "WMS Warehouse Viewer": (
        "warehouse_ops.inventory.view",
        "warehouse_ops.materials.view",
        "warehouse_ops.labels.view",
        "warehouse_ops.tasks.view",
        "warehouse_ops.physical_inventory.view",
    ),
    "WMS Inventory Auditor": (
        "warehouse_ops.inventory.view",
        "warehouse_ops.physical_inventory.view",
        "warehouse_ops.physical_inventory.count",
        "warehouse_ops.physical_inventory.verify",
    ),
    "WMS Plant Manager": FULL_WAREHOUSE_PERMISSION_CODES,
}


def _ensure_plant(db: Session, code: str, name: str) -> OrgUnit:
    plant = db.scalar(select(OrgUnit).where(OrgUnit.type == "PLANT", OrgUnit.code == code))
    if plant is not None:
        if plant.name != name:
            plant.name = name
        return plant

    plant = OrgUnit(name=name, code=code, type="PLANT", parent_id=None)
    db.add(plant)
    db.flush()
    return plant


def _permissions_by_prefix(db: Session, prefixes: tuple[str, ...]) -> list[Permission]:
    rows = db.scalars(select(Permission).order_by(Permission.code.asc())).all()
    return [row for row in rows if row.code.startswith(prefixes)]


def _all_permissions(db: Session) -> list[Permission]:
    return db.scalars(select(Permission).order_by(Permission.code.asc())).all()


def _permissions_by_exact_code(db: Session, codes: tuple[str, ...]) -> list[Permission]:
    code_set = set(codes)
    return db.scalars(select(Permission).where(Permission.code.in_(code_set)).order_by(Permission.code.asc())).all()


def _ensure_role(
    db: Session,
    *,
    name: str,
    description: str,
    permissions: list[Permission],
    plant: OrgUnit,
) -> tuple[Role, str]:
    role = db.scalar(select(Role).where(Role.name == name))
    status = "updated"

    if role is None:
        role = Role(name=name, description=description)
        db.add(role)
        db.flush()
        status = "created"
    else:
        if role.description != description:
            role.description = description

    role.permissions.clear()
    for permission in permissions:
        role.permissions.append(permission)

    role.org_units.clear()
    role.org_units.append(plant)
    db.flush()
    return role, status


def _upsert_user(
    db: Session,
    *,
    spec: DemoUserSpec,
    password: str,
    plant: OrgUnit,
    role: Role | None,
) -> tuple[User, str]:
    now = datetime.now(timezone.utc)
    existing = db.scalar(select(User).where(User.email == spec.email))
    status = "updated"

    if existing is None:
        existing = User(
            full_name=spec.full_name,
            username=spec.username,
            email=spec.email,
            phone=spec.phone,
            hashed_password=hash_password(password),
            password_changed_at=now,
            is_active=True,
            is_superuser=spec.is_superuser,
        )
        db.add(existing)
        db.flush()
        status = "created"
    else:
        existing.full_name = spec.full_name
        existing.username = spec.username
        existing.phone = spec.phone
        existing.hashed_password = hash_password(password)
        existing.password_changed_at = now
        existing.is_active = True
        existing.is_superuser = spec.is_superuser

    existing.roles.clear()
    if role is not None:
        existing.roles.append(role)

    db.execute(delete(user_org_unit).where(user_org_unit.c.user_id == existing.id))
    db.execute(user_org_unit.insert().values(user_id=existing.id, org_unit_id=plant.id))
    db.flush()
    return existing, status


def _repair_users_without_roles(
    db: Session,
    *,
    plant: OrgUnit,
    role: Role,
    managed_emails: set[str],
) -> list[dict[str, object]]:
    """Assign the full-access role to non-demo users that have no role yet."""
    repaired: list[dict[str, object]] = []
    users = db.scalars(select(User).order_by(User.id.asc())).all()
    for user in users:
        if user.email in managed_emails:
            continue
        if user.roles:
            continue

        user.roles.append(role)
        if not user.org_units:
            db.execute(user_org_unit.insert().values(user_id=user.id, org_unit_id=plant.id))
        repaired.append({"email": user.email, "role": role.name})
        db.flush()

    if repaired:
        db.commit()
    return repaired


def seed_demo_accounts(db: Session, *, password: str) -> dict[str, object]:
    validate_password(password)

    sync_summary = sync_all_modules_to_db(db)
    plant = _ensure_plant(db, TAKEDA_PLANT_CODE, "Takeda")

    warehouse_permissions = _permissions_by_prefix(db, ("warehouse_ops.",))
    admin_permissions = _permissions_by_prefix(
        db,
        (
            "users.",
            "roles.",
            "permissions.",
            "settings.",
            "org_units.",
            "warehouse.",
            "storage_location.",
            "storage_type.",
            "bin.",
            "features.",
        ),
    )
    admin_permissions.extend(
        permission
        for permission in _permissions_by_exact_code(db, ("auth_policy.view", "auth_policy.update"))
        if permission not in admin_permissions
    )
    admin_permissions.extend(
        permission
        for permission in warehouse_permissions
        if permission not in admin_permissions
    )

    all_permissions = _all_permissions(db)

    admin_role, admin_role_status = _ensure_role(
        db,
        name="WMS Admin",
        description="Demo admin role for the React admin portal.",
        permissions=admin_permissions,
        plant=plant,
    )
    full_access_role, full_access_role_status = _ensure_role(
        db,
        name=FULL_ACCESS_ROLE_NAME,
        description="Full application access across admin portal and warehouse workspace.",
        permissions=all_permissions,
        plant=plant,
    )
    warehouse_permission_lookup = {permission.code: permission for permission in warehouse_permissions}
    role_results: list[dict[str, object]] = [
        {
            "name": admin_role.name,
            "status": admin_role_status,
            "permission_count": len(admin_permissions),
        },
        {
            "name": full_access_role.name,
            "status": full_access_role_status,
            "permission_count": len(all_permissions),
        },
    ]

    role_by_name = {admin_role.name: admin_role, full_access_role.name: full_access_role}
    for role_name, codes in ROLE_PERMISSION_CODES.items():
        role_permissions = [
            warehouse_permission_lookup[code]
            for code in codes
            if code in warehouse_permission_lookup
        ]
        role, role_status = _ensure_role(
            db,
            name=role_name,
            description=f"Demo role for {role_name.removeprefix('WMS ')} access in the React workspace.",
            permissions=role_permissions,
            plant=plant,
        )
        role_by_name[role.name] = role
        role_results.append(
            {
                "name": role.name,
                "status": role_status,
                "permission_count": len(role_permissions),
            }
        )

    db.commit()

    repaired_users = _repair_users_without_roles(
        db,
        plant=plant,
        role=full_access_role,
        managed_emails={spec.email for spec in DEMO_USERS},
    )

    user_results: list[dict[str, object]] = []
    for spec in DEMO_USERS:
        user, user_status = _upsert_user(
            db,
            spec=spec,
            password=password,
            plant=plant,
            role=role_by_name.get(spec.role_name) if spec.role_name else None,
        )
        db.commit()
        user_results.append(
            {
                "email": user.email,
                "username": user.username,
                "status": user_status,
                "is_superuser": user.is_superuser,
                "role": spec.role_name,
            }
        )

    return {
        "permission_sync": sync_summary,
        "plant": {"id": plant.id, "code": plant.code, "name": plant.name},
        "roles": role_results,
        "users": user_results,
        "repaired_users": repaired_users,
        "password": password,
    }


def has_existing_demo_warehouse_data(db: Session) -> bool:
    return db.scalar(
        select(Warehouse.id).where(Warehouse.warehouse_code == DEMO_WAREHOUSE_CODE)
    ) is not None


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed demo data for the React WMS frontend.")
    parser.add_argument(
        "--password",
        default=DEFAULT_PASSWORD,
        help=f"Plain password for demo users (default: {DEFAULT_PASSWORD!r}).",
    )
    parser.add_argument(
        "--accounts-only",
        action="store_true",
        help="Seed only demo users/roles and skip warehouse transaction data.",
    )
    parser.add_argument(
        "--reset-warehouse",
        action="store_true",
        help="Purge and reseed WMS demo warehouse data even if it already exists.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        try:
            account_summary = seed_demo_accounts(db, password=args.password)
        except PasswordPolicyError as exc:
            print(f"error: password policy: {exc.error}", file=sys.stderr)
            return 2

        print("Demo accounts seeded:")
        print(f"  plant: {account_summary['plant']['code']} ({account_summary['plant']['name']})")
        for role in account_summary["roles"]:
            print(
                f"  role: {role['name']} [{role['status']}] "
                f"permissions={role['permission_count']}"
            )
        for user in account_summary["users"]:
            print(
                f"  user: {user['email']} [{user['status']}] "
                f"username={user['username']} superuser={user['is_superuser']} role={user['role']}"
            )
        repaired_users = account_summary.get("repaired_users")
        if isinstance(repaired_users, list) and repaired_users:
            print("  repaired users without roles:")
            for user in repaired_users:
                print(f"    {user['email']} -> {user['role']}")
        print(f"  password: {account_summary['password']}")

        if args.accounts_only:
            return 0

        if not args.reset_warehouse and has_existing_demo_warehouse_data(db):
            print()
            print("Warehouse demo data already exists; skipping reset to preserve storage locations, types, and bins.")
            print("Run again with --reset-warehouse to purge and reseed the WMS demo warehouse data.")
            return 0

        warehouse_summary = seed_warehouse_demo(db)
        print()
        print("Warehouse demo data seeded:")
        for key, value in warehouse_summary.items():
            if key == "references":
                continue
            print(f"  {key}: {value}")

        references = warehouse_summary.get("references")
        if isinstance(references, dict):
            print()
            print("Key demo references:")
            print(f"  plant: {references['plant_code']}  warehouse: {references['warehouse_code']}")
            print(f"  goods receipts: {', '.join(references['goods_receipts'])}")
            print(f"  materials: {', '.join(references['material_codes'])}")
            notes = references.get("notes")
            if isinstance(notes, list) and notes:
                print("  notes:")
                for note in notes:
                    print(f"    - {note}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
