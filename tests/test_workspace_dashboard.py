from __future__ import annotations

from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from db.base import Base
from modules.platform.bin.model import Bin
from modules.platform.dashboard.app_router import build_workspace_dashboard_summary
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.level.model import Level
from modules.platform.users.model import User
from db.models import *

from modules.platform.aisle.model import Aisle

from modules.platform.station.model import Station
from modules.platform.rack.model import Rack

from modules.platform.roles.model import Role
from modules.platform.permissions.model import Permission
from modules.rbac_association import role_permission

from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    MaterialBatch,
    PhysicalInventoryDocument,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
)


def _level_hierarchy(
    *,
    storage_location: StorageLocation,
    code_suffix: str,
    level_code: str,
    level_name: str,
    is_active: bool,
) -> tuple[Station, Aisle, Rack, Level]:
    station = Station(
        station_code=f"STN-{code_suffix}",
        station_name=f"Station {code_suffix}",
        storage_location_id=storage_location.id,
        is_active=is_active,
    )
    aisle = Aisle(
        aisle_code=f"AIS-{code_suffix}",
        aisle_name=f"Aisle {code_suffix}",
        station=station,
        is_active=is_active,
    )
    rack = Rack(
        rack_code=f"RCK-{code_suffix}",
        rack_name=f"Rack {code_suffix}",
        aisle=aisle,
        is_active=is_active,
    )
    level = Level(
        level_code=level_code,
        level_name=level_name,
        rack=rack,
        is_active=is_active,
    )
    return station, aisle, rack, level


