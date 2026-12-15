"""
Standalone check: BIN order with 2 lines / different destination bins.
Save two scans then confirm once — mirrors the updated APK flow.
Does not import project conftest/db.session (avoids DATABASE_URL issues).
"""
from __future__ import annotations

import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_ROOT))

# Import model package pieces without going through db.session engine bootstrap:
# db.models.__init__ pulls audit middleware -> session. Import leaf modules instead.
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from db.base import Base
from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.platform.storage_location.model import StorageLocation
from modules.platform.bin.model import Bin
from modules.warehouse.model import Material, InventoryQuant
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import transfer_orders as orders
from modules.warehouse.transfer_order_schema import OrderCreate, ScanCreate, Execute


def main() -> None:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)

    with Session(engine, expire_on_commit=False, autoflush=False) as db:
        user = User(
            username="multi-dest",
            full_name="Multi Dest",
            email="multi@example.com",
            hashed_password="unused",
            is_superuser=True,
            is_active=True,
            password_changed_at=datetime.now(timezone.utc),
        )
        plant = OrgUnit(code="P0", name="Plant 0", type="PLANT")
        db.add_all([user, plant])
        db.flush()

        wh = Warehouse(
            warehouse_code="W0",
            warehouse_name="Warehouse 0",
            plant_id=plant.id,
            is_active=True,
        )
        db.add(wh)
        db.flush()

        loc = StorageLocation(
            storage_location_code="S0",
            storage_location_name="Location 0",
            warehouse_id=wh.id,
            is_active=True,
        )
        db.add(loc)
        db.flush()

        bins = [
            Bin(bin_code=f"B{i}", bin_name=f"Bin {i}", storage_location_id=loc.id, is_active=True)
            for i in range(3)
        ]
        db.add_all(bins)
        db.flush()

        m1 = Material(
            material_code="M1",
            material_name="Material 1",
            base_uom="EA",
            is_active=True,
            is_serial_managed=False,
        )
        m2 = Material(
            material_code="M2",
            material_name="Material 2",
            base_uom="EA",
            is_active=True,
            is_serial_managed=False,
        )
        db.add_all([m1, m2])
        db.flush()

        q1 = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=wh.id,
            storage_location_id=loc.id,
            bin_id=bins[0].id,
            material_id=m1.id,
            available_qty=Decimal(5),
            uom="EA",
        )
        q2 = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=wh.id,
            storage_location_id=loc.id,
            bin_id=bins[0].id,
            material_id=m2.id,
            available_qty=Decimal(5),
            uom="EA",
        )
        db.add_all([q1, q2])
        db.commit()
        ensure_default_movement_types(db)

        svc = WarehouseOpsService(db)

        created = orders.create(
            svc,
            OrderCreate(
                transfer_type="BIN",
                source_warehouse_code="W0",
                destination_warehouse_code="W0",
                source_storage_location_code="S0",
                destination_storage_location_code="S0",
                items=[
                    dict(
                        material_code="M1",
                        quantity="2",
                        uom="EA",
                        source_bin_code="B0",
                        destination_bin_code="B1",
                    ),
                    dict(
                        material_code="M2",
                        quantity="3",
                        uom="EA",
                        source_bin_code="B0",
                        destination_bin_code="B2",
                    ),
                ],
            ),
            user.id,
        )
        order = orders.load(svc, uuid.UUID(created["id"]), user.id)
        order.status = "RELEASED"
        db.commit()

        item1, item2 = created["items"]
        assert item1["destination_bin_code"] == "B1"
        assert item2["destination_bin_code"] == "B2"

        # APK: Save scan for line 1 → dest B1
        orders.add_scan(
            svc,
            order,
            ScanCreate(
                request_id=uuid.uuid4(),
                order_item_id=item1["id"],
                material_code="M1",
                quantity="2",
                source_bin_code="B0",
                destination_bin_code="B1",
                quant_id=q1.id,
            ),
            user.id,
        )
        # APK: Save scan for line 2 → dest B2
        scanned = orders.add_scan(
            svc,
            order,
            ScanCreate(
                request_id=uuid.uuid4(),
                order_item_id=item2["id"],
                material_code="M2",
                quantity="3",
                source_bin_code="B0",
                destination_bin_code="B2",
                quant_id=q2.id,
            ),
            user.id,
        )
        pending = [s for s in scanned["scans"] if s["state"] == "PENDING"]
        assert len(pending) == 2
        dests = sorted(s["destination_bin_code"] for s in pending)
        assert dests == ["B1", "B2"], dests

        # APK: Confirm once → posts both scans
        confirmed = orders.post(
            svc, order, Execute(request_id=uuid.uuid4()), user.id, "confirm"
        )
        assert confirmed["status"] == "COMPLETED"
        assert q1.available_qty == 3
        assert q2.available_qty == 2

        dest_q1 = db.scalar(select(InventoryQuant).where(InventoryQuant.bin_id == bins[1].id))
        dest_q2 = db.scalar(select(InventoryQuant).where(InventoryQuant.bin_id == bins[2].id))
        assert dest_q1 is not None and dest_q1.available_qty == 2
        assert dest_q2 is not None and dest_q2.available_qty == 3

        print("OK: multi-line BIN scans with different destination bins confirmed together")


if __name__ == "__main__":
    main()
