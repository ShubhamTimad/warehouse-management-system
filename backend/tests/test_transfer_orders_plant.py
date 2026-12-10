from __future__ import annotations

import os
import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

os.environ.setdefault("JWT_SECRET_KEY", "test-transfer-order-secret")

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from modules.warehouse.services.transfer_orders import _resolve_destination_for_plan
from modules.warehouse.transfer_order_schema import OrderCreate, OrderPublic


def test_plant_transfer_order_allows_destination_plant_without_wh_or_sloc() -> None:
    payload = OrderCreate(
        transfer_type="PLANT",
        source_warehouse_code="P01-WH01",
        destination_plant_code="P02",
        destination_warehouse_code=None,
        source_storage_location_code="ENP-SL01",
        destination_storage_location_code=None,
        items=[
            {
                "material_code": "EP1011",
                "quantity": Decimal("5"),
                "uom": "NOS",
                "source_bin_code": "BIN_01",
            }
        ],
    )
    assert payload.destination_plant_code == "P02"
    assert payload.destination_warehouse_code is None
    assert payload.destination_storage_location_code is None

    now = datetime.now(timezone.utc)
    public = OrderPublic(
        id=uuid.uuid4(),
        order_no="TRO-TEST0001",
        status="DRAFT",
        transfer_type="PLANT",
        source_warehouse_code="P01-WH01",
        destination_plant_code="P02",
        destination_warehouse_code=None,
        source_storage_location_code="ENP-SL01",
        destination_storage_location_code=None,
        items=[
            {
                "id": uuid.uuid4(),
                "material_code": "EP1011",
                "quantity": Decimal("5"),
                "uom": "NOS",
                "source_bin_code": "BIN_01",
                "executed_quantity": Decimal("0"),
                "scanned_quantity": Decimal("0"),
                "received_quantity": Decimal("0"),
                "remaining_quantity": Decimal("5"),
                "cancelled_quantity": Decimal("0"),
            }
        ],
        scans=[],
        created_at=now,
        updated_at=now,
    )
    assert public.destination_plant_code == "P02"
    assert public.destination_warehouse_code is None


def test_resolve_destination_for_plant_only_order() -> None:
    dest_plant = SimpleNamespace(id=2, code="P02", type="PLANT")
    dest_wh = SimpleNamespace(
        id=uuid.uuid4(), warehouse_code="P02-WH01", plant_id=2, is_active=True
    )
    src_wh = SimpleNamespace(
        id=uuid.uuid4(), warehouse_code="P01-WH01", plant_id=1, is_active=True
    )

    class _FakeDb:
        def __init__(self) -> None:
            self.calls = 0

        def scalar(self, _stmt):
            self.calls += 1
            return dest_plant if self.calls == 1 else dest_wh

    svc = SimpleNamespace(_db=_FakeDb())
    payload = OrderCreate(
        transfer_type="PLANT",
        source_warehouse_code="P01-WH01",
        destination_plant_code="p02",
        items=[
            {
                "material_code": "EP1011",
                "quantity": Decimal("1"),
                "uom": "NOS",
                "source_bin_code": "BIN_01",
            }
        ],
    )
    resolved_wh, resolved_plant_code, resolved_wh_code = _resolve_destination_for_plan(
        svc, payload, src_wh
    )
    assert resolved_wh is dest_wh
    assert resolved_plant_code == "P02"
    assert resolved_wh_code is None
