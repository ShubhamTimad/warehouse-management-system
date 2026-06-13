from __future__ import annotations

import uuid

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from db.base import Base
from modules.errors import ConflictError, NotFoundError
from modules.platform.org_units.model import OrgUnit
from modules.platform.permissions.model import Permission
from modules.platform.warehouse.model import Warehouse
from modules.platform.warehouse.schema import WarehouseCreate, WarehouseUpdate
from modules.platform.warehouse.service import InvalidWarehousePlantError, WarehouseService
from modules.rbac_sync import sync_all_modules_to_db


@pytest.fixture()
def db() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
    with SessionLocal() as session:
        yield session


def _org_unit(db: Session, *, code: str, org_type: str) -> OrgUnit:
    row = OrgUnit(name=code, code=code, type=org_type)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def test_create_warehouse_normalizes_code_and_uses_uuid(db: Session) -> None:
    plant = _org_unit(db, code="P001", org_type="PLANT")

    warehouse = WarehouseService(db).create_warehouse(
        WarehouseCreate(
            warehouse_code=" wh-01 ",
            warehouse_name=" Main Warehouse ",
            description=" Primary storage ",
            plant_id=plant.id,
        )
    )

    assert isinstance(warehouse.id, uuid.UUID)
    assert warehouse.warehouse_code == "WH-01"
    assert warehouse.warehouse_name == "Main Warehouse"
    assert warehouse.description == "Primary storage"
    assert warehouse.plant_id == plant.id
    assert warehouse.is_active is True


def test_create_warehouse_rejects_duplicate_code(db: Session) -> None:
    plant = _org_unit(db, code="P001", org_type="PLANT")
    svc = WarehouseService(db)
    payload = WarehouseCreate(
        warehouse_code="WH-01",
        warehouse_name="Warehouse One",
        plant_id=plant.id,
    )
    svc.create_warehouse(payload)

    with pytest.raises(ConflictError):
        svc.create_warehouse(
            WarehouseCreate(
                warehouse_code=" wh-01 ",
                warehouse_name="Duplicate",
                plant_id=plant.id,
            )
        )


def test_create_warehouse_requires_existing_plant_org_unit(db: Session) -> None:
    svc = WarehouseService(db)

    with pytest.raises(NotFoundError):
        svc.create_warehouse(
            WarehouseCreate(
                warehouse_code="WH-01",
                warehouse_name="Warehouse One",
                plant_id=999,
            )
        )


def test_create_warehouse_rejects_non_plant_org_unit(db: Session) -> None:
    company = _org_unit(db, code="C001", org_type="COMPANY")

    with pytest.raises(InvalidWarehousePlantError):
        WarehouseService(db).create_warehouse(
            WarehouseCreate(
                warehouse_code="WH-01",
                warehouse_name="Warehouse One",
                plant_id=company.id,
            )
        )


def test_update_list_activate_and_deactivate_warehouse(db: Session) -> None:
    plant_one = _org_unit(db, code="P001", org_type="PLANT")
    plant_two = _org_unit(db, code="P002", org_type="PLANT")
    svc = WarehouseService(db)
    warehouse = svc.create_warehouse(
        WarehouseCreate(
            warehouse_code="WH-01",
            warehouse_name="Warehouse One",
            plant_id=plant_one.id,
        )
    )

    updated = svc.update_warehouse(
        warehouse.id,
        WarehouseUpdate(
            warehouse_name="Warehouse Renamed",
            description="Updated",
            plant_id=plant_two.id,
        ),
    )
    assert updated.warehouse_code == "WH-01"
    assert updated.warehouse_name == "Warehouse Renamed"
    assert updated.plant_id == plant_two.id

    inactive = svc.deactivate_warehouse(warehouse.id)
    assert inactive.is_active is False
    items, total = svc.list_warehouses(plant_id=plant_two.id, is_active=False)
    assert total == 1
    assert [item.id for item in items] == [warehouse.id]

    active = svc.activate_warehouse(warehouse.id)
    assert active.is_active is True


def test_warehouse_permissions_are_registered_by_rbac_sync(db: Session) -> None:
    sync_all_modules_to_db(db)

    codes = set(
        db.scalars(
            select(Permission.code).where(Permission.code.like("warehouse.%"))
        ).all()
    )
    assert codes == {
        "warehouse.view",
        "warehouse.create",
        "warehouse.update",
        "warehouse.activate",
        "warehouse.deactivate",
    }


def test_get_missing_warehouse_raises_not_found(db: Session) -> None:
    with pytest.raises(NotFoundError):
        WarehouseService(db).get_warehouse(uuid.uuid4())


def test_warehouse_table_is_registered_on_metadata() -> None:
    assert Warehouse.__table__.name in Base.metadata.tables