def test_build_workspace_dashboard_summary_uses_live_internal_counts() -> None:
    engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)

    with SessionLocal() as db:
        plant = OrgUnit(name="Plant 01", code="P001", type="PLANT")
        db.add(plant)
        db.flush()

        warehouse_active = Warehouse(
            warehouse_code="WH-01",
            warehouse_name="Main Warehouse",
            plant_id=plant.id,
            is_active=True,
        )
        warehouse_inactive = Warehouse(
            warehouse_code="WH-02",
            warehouse_name="Overflow Warehouse",
            plant_id=plant.id,
            is_active=False,
        )
        db.add_all([warehouse_active, warehouse_inactive])
        db.flush()

        storage_location_active = StorageLocation(
            storage_location_code="SL-01",
            storage_location_name="Storage Location 01",
            warehouse_id=warehouse_active.id,
            is_active=True,
        )
        storage_location_inactive = StorageLocation(
            storage_location_code="SL-02",
            storage_location_name="Storage Location 02",
            warehouse_id=warehouse_active.id,
            is_active=False,
        )
        db.add_all([storage_location_active, storage_location_inactive])
        db.flush()

        station_active, aisle_active, rack_active, level_active = _level_hierarchy(
            storage_location=storage_location_active,
            code_suffix="01",
            level_code="LV-01",
            level_name="Level 01",
            is_active=True,
        )
        station_inactive, aisle_inactive, rack_inactive, level_inactive = _level_hierarchy(
            storage_location=storage_location_active,
            code_suffix="02",
            level_code="LV-02",
            level_name="Level 02",
            is_active=False,
        )
        db.add_all(
            [
                station_active,
                aisle_active,
                rack_active,
                level_active,
                station_inactive,
                aisle_inactive,
                rack_inactive,
                level_inactive,
            ]
        )
        db.flush()

        occupied_bin = Bin(
            bin_code="BIN-01",
            bin_name="Occupied Bin",
            level_id=level_active.id,
            is_active=True,
        )
        empty_bin = Bin(
            bin_code="BIN-02",
            bin_name="Empty Bin",
            level_id=level_active.id,
            is_active=True,
        )
        inactive_bin = Bin(
            bin_code="BIN-03",
            bin_name="Inactive Bin",
            level_id=level_active.id,
            is_active=False,
        )
        db.add_all([occupied_bin, empty_bin, inactive_bin])
        db.flush()

        active_user = User(
            full_name="Active User",
            username="active-user",
            email="active@example.com",
            phone=None,
            hashed_password="hashed",
            password_changed_at=datetime.now(UTC),
            is_superuser=False,
            is_active=True,
        )
        inactive_user = User(
            full_name="Inactive User",
            username="inactive-user",
            email="inactive@example.com",
            phone=None,
            hashed_password="hashed",
            password_changed_at=datetime.now(UTC),
            is_superuser=False,
            is_active=False,
        )
        db.add_all([active_user, inactive_user])
        db.flush()

        material_active = Material(
            material_code="MAT-001",
            material_name="Steel Bolt",
            material_description="Live material",
            base_uom="EA",
            material_group="FASTENER",
            is_batch_managed=True,
            is_serial_managed=False,
            is_active=True,
        )
        material_inactive = Material(
            material_code="MAT-002",
            material_name="Steel Nut",
            material_description="Inactive material",
            base_uom="EA",
            material_group="FASTENER",
            is_batch_managed=False,
            is_serial_managed=False,
            is_active=False,
        )
        db.add_all([material_active, material_inactive])
        db.flush()

        batch = MaterialBatch(
            material_id=material_active.id,
            batch_code="BATCH-001",
            is_active=True,
        )
        db.add(batch)
        db.flush()

        supplier_active = Supplier(
            supplier_code="SUP-001",
            supplier_name="Supplier 01",
            supplier_display="SUP-001 - Supplier 01",
            is_active=True,
        )
        supplier_inactive = Supplier(
            supplier_code="SUP-002",
            supplier_name="Supplier 02",
            supplier_display="SUP-002 - Supplier 02",
            is_active=False,
        )
        db.add_all([supplier_active, supplier_inactive])
        db.flush()

        storage_unit_open = StorageUnit(
            su_no="SU-001",
            storage_unit_type="PALLET",
            warehouse_id=warehouse_active.id,
            current_bin_id=occupied_bin.id,
            status="IN_STOCK",
            is_locked=False,
        )
        storage_unit_locked = StorageUnit(
            su_no="SU-002",
            storage_unit_type="PALLET",
            warehouse_id=warehouse_active.id,
            current_bin_id=empty_bin.id,
            status="CREATED",
            is_locked=True,
        )
        db.add_all([storage_unit_open, storage_unit_locked])
        db.flush()

        quant = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse_active.id,
            storage_location_id=storage_location_active.id,
            bin_id=occupied_bin.id,
            material_id=material_active.id,
            batch_id=batch.id,
            storage_unit_id=storage_unit_open.id,
            supplier_id=supplier_active.id,
            available_qty=Decimal("10.000"),
            allocated_qty=Decimal("2.000"),
            blocked_qty=Decimal("1.000"),
            uom="EA",
        )
        db.add(quant)
        db.flush()

        goods_receipt_open = WarehouseDocument(
            document_no="GR-001",
            document_type="GOODS_RECEIPT",
            status="OPEN",
            plant_id=plant.id,
            warehouse_id=warehouse_active.id,
            posting_date=date(2026, 7, 2),
            document_date=date(2026, 7, 2),
            supplier_id=supplier_active.id,
        )
        goods_receipt_closed = WarehouseDocument(
            document_no="GR-002",
            document_type="GOODS_RECEIPT",
            status="CLOSED",
            plant_id=plant.id,
            warehouse_id=warehouse_active.id,
            posting_date=date(2026, 7, 2),
            document_date=date(2026, 7, 2),
            supplier_id=supplier_active.id,
        )
        transfer_open = WarehouseDocument(
            document_no="TR-001",
            document_type="BIN_TRANSFER",
            status="OPEN",
            plant_id=plant.id,
            warehouse_id=warehouse_active.id,
            posting_date=date(2026, 7, 2),
            document_date=date(2026, 7, 2),
        )
        return_open = WarehouseDocument(
            document_no="RT-001",
            document_type="RETURN_ORDER",
            status="OPEN",
            plant_id=plant.id,
            warehouse_id=warehouse_active.id,
            posting_date=date(2026, 7, 2),
            document_date=date(2026, 7, 2),
        )
        db.add_all([goods_receipt_open, goods_receipt_closed, transfer_open, return_open])
        db.flush()

        pending_item = WarehouseDocumentItem(
            document_id=goods_receipt_open.id,
            line_no=10,
            material_id=material_active.id,
            batch_id=batch.id,
            storage_unit_id=storage_unit_open.id,
            quantity=Decimal("5.000"),
            open_quantity=Decimal("5.000"),
            processed_quantity=Decimal("0.000"),
            uom="EA",
            status="OPEN",
        )
        labeled_item = WarehouseDocumentItem(
            document_id=goods_receipt_closed.id,
            line_no=20,
            material_id=material_active.id,
            batch_id=batch.id,
            storage_unit_id=storage_unit_locked.id,
            quantity=Decimal("4.000"),
            open_quantity=Decimal("0.000"),
            processed_quantity=Decimal("4.000"),
            uom="EA",
            status="CLOSED",
        )
        db.add_all([pending_item, labeled_item])
        db.flush()

        db.add(
            WarehouseLabel(
                label_no="LBL-001",
                document_id=goods_receipt_closed.id,
                document_item_id=labeled_item.id,
                storage_unit_id=storage_unit_locked.id,
                material_id=material_active.id,
                batch_id=batch.id,
                quantity=Decimal("4.000"),
                uom="EA",
                print_count=1,
                status="ACTIVE",
            )
        )
        db.add_all(
            [
                WarehouseTask(
                    task_no="TASK-PA-001",
                    task_type="PUTAWAY",
                    status="OPEN",
                    document_id=goods_receipt_open.id,
                    document_item_id=pending_item.id,
                    warehouse_id=warehouse_active.id,
                    from_bin_id=occupied_bin.id,
                    to_bin_id=empty_bin.id,
                    material_id=material_active.id,
                    batch_id=batch.id,
                    storage_unit_id=storage_unit_open.id,
                    planned_qty=Decimal("5.000"),
                    confirmed_qty=Decimal("0.000"),
                    uom="EA",
                    priority="MEDIUM",
                ),
                WarehouseTask(
                    task_no="TASK-PI-001",
                    task_type="PICK",
                    status="OPEN",
                    warehouse_id=warehouse_active.id,
                    from_bin_id=occupied_bin.id,
                    material_id=material_active.id,
                    batch_id=batch.id,
                    storage_unit_id=storage_unit_open.id,
                    planned_qty=Decimal("3.000"),
                    confirmed_qty=Decimal("0.000"),
                    uom="EA",
                    priority="MEDIUM",
                ),
                PhysicalInventoryDocument(
                    pi_no="PIC-001",
                    plant_id=plant.id,
                    warehouse_id=warehouse_active.id,
                    status="OPEN",
                    freeze_book_qty=True,
                    count_due_date=date(2026, 7, 3),
                    created_by_user_id=active_user.id,
                ),
            ]
        )
        db.flush()

        summary = build_workspace_dashboard_summary(db)

        assert summary.generated_at is not None

        assert summary.hierarchy.warehouses_total == 2
        assert summary.hierarchy.warehouses_active == 1
        assert summary.hierarchy.storage_locations_total == 2
        assert summary.hierarchy.storage_locations_active == 1
        assert summary.hierarchy.levels_total == 2
        assert summary.hierarchy.levels_active == 1
        assert summary.hierarchy.bins_total == 3
        assert summary.hierarchy.bins_active == 2
        assert summary.hierarchy.occupied_bins_total == 1
        assert summary.hierarchy.empty_bins_total == 1

        assert summary.master_data.users_total == 2
        assert summary.master_data.users_active == 1
        assert summary.master_data.materials_total == 2
        assert summary.master_data.materials_active == 1
        assert summary.master_data.suppliers_total == 2
        assert summary.master_data.suppliers_active == 1
        assert summary.master_data.storage_units_total == 2
        assert summary.master_data.storage_units_locked == 1

        assert summary.stock.stock_positions_total == 1
        assert summary.stock.materials_in_stock_total == 1
        assert summary.stock.batches_in_stock_total == 1
        assert summary.stock.storage_units_in_stock_total == 1
        assert summary.stock.available_qty_total == "10.000"
        assert summary.stock.allocated_qty_total == "2.000"
        assert summary.stock.blocked_qty_total == "1.000"

        assert summary.operations.pending_labels_total == 1
        assert summary.operations.goods_receipts_total == 2
        assert summary.operations.open_goods_receipts_total == 1
        assert summary.operations.putaway_tasks_open == 1
        assert summary.operations.issue_tasks_open == 1
        assert summary.operations.transfer_documents_open == 1
        assert summary.operations.return_documents_open == 1
        assert summary.operations.inventory_counts_open == 1
