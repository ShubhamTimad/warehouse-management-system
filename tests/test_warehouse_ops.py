from __future__ import annotations

from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from db.base import Base
from modules.errors import ConflictError
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.level.model import Level
from db.models import *

from modules.platform.aisle.model import Aisle

from modules.platform.station.model import Station
from modules.platform.rack.model import Rack

from modules.platform.roles.model import Role
from modules.platform.permissions.model import Permission
from modules.rbac_association import role_permission

from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MovementType,
    PhysicalInventoryDocument,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
)
from modules.warehouse.schema import (
    BinTransferExecuteRequest,
    MaterialCreateRequest,
    MaterialUpdateRequest,
    PhysicalInventoryDocumentCreateRequest,
    ReturnConfirmRequest,
    ReturnDocumentCreateRequest,
    StorageLocationTransferConfirmRequest,
    StorageLocationTransferCreateRequest,
    SupplierReturnCreateRequest,
    SupplierReturnDispatchRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService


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


def _user(db: Session, *, username: str) -> User:
    row = User(
        full_name=username.title(),
        username=username,
        email=f"{username}@example.com",
        phone=None,
        hashed_password="hashed",
        password_changed_at=datetime.now(UTC),
        is_superuser=False,
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _level_hierarchy(
    db: Session,
    *,
    storage_location: StorageLocation,
    code_suffix: str,
    level_code: str,
    level_name: str,
    is_active: bool = True,
) -> Level:
    station = Station(
        station_code=f"STN-{code_suffix}",
        station_name=f"Station {code_suffix}",
        storage_location_id=storage_location.id,
        is_active=is_active,
    )
    db.add(station)
    db.commit()
    db.refresh(station)

    aisle = Aisle(
        aisle_code=f"AIS-{code_suffix}",
        aisle_name=f"Aisle {code_suffix}",
        station_id=station.id,
        is_active=is_active,
    )
    db.add(aisle)
    db.commit()
    db.refresh(aisle)

    rack = Rack(
        rack_code=f"RCK-{code_suffix}",
        rack_name=f"Rack {code_suffix}",
        aisle_id=aisle.id,
        is_active=is_active,
    )
    db.add(rack)
    db.commit()
    db.refresh(rack)

    level = Level(
        level_code=level_code,
        level_name=level_name,
        rack_id=rack.id,
        is_active=is_active,
    )
    db.add(level)
    db.commit()
    db.refresh(level)
    return level


def _warehouse_tree(db: Session) -> tuple[OrgUnit, Warehouse, StorageLocation, Level, Bin, Bin]:
    plant = _org_unit(db, code="P001", org_type="PLANT")
    warehouse = Warehouse(
        warehouse_code="WH-01",
        warehouse_name="Main Warehouse",
        plant_id=plant.id,
        is_active=True,
    )
    db.add(warehouse)
    db.commit()
    db.refresh(warehouse)

    storage_location = StorageLocation(
        storage_location_code="SL-01",
        storage_location_name="Storage Location 01",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location)
    db.commit()
    db.refresh(storage_location)

    level = _level_hierarchy(
        db,
        storage_location=storage_location,
        code_suffix="01",
        level_code="LV-01",
        level_name="Level 01",
    )

    source_bin = Bin(
        bin_code="BIN-01",
        bin_name="Source Bin",
        level_id=level.id,
        is_active=True,
    )
    destination_bin = Bin(
        bin_code="BIN-02",
        bin_name="Destination Bin",
        level_id=level.id,
        is_active=True,
    )
    db.add_all([source_bin, destination_bin])
    db.commit()
    db.refresh(source_bin)
    db.refresh(destination_bin)
    return plant, warehouse, storage_location, level, source_bin, destination_bin


def _storage_branch(
    db: Session,
    *,
    warehouse: Warehouse,
    storage_location_code: str,
    level_code: str,
    primary_bin_code: str,
    secondary_bin_code: str,
) -> tuple[StorageLocation, Level, Bin, Bin]:
    storage_location = StorageLocation(
        storage_location_code=storage_location_code,
        storage_location_name=f"Storage Location {storage_location_code}",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location)
    db.commit()
    db.refresh(storage_location)

    level = _level_hierarchy(
        db,
        storage_location=storage_location,
        code_suffix=level_code,
        level_code=level_code,
        level_name=f"Level {level_code}",
    )

    primary_bin = Bin(
        bin_code=primary_bin_code,
        bin_name=f"Bin {primary_bin_code}",
        level_id=level.id,
        is_active=True,
    )
    secondary_bin = Bin(
        bin_code=secondary_bin_code,
        bin_name=f"Bin {secondary_bin_code}",
        level_id=level.id,
        is_active=True,
    )
    db.add_all([primary_bin, secondary_bin])
    db.commit()
    db.refresh(primary_bin)
    db.refresh(secondary_bin)
    return storage_location, level, primary_bin, secondary_bin


def _material(db: Session, *, code: str = "MAT-01") -> Material:
    row = Material(
        material_code=code,
        material_name=f"Material {code}",
        material_description="Test material",
        base_uom="EA",
        material_group="RM",
        is_batch_managed=False,
        is_serial_managed=False,
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _supplier(db: Session, *, code: str = "SUP-01") -> Supplier:
    row = Supplier(
        supplier_code=code,
        supplier_name=f"Supplier {code}",
        supplier_display=f"{code} - Supplier {code}",
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _movement_type(
    db: Session,
    *,
    code: str = "WMSD-122",
    name: str = "Return Movement",
    direction: str = "OUT",
    reference_type: str = "RETURN",
) -> MovementType:
    row = MovementType(
        movement_code=code,
        movement_name=name,
        direction=direction,
        reference_type=reference_type,
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def test_list_material_goods_receipt_history_returns_lines_for_material(db: Session) -> None:
    plant, warehouse, _storage_location, _level, source_bin, _destination_bin = _warehouse_tree(db)
    material = _material(db, code="MAT-GR-HIST-01")
    other_material = _material(db, code="MAT-GR-HIST-02")
    movement_type = _movement_type(
        db,
        code="WMSD-101",
        name="Goods Receipt",
        direction="IN",
        reference_type="GOODS_RECEIPT",
    )
    supplier = _supplier(db)

    goods_receipt = WarehouseDocument(
        document_no="GR-HIST-001",
        document_type="GOODS_RECEIPT",
        status="OPEN",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        posting_date=date.today(),
        document_date=date.today(),
        supplier_id=supplier.id,
        external_reference_no="PO-1001",
    )
    other_receipt = WarehouseDocument(
        document_no="GR-HIST-002",
        document_type="GOODS_RECEIPT",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        posting_date=date.today(),
        document_date=date.today(),
        supplier_id=supplier.id,
    )
    db.add_all([goods_receipt, other_receipt])
    db.commit()
    db.refresh(goods_receipt)
    db.refresh(other_receipt)

    target_line = WarehouseDocumentItem(
        document_id=goods_receipt.id,
        line_no=10,
        material_id=material.id,
        from_bin_id=source_bin.id,
        movement_type_id=movement_type.id,
        quantity=Decimal("12.000"),
        open_quantity=Decimal("12.000"),
        processed_quantity=Decimal("0.000"),
        uom="EA",
        status="OPEN",
        item_text="Target material line",
    )
    second_line = WarehouseDocumentItem(
        document_id=other_receipt.id,
        line_no=20,
        material_id=material.id,
        from_bin_id=source_bin.id,
        movement_type_id=movement_type.id,
        quantity=Decimal("5.000"),
        open_quantity=Decimal("0.000"),
        processed_quantity=Decimal("5.000"),
        uom="EA",
        status="COMPLETED",
    )
    other_line = WarehouseDocumentItem(
        document_id=other_receipt.id,
        line_no=10,
        material_id=other_material.id,
        from_bin_id=source_bin.id,
        movement_type_id=movement_type.id,
        quantity=Decimal("3.000"),
        open_quantity=Decimal("3.000"),
        processed_quantity=Decimal("0.000"),
        uom="EA",
        status="OPEN",
    )
    db.add_all([target_line, second_line, other_line])
    db.commit()

    svc = WarehouseOpsService(db)
    history = svc.list_material_goods_receipt_history("mat-gr-hist-01")

    assert len(history) == 2
    assert {line.document_no for line in history} == {"GR-HIST-001", "GR-HIST-002"}
    assert history[0].document_no == "GR-HIST-002"
    assert history[0].line_no == 20
    assert history[1].document_no == "GR-HIST-001"
    assert history[1].external_reference_no == "PO-1001"
    assert history[1].item_text == "Target material line"


def test_list_material_movement_history_categorizes_posted_transactions(db: Session) -> None:
    plant, warehouse, source_location, source_type, source_bin, destination_bin = _warehouse_tree(db)
    destination_location, destination_type, destination_bin_sl, _ = _storage_branch(
        db,
        warehouse=warehouse,
        storage_location_code="SL-MH-02",
        level_code="ST-MH-02",
        primary_bin_code="BIN-MH-03",
        secondary_bin_code="BIN-MH-04",
    )
    user = _user(db, username="movement-history-operator")
    material = _material(db, code="MAT-MH-01")
    other_material = _material(db, code="MAT-MH-02")
    transfer_movement = _movement_type(
        db,
        code="WMSD-311",
        name="Bin Transfer",
        direction="TRANSFER",
        reference_type="TRANSFER",
    )
    issue_movement = _movement_type(
        db,
        code="WMSD-201",
        name="Issue to Order",
        direction="OUT",
        reference_type="ISSUE",
    )
    return_movement = _movement_type(
        db,
        code="WMSD-122",
        name="Return Movement",
        direction="OUT",
        reference_type="RETURN",
    )

    issue_order_doc = WarehouseDocument(
        document_no="ISS-MH-0001",
        document_type="ISSUE_ORDER",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="WO-MH-0001",
    )
    issue_reservation_doc = WarehouseDocument(
        document_no="ISR-MH-0001",
        document_type="ISSUE_RESERVATION",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="RSV-MH-0001",
    )
    return_order_doc = WarehouseDocument(
        document_no="RET-MH-0001",
        document_type="RETURN_ORDER",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="WO-RET-MH-0001",
    )
    return_reservation_doc = WarehouseDocument(
        document_no="RSR-MH-0001",
        document_type="RETURN_RESERVATION",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="RSV-RET-MH-0001",
    )
    storage_location_doc = WarehouseDocument(
        document_no="SLT-MH-0001",
        document_type="STORAGE_LOCATION_TRANSFER",
        status="COMPLETED",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
    )
    db.add_all(
        [
            issue_order_doc,
            issue_reservation_doc,
            return_order_doc,
            return_reservation_doc,
            storage_location_doc,
        ]
    )
    db.commit()

    posted_at = datetime(2026, 1, 15, 10, 30, tzinfo=UTC)
    transactions = [
        InventoryTransaction(
            transaction_no="TXN-MH-BTR-01",
            movement_type_id=transfer_movement.id,
            transaction_type="BIN_TRANSFER_CONFIRM",
            reference_document_type="BIN_TRANSFER",
            reference_document_no="BTR-MH-0001",
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=source_bin.id,
            to_bin_id=destination_bin.id,
            material_id=material.id,
            quantity=Decimal("4"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-SLT-01",
            movement_type_id=transfer_movement.id,
            transaction_type="STORAGE_LOC_TRANSFER_CONFIRM",
            reference_document_type="STORAGE_LOCATION_TRANSFER",
            reference_document_no=storage_location_doc.document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=source_bin.id,
            to_bin_id=destination_bin_sl.id,
            material_id=material.id,
            quantity=Decimal("3"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-ISS-01",
            movement_type_id=issue_movement.id,
            transaction_type="PICK_CONFIRM",
            reference_document_type="ISSUE_ORDER",
            reference_document_no=issue_order_doc.document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=source_bin.id,
            material_id=material.id,
            quantity=Decimal("2"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-ISR-01",
            movement_type_id=issue_movement.id,
            transaction_type="PICK_CONFIRM",
            reference_document_type="ISSUE_RESERVATION",
            reference_document_no=issue_reservation_doc.document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=source_bin.id,
            material_id=material.id,
            quantity=Decimal("1"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-RET-01",
            movement_type_id=return_movement.id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_ORDER",
            reference_document_no=return_order_doc.document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            to_bin_id=destination_bin.id,
            material_id=material.id,
            quantity=Decimal("5"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-RSR-01",
            movement_type_id=return_movement.id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_RESERVATION",
            reference_document_no=return_reservation_doc.document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            to_bin_id=destination_bin.id,
            material_id=material.id,
            quantity=Decimal("6"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-OTHER-01",
            movement_type_id=transfer_movement.id,
            transaction_type="BIN_TRANSFER_CONFIRM",
            reference_document_type="BIN_TRANSFER",
            reference_document_no="BTR-MH-0002",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=source_bin.id,
            to_bin_id=destination_bin.id,
            material_id=other_material.id,
            quantity=Decimal("9"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
        InventoryTransaction(
            transaction_no="TXN-MH-OPEN-01",
            movement_type_id=transfer_movement.id,
            transaction_type="OPENING_STOCK",
            reference_document_type="SEED",
            reference_document_no="OPEN-MH-0001",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            to_bin_id=source_bin.id,
            material_id=material.id,
            quantity=Decimal("20"),
            uom="EA",
            posting_date=posted_at,
            performed_by=user.id,
            status="POSTED",
        ),
    ]
    db.add_all(transactions)
    db.commit()

    svc = WarehouseOpsService(db)
    history = svc.list_material_movement_history("mat-mh-01")

    assert len(history.bin_transfers) == 1
    assert history.bin_transfers[0].transaction_no == "TXN-MH-BTR-01"
    assert history.bin_transfers[0].from_bin_code == source_bin.bin_code
    assert history.bin_transfers[0].to_bin_code == destination_bin.bin_code

    assert len(history.storage_location_transfers) == 1
    assert history.storage_location_transfers[0].from_storage_location_code == source_location.storage_location_code
    assert history.storage_location_transfers[0].to_storage_location_code == destination_location.storage_location_code

    assert len(history.issue_orders) == 1
    assert history.issue_orders[0].master_type == "WAREHOUSE_ORDER"
    assert history.issue_orders[0].master_number == "WO-MH-0001"
    assert history.issue_orders[0].performed_by_username == user.username

    assert len(history.issue_reservations) == 1
    assert history.issue_reservations[0].master_type == "WAREHOUSE_RESERVATION"
    assert history.issue_reservations[0].master_number == "RSV-MH-0001"

    assert len(history.return_orders) == 1
    assert history.return_orders[0].master_number == "WO-RET-MH-0001"

    assert len(history.return_reservations) == 1
    assert history.return_reservations[0].master_number == "RSV-RET-MH-0001"


def test_ensure_default_movement_types_creates_missing_codes(db: Session) -> None:
    from modules.warehouse.reference_data import ensure_default_movement_types

    created = ensure_default_movement_types(db)
    assert created == 6

    created_again = ensure_default_movement_types(db)
    assert created_again == 0

    codes = set(
        db.scalars(
            select(MovementType.movement_code).where(
                MovementType.movement_code.in_(
                    ["WMSD-101", "WMSD-201", "WMSD-122", "WMSD-311", "WMSD-351", "WMSD-561"]
                )
            )
        ).all()
    )
    assert codes == {"WMSD-101", "WMSD-201", "WMSD-122", "WMSD-311", "WMSD-351", "WMSD-561"}


def test_create_material_creates_standalone_material(db: Session) -> None:
    svc = WarehouseOpsService(db)

    created = svc.create_material(
        MaterialCreateRequest(
            material_code="mat-standalone-01",
            material_name="Standalone Material",
            material_description="Created through material API",
            base_uom="ea",
            material_group="raw",
            is_batch_managed=True,
            is_serial_managed=False,
        )
    )

    assert created.material_code == "MAT-STANDALONE-01"
    assert created.material_name == "Standalone Material"
    assert created.base_uom == "EA"
    assert created.material_group == "RAW"
    assert created.is_batch_managed is True
    assert created.is_serial_managed is False

    stored = db.scalar(select(Material).where(Material.material_code == "MAT-STANDALONE-01"))
    assert stored is not None
    assert stored.material_name == "Standalone Material"


def test_create_material_rejects_duplicate_code(db: Session) -> None:
    _material(db, code="MAT-DUP-01")
    svc = WarehouseOpsService(db)

    with pytest.raises(ConflictError, match="MAT-DUP-01"):
        svc.create_material(
            MaterialCreateRequest(
                material_code="mat-dup-01",
                material_name="Duplicate Material",
                base_uom="ea",
            )
        )


def test_update_material_updates_existing_material(db: Session) -> None:
    _material(db, code="MAT-EDIT-01")
    svc = WarehouseOpsService(db)

    updated = svc.update_material(
        "mat-edit-01",
        MaterialUpdateRequest(
            material_name="Updated Material Name",
            material_description="Updated description",
            base_uom="unit",
            material_group="fg",
            is_batch_managed=False,
            is_serial_managed=True,
        ),
    )

    assert updated.material_code == "MAT-EDIT-01"
    assert updated.material_name == "Updated Material Name"
    assert updated.material_description == "Updated description"
    assert updated.base_uom == "UNIT"
    assert updated.material_group == "FG"
    assert updated.is_batch_managed is False
    assert updated.is_serial_managed is True

    stored = db.scalar(select(Material).where(Material.material_code == "MAT-EDIT-01"))
    assert stored is not None
    assert stored.material_name == "Updated Material Name"


def test_create_materials_creates_multiple_materials(db: Session) -> None:
    svc = WarehouseOpsService(db)

    created = svc.create_materials(
        [
            MaterialCreateRequest(
                material_code="mat-bulk-01",
                material_name="Bulk Material One",
                material_description="Created in batch",
                base_uom="ea",
                material_group="raw",
                is_batch_managed=False,
                is_serial_managed=False,
            ),
            MaterialCreateRequest(
                material_code="mat-bulk-02",
                material_name="Bulk Material Two",
                material_description="Created in batch",
                base_uom="ea",
                material_group="raw",
                is_batch_managed=True,
                is_serial_managed=False,
            ),
        ]
    )

    assert [material.material_code for material in created] == ["MAT-BULK-01", "MAT-BULK-02"]
    assert db.scalar(select(func.count()).select_from(Material)) == 2


def test_create_materials_rejects_duplicate_codes_in_request(db: Session) -> None:
    svc = WarehouseOpsService(db)

    with pytest.raises(ConflictError, match="MAT-BULK-DUP-01"):
        svc.create_materials(
            [
                MaterialCreateRequest(
                    material_code="mat-bulk-dup-01",
                    material_name="Bulk Material One",
                    base_uom="ea",
                ),
                MaterialCreateRequest(
                    material_code="mat-bulk-dup-01",
                    material_name="Bulk Material Duplicate",
                    base_uom="ea",
                ),
            ]
        )


def test_issue_candidates_create_pick_tasks_and_confirm_pick(db: Session) -> None:
    plant, warehouse, storage_location, level, source_bin, _ = _warehouse_tree(db)
    user = _user(db, username="operator")
    material = _material(db)

    quant = InventoryQuant(
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        storage_location_id=storage_location.id,
        bin_id=source_bin.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        supplier_id=None,
        available_qty=Decimal("10"),
        allocated_qty=Decimal("0"),
        blocked_qty=Decimal("0"),
        uom="EA",
    )
    document = WarehouseDocument(
        document_no="ISS-0001",
        document_type="ISSUE_ORDER",
        status="OPEN",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        source_system="INTERNAL",
    )
    db.add_all([quant, document])
    db.commit()
    db.refresh(quant)
    db.refresh(document)

    item = WarehouseDocumentItem(
        document_id=document.id,
        line_no=1,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        from_bin_id=None,
        to_bin_id=None,
        from_plant_id=None,
        to_plant_id=None,
        quantity=Decimal("4"),
        open_quantity=Decimal("4"),
        processed_quantity=Decimal("0"),
        uom="EA",
        movement_type_id=None,
        external_item_ref="RES-0001/0001",
        item_text="Issue line",
        status="OPEN",
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    svc = WarehouseOpsService(db)

    candidates = svc.list_issue_candidates(document.id)
    assert len(candidates) == 1
    assert candidates[0].document_item_id == item.id
    assert candidates[0].quant_id == quant.id
    assert candidates[0].available_qty == Decimal("10")
    assert candidates[0].remaining_qty == Decimal("4")

    tasks = svc.create_issue_tasks(
        document.id,
        assigned_to_user_id=user.id,
        priority="HIGH",
    )
    assert len(tasks) == 1
    assert tasks[0].task_type == "PICK"
    assert tasks[0].planned_qty == Decimal("4")

    confirmed_task = svc.confirm_pick_task(
        task_id=tasks[0].id,
        source_bin_id=source_bin.id,
        storage_unit_id=None,
        confirmed_qty=Decimal("4"),
        actor_user_id=user.id,
    )
    assert confirmed_task.status == "COMPLETED"
    assert confirmed_task.confirmed_qty == Decimal("4")

    updated_quant = db.get(InventoryQuant, quant.id)
    updated_document = db.get(WarehouseDocument, document.id)
    updated_item = db.get(WarehouseDocumentItem, item.id)

    assert updated_quant is not None
    assert Decimal(updated_quant.available_qty) == Decimal("6")
    assert updated_document is not None
    assert updated_document.status == "COMPLETED"
    assert updated_item is not None
    assert updated_item.status == "COMPLETED"
    assert Decimal(updated_item.processed_quantity) == Decimal("4")

    transaction_count = db.scalar(select(func.count(InventoryTransaction.id)))
    assert transaction_count == 1


def test_create_and_generate_physical_inventory_document_items(db: Session) -> None:
    plant, warehouse, storage_location, level, source_bin, _ = _warehouse_tree(db)
    user = _user(db, username="counter")
    material = _material(db, code="MAT-02")

    quant = InventoryQuant(
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        storage_location_id=storage_location.id,
        bin_id=source_bin.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        supplier_id=None,
        available_qty=Decimal("10"),
        allocated_qty=Decimal("1"),
        blocked_qty=Decimal("1"),
        uom="EA",
    )
    db.add(quant)
    db.commit()
    db.refresh(quant)

    svc = WarehouseOpsService(db)
    document = svc.create_physical_inventory_document(
        PhysicalInventoryDocumentCreateRequest(
            pi_no="pi-0001",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
        ),
        actor_user_id=user.id,
    )

    assert document.pi_no == "PI-0001"
    assert document.item_count == 0

    items = svc.generate_physical_inventory_items(document.id)
    assert len(items) == 1
    assert items[0].bin_id == source_bin.id
    assert items[0].material_id == material.id
    assert items[0].book_qty == Decimal("12")
    assert items[0].count_status == "OPEN"

    listed_documents = svc.list_physical_inventory_documents(plant_id=plant.id)
    assert len(listed_documents) == 1
    assert listed_documents[0].id == document.id
    assert listed_documents[0].item_count == 1

    stored_document = db.scalar(
        select(PhysicalInventoryDocument).where(
            PhysicalInventoryDocument.id == document.id
        )
    )
    assert stored_document is not None
    assert stored_document.created_by_user_id == user.id


def test_create_and_confirm_return_order_updates_destination_inventory(db: Session) -> None:
    plant, warehouse, _, _, _, destination_bin = _warehouse_tree(db)
    user = _user(db, username="returns-operator")
    material = _material(db, code="MAT-RET")
    _movement_type(db)

    svc = WarehouseOpsService(db)
    created = svc.create_return_document(
        ReturnDocumentCreateRequest(
            document_no="ret-0001",
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            items=[
                {
                    "material_code": material.material_code,
                    "quantity": "3",
                    "uom": "EA",
                    "to_bin_code": destination_bin.bin_code,
                    "item_text": "Return against order",
                }
            ],
        ),
        document_type="RETURN_ORDER",
        actor_user_id=user.id,
    )

    assert created.document_no == "RET-0001"
    assert created.document_type == "RETURN_ORDER"
    assert created.status == "OPEN"

    item = db.scalar(
        select(WarehouseDocumentItem).where(WarehouseDocumentItem.document_id == created.id)
    )
    assert item is not None

    confirmed = svc.confirm_return_document(
        created.id,
        ReturnConfirmRequest(item_ids=[item.id], remarks="Returned to warehouse"),
        actor_user_id=user.id,
    )

    assert confirmed.status == "COMPLETED"

    updated_document = db.get(WarehouseDocument, created.id)
    updated_item = db.get(WarehouseDocumentItem, item.id)
    destination_quant = db.scalar(
        select(InventoryQuant).where(
            InventoryQuant.bin_id == destination_bin.id,
            InventoryQuant.material_id == material.id,
        )
    )

    assert updated_document is not None
    assert updated_document.status == "COMPLETED"
    assert updated_item is not None
    assert updated_item.status == "COMPLETED"
    assert Decimal(updated_item.processed_quantity) == Decimal("3")
    assert destination_quant is not None
    assert Decimal(destination_quant.available_qty) == Decimal("3")

    transaction_count = db.scalar(select(func.count(InventoryTransaction.id)))
    assert transaction_count == 1


def test_create_and_confirm_storage_location_transfer_moves_inventory(db: Session) -> None:
    plant, warehouse, source_location, source_type, source_bin, _ = _warehouse_tree(db)
    destination_location, destination_type, destination_bin, _ = _storage_branch(
        db,
        warehouse=warehouse,
        storage_location_code="SL-02",
        level_code="ST-02",
        primary_bin_code="BIN-03",
        secondary_bin_code="BIN-04",
    )
    user = _user(db, username="sloc-transfer-operator")
    material = _material(db, code="MAT-SLT")
    _movement_type(
        db,
        code="WMSD-311",
        name="Bin Transfer",
        direction="TRANSFER",
        reference_type="TRANSFER",
    )

    source_quant = InventoryQuant(
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        storage_location_id=source_location.id,
        bin_id=source_bin.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        supplier_id=None,
        available_qty=Decimal("8"),
        allocated_qty=Decimal("0"),
        blocked_qty=Decimal("0"),
        uom="EA",
    )
    db.add(source_quant)
    db.commit()
    db.refresh(source_quant)

    svc = WarehouseOpsService(db)
    created = svc.create_storage_location_transfer_document(
        StorageLocationTransferCreateRequest(
            document_no="slt-0001",
            source_warehouse_code=warehouse.warehouse_code,
            source_storage_location_code=source_location.storage_location_code,
            destination_warehouse_code=warehouse.warehouse_code,
            destination_storage_location_code=destination_location.storage_location_code,
            items=[
                {
                    "material_code": material.material_code,
                    "quantity": "5",
                    "uom": "EA",
                    "from_bin_code": source_bin.bin_code,
                    "to_bin_code": destination_bin.bin_code,
                    "item_text": "Storage location transfer",
                }
            ],
        ),
        actor_user_id=user.id,
    )

    assert created.document_no == "SLT-0001"
    assert created.document_type == "STORAGE_LOCATION_TRANSFER"
    assert created.status == "OPEN"
    assert created.meta_json is not None
    assert created.meta_json["destination_storage_location_code"] == destination_location.storage_location_code

    item = db.scalar(
        select(WarehouseDocumentItem).where(WarehouseDocumentItem.document_id == created.id)
    )
    assert item is not None

    confirmed = svc.confirm_storage_location_transfer_document(
        created.id,
        StorageLocationTransferConfirmRequest(
            item_ids=[item.id],
            remarks="Transferred to destination storage location",
        ),
        actor_user_id=user.id,
    )

    assert confirmed.status == "COMPLETED"

    updated_document = db.get(WarehouseDocument, created.id)
    updated_item = db.get(WarehouseDocumentItem, item.id)
    updated_source_quant = db.get(InventoryQuant, source_quant.id)
    destination_quant = db.scalar(
        select(InventoryQuant).where(
            InventoryQuant.bin_id == destination_bin.id,
            InventoryQuant.material_id == material.id,
        )
    )

    assert updated_document is not None
    assert updated_document.status == "COMPLETED"
    assert updated_item is not None
    assert updated_item.status == "COMPLETED"
    assert Decimal(updated_item.processed_quantity) == Decimal("5")
    assert updated_source_quant is not None
    assert Decimal(updated_source_quant.available_qty) == Decimal("3")
    assert destination_quant is not None
    assert destination_quant.storage_location_id == destination_location.id
    assert Decimal(destination_quant.available_qty) == Decimal("5")

    transaction = db.scalar(select(InventoryTransaction))
    assert transaction is not None
    assert transaction.transaction_type == "STORAGE_LOC_TRANSFER_CONFIRM"


def test_create_storage_location_transfer_rejects_same_storage_location(db: Session) -> None:
    plant, warehouse, source_location, source_type, source_bin, destination_bin = _warehouse_tree(db)
    user = _user(db, username="sloc-transfer-invalid")
    material = _material(db, code="MAT-SLT-SAME")
    _movement_type(
        db,
        code="WMSD-311",
        name="Bin Transfer",
        direction="TRANSFER",
        reference_type="TRANSFER",
    )

    db.add(
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=source_location.id,
            bin_id=source_bin.id,
            material_id=material.id,
            batch_id=None,
            storage_unit_id=None,
            supplier_id=None,
            available_qty=Decimal("2"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
        )
    )
    db.commit()

    svc = WarehouseOpsService(db)

    with pytest.raises(
        InvalidWarehouseOperationError,
        match="belong to the same storage location",
    ):
        svc.create_storage_location_transfer_document(
            StorageLocationTransferCreateRequest(
                items=[
                    {
                        "material_code": material.material_code,
                        "quantity": "1",
                        "uom": "EA",
                        "from_bin_code": source_bin.bin_code,
                        "to_bin_code": destination_bin.bin_code,
                    }
                ]
            ),
            actor_user_id=user.id,
        )


def test_create_storage_location_transfer_rejects_cross_plant_destination(db: Session) -> None:
    plant, warehouse, source_location, source_type, source_bin, _ = _warehouse_tree(db)
    other_plant = _org_unit(db, code="P002", org_type="PLANT")
    other_warehouse = Warehouse(
        warehouse_code="WH-02",
        warehouse_name="Remote Warehouse",
        plant_id=other_plant.id,
        is_active=True,
    )
    db.add(other_warehouse)
    db.commit()
    db.refresh(other_warehouse)

    _, _, destination_bin, _ = _storage_branch(
        db,
        warehouse=other_warehouse,
        storage_location_code="SL-03",
        level_code="ST-03",
        primary_bin_code="BIN-05",
        secondary_bin_code="BIN-06",
    )
    user = _user(db, username="sloc-transfer-cross-plant")
    material = _material(db, code="MAT-SLT-PLANT")
    _movement_type(
        db,
        code="WMSD-311",
        name="Bin Transfer",
        direction="TRANSFER",
        reference_type="TRANSFER",
    )

    db.add(
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=source_location.id,
            bin_id=source_bin.id,
            material_id=material.id,
            batch_id=None,
            storage_unit_id=None,
            supplier_id=None,
            available_qty=Decimal("2"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
        )
    )
    db.commit()

    svc = WarehouseOpsService(db)

    with pytest.raises(
        InvalidWarehouseOperationError,
        match="must remain within the same plant",
    ):
        svc.create_storage_location_transfer_document(
            StorageLocationTransferCreateRequest(
                items=[
                    {
                        "material_code": material.material_code,
                        "quantity": "1",
                        "uom": "EA",
                        "from_bin_code": source_bin.bin_code,
                        "to_bin_code": destination_bin.bin_code,
                    }
                ]
            ),
            actor_user_id=user.id,
        )


def test_create_and_dispatch_supplier_return_reduces_source_inventory(db: Session) -> None:
    plant, warehouse, storage_location, level, source_bin, _ = _warehouse_tree(db)
    user = _user(db, username="supplier-return-operator")
    material = _material(db, code="MAT-SRET")
    supplier = _supplier(db)
    _movement_type(db)

    source_quant = InventoryQuant(
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        storage_location_id=storage_location.id,
        bin_id=source_bin.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        supplier_id=supplier.id,
        available_qty=Decimal("8"),
        allocated_qty=Decimal("0"),
        blocked_qty=Decimal("0"),
        uom="EA",
    )
    db.add(source_quant)
    db.commit()
    db.refresh(source_quant)

    svc = WarehouseOpsService(db)
    created = svc.create_supplier_return_document(
        SupplierReturnCreateRequest(
            document_no="sret-0001",
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            supplier_code=supplier.supplier_code,
            items=[
                {
                    "material_code": material.material_code,
                    "quantity": "5",
                    "uom": "EA",
                    "from_bin_code": source_bin.bin_code,
                    "item_text": "Supplier return dispatch",
                }
            ],
        ),
        actor_user_id=user.id,
    )

    assert created.document_no == "SRET-0001"
    assert created.document_type == "SUPPLIER_RETURN"
    assert created.status == "OPEN"

    item = db.scalar(
        select(WarehouseDocumentItem).where(WarehouseDocumentItem.document_id == created.id)
    )
    assert item is not None

    dispatched = svc.dispatch_supplier_return_document(
        created.id,
        SupplierReturnDispatchRequest(item_ids=[item.id], remarks="Dispatched to supplier"),
        actor_user_id=user.id,
    )

    assert dispatched.status == "COMPLETED"

    updated_document = db.get(WarehouseDocument, created.id)
    updated_item = db.get(WarehouseDocumentItem, item.id)
    updated_quant = db.get(InventoryQuant, source_quant.id)

    assert updated_document is not None
    assert updated_document.status == "COMPLETED"
    assert updated_item is not None
    assert updated_item.status == "COMPLETED"
    assert Decimal(updated_item.processed_quantity) == Decimal("5")
    assert updated_quant is not None
    assert Decimal(updated_quant.available_qty) == Decimal("3")

    transaction_count = db.scalar(select(func.count(InventoryTransaction.id)))
    assert transaction_count == 1


def test_execute_bin_transfer_moves_stock_without_document(db: Session) -> None:
    plant, warehouse, storage_location, level, source_bin, destination_bin = _warehouse_tree(db)
    user = _user(db, username="bin-transfer-operator")
    material = _material(db, code="MAT-BTR")
    _movement_type(
        db,
        code="WMSD-311",
        name="Bin Transfer",
        direction="TRANSFER",
        reference_type="TRANSFER",
    )

    source_quant = InventoryQuant(
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        storage_location_id=storage_location.id,
        bin_id=source_bin.id,
        material_id=material.id,
        batch_id=None,
        storage_unit_id=None,
        supplier_id=None,
        available_qty=Decimal("10"),
        allocated_qty=Decimal("0"),
        blocked_qty=Decimal("0"),
        uom="EA",
    )
    db.add(source_quant)
    db.commit()
    db.refresh(source_quant)

    svc = WarehouseOpsService(db)
    result = svc.execute_bin_transfer(
        BinTransferExecuteRequest(
            from_bin_code=source_bin.bin_code,
            to_bin_code=destination_bin.bin_code,
            material_code=material.material_code,
            quantity=Decimal("4"),
            uom="EA",
        ),
        actor_user_id=user.id,
    )

    assert result.from_bin_code == source_bin.bin_code
    assert result.to_bin_code == destination_bin.bin_code
    assert result.material_code == material.material_code
    assert Decimal(result.quantity) == Decimal("4")

    updated_source = db.get(InventoryQuant, source_quant.id)
    destination_quant = db.scalar(
        select(InventoryQuant).where(
            InventoryQuant.bin_id == destination_bin.id,
            InventoryQuant.material_id == material.id,
        )
    )
    document_count = db.scalar(select(func.count(WarehouseDocument.id)))
    transaction_count = db.scalar(select(func.count(InventoryTransaction.id)))

    assert updated_source is not None
    assert Decimal(updated_source.available_qty) == Decimal("6")
    assert destination_quant is not None
    assert Decimal(destination_quant.available_qty) == Decimal("4")
    assert document_count == 0
    assert transaction_count == 1


def test_generate_station_and_rack_qr_code(db: Session) -> None:
    from modules.platform.aisle.model import Aisle
    from modules.platform.station.model import Station
    from modules.platform.rack.model import Rack
    from modules.warehouse.services.code_generation import generate_entity_qr_code
    from modules.warehouse.schema import WarehouseCodeEntityRequest

    plant, warehouse, storage_location, level, source_bin, destination_bin = _warehouse_tree(db)

    station = Station(
        station_code="STATION-T1",
        station_name="Test Station 1",
        storage_location_id=storage_location.id,
        is_active=True,
    )
    db.add(station)
    db.commit()
    db.refresh(station)

    aisle = Aisle(
        aisle_code="AISLE-T1",
        aisle_name="Test Aisle 1",
        station_id=station.id,
        is_active=True,
    )
    db.add(aisle)
    db.commit()
    db.refresh(aisle)

    rack = Rack(
        rack_code="RACK-T1",
        rack_name="Test Rack 1",
        aisle_id=aisle.id,
        is_active=True,
    )
    db.add(rack)
    db.commit()
    db.refresh(rack)

    svc = WarehouseOpsService(db)

    # Test Station QR Code
    station_payload = WarehouseCodeEntityRequest(
        target_type="STATION",
        station_code="STATION-T1",
    )
    station_qr = generate_entity_qr_code(svc, station_payload)
    assert station_qr.value == "STATION-T1"
    assert station_qr.svg is not None

    # Test Rack QR Code
    rack_payload = WarehouseCodeEntityRequest(
        target_type="RACK",
        rack_code="RACK-T1",
    )
    rack_qr = generate_entity_qr_code(svc, rack_payload)
    assert rack_qr.value == "RACK-T1"
    assert rack_qr.svg is not None

    # Test with non-existent Station
    with pytest.raises(ValueError, match="Station code not found"):
        generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(
                target_type="STATION",
                station_code="STATION-NONEXISTENT",
            )
        )
