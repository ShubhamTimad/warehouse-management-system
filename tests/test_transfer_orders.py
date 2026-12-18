from datetime import datetime, timezone
from decimal import Decimal
import uuid
import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
import db.models
from db.base import Base
from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.platform.storage_location.model import StorageLocation
from modules.platform.bin.model import Bin
from modules.warehouse.model import Material, InventoryQuant, InventoryTransaction, MaterialSerial
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import transfer_orders as orders
from modules.warehouse.routers.transfer_orders_router import run
from modules.warehouse.transfer_order_schema import OrderCreate, ScanCreate, Execute, Receipt
from modules.errors import ConflictError


@pytest.fixture
def env():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False, autoflush=False) as db:
        user = User(username="transfer-admin", full_name="Admin", email="transfer@example.com", hashed_password="unused", is_superuser=True, is_active=True, password_changed_at=datetime.now(timezone.utc))
        plants = [OrgUnit(code=f"P{i}", name=f"Plant {i}", type="PLANT") for i in range(2)]
        db.add_all([user, *plants]); db.flush()
        wh = [Warehouse(warehouse_code=f"W{i}", warehouse_name=f"Warehouse {i}", plant_id=plants[0 if i < 2 else 1].id, is_active=True) for i in range(3)]
        db.add_all(wh); db.flush()
        loc = [StorageLocation(storage_location_code=f"S{i}", storage_location_name=f"Location {i}", warehouse_id=wh[0 if i < 2 else i-1].id, is_active=True) for i in range(4)]
        db.add_all(loc); db.flush()
        bins = [Bin(bin_code=f"B{i}", bin_name=f"Bin {i}", storage_location_id=loc[0 if i < 2 else i-1].id, is_active=True) for i in range(5)]
        db.add_all(bins)
        mat = Material(material_code="M1", material_name="Material", base_uom="EA", is_active=True, is_serial_managed=False)
        db.add(mat); db.flush()
        quant = InventoryQuant(plant_id=plants[0].id, warehouse_id=wh[0].id, storage_location_id=loc[0].id, bin_id=bins[0].id, material_id=mat.id, available_qty=Decimal(10), uom="EA")
        db.add(quant); db.commit()
        ensure_default_movement_types(db)
        yield db, WarehouseOpsService(db), user, quant, mat, bins


def make(env, kind="BIN", quantity="10"):
    db, svc, user, quant, mat, bins = env
    dest = {"BIN": "W0", "STORAGE_LOCATION": "W0", "WAREHOUSE": "W1", "PLANT": "W2"}[kind]
    payload = OrderCreate(transfer_type=kind, source_warehouse_code="W0", destination_warehouse_code=dest,
        source_storage_location_code="S0", destination_storage_location_code={"BIN":"S0", "STORAGE_LOCATION":"S1", "WAREHOUSE":"S2", "PLANT":"S3"}[kind],
        items=[dict(material_code="M1", quantity=quantity, uom="EA")])
    result = orders.create(svc, payload, user.id)
    order = orders.load(svc, uuid.UUID(result["id"]), user.id)
    order.status = "RELEASED"; db.commit()
    return order


def scan(env, order, quantity="10", destination="B1", serials=None):
    db, svc, user, quant, mat, bins = env
    payload = ScanCreate(request_id=uuid.uuid4(), order_item_id=order.data["items"][0]["id"], material_code="M1", quantity=quantity, source_bin_code="B0", destination_bin_code=destination, quant_id=quant.id, serial_numbers=serials or [])
    return orders.add_scan(svc, order, payload, user.id), payload


@pytest.mark.parametrize("kind,destination", [("BIN", "B1"), ("STORAGE_LOCATION", "B2"), ("WAREHOUSE", "B3"), ("PLANT", "B4")])
def test_full_flow_and_idempotency(env, kind, destination):
    db, svc, user, quant, mat, bins = env
    order = make(env, kind)
    assert quant.available_qty == 10  # planning never moves stock
    result, payload = scan(env, order, destination=destination)
    assert quant.available_qty == 10  # scanning never moves stock
    orders.add_scan(svc, order, payload, user.id)
    assert len(order.data["scans"]) == 1
    action = "confirm" if kind in ("BIN", "STORAGE_LOCATION") else "dispatch"
    execute = Execute(request_id=uuid.uuid4())
    result = orders.post(svc, order, execute, user.id, action)
    assert quant.available_qty == 0
    assert result["status"] == ("COMPLETED" if action == "confirm" else "IN_TRANSIT")
    count = len(db.scalars(select(InventoryTransaction)).all())
    orders.post(svc, order, execute, user.id, action)
    assert len(db.scalars(select(InventoryTransaction)).all()) == count
    if action == "dispatch":
        receipt = Receipt(request_id=uuid.uuid4(), scan_id=result["scans"][0]["id"], destination_bin_code=destination)
        result = orders.post(svc, order, receipt, user.id, "receive")
        assert result["status"] == "COMPLETED"
        orders.post(svc, order, receipt, user.id, "receive")
    target = db.scalar(select(InventoryQuant).where(InventoryQuant.bin_id == bins[int(destination[1:])].id))
    assert target.available_qty == 10


def test_overquantity_wrong_bins_and_retry_conflict(env):
    db, svc, user, quant, mat, bins = env
    order = make(env)
    with pytest.raises(ConflictError, match="exceeds"):
        scan(env, order, "11")
    with pytest.raises(ConflictError, match="different storage"):
        scan(env, order, "1", destination="B2")
    result, payload = scan(env, order, "4")
    changed = payload.model_copy(update={"quantity": Decimal(5)})
    with pytest.raises(ConflictError, match="different data"):
        orders.add_scan(svc, order, changed, user.id)
    result = orders.post(svc, order, Execute(request_id=uuid.uuid4()), user.id, "confirm")
    assert result["status"] == "IN_PROGRESS"
    assert result["items"][0]["remaining_quantity"] == "6"


def test_atomic_failure_rolls_back_first_movement(env):
    db, svc, user, quant, mat, bins = env
    order = make(env)
    scan(env, order, "4")
    scan(env, order, "6", destination=None)
    with pytest.raises(HTTPException):
        run(svc, lambda: orders.post(svc, order, Execute(request_id=uuid.uuid4()), user.id, "confirm"))
    db.refresh(quant); db.refresh(order)
    assert quant.available_qty == 10
    assert all(s["state"] == "PENDING" for s in order.data["scans"])
    assert not db.scalars(select(InventoryTransaction)).all()


@pytest.mark.parametrize("kind,destination", [("BIN", "B1"), ("STORAGE_LOCATION", "B2"), ("WAREHOUSE", "B3"), ("PLANT", "B4")])
def test_serial_validation_and_duplicate_scan(env, kind, destination):
    db, svc, user, quant, mat, bins = env
    mat.is_serial_managed = True
    db.add(MaterialSerial(serial_number="SN1", material_id=mat.id, warehouse_id=quant.warehouse_id, storage_location_id=quant.storage_location_id, bin_id=quant.bin_id, status="STORED"))
    db.commit()
    order = make(env, kind, quantity="2")
    with pytest.raises(ConflictError, match="Serial count"):
        scan(env, order, "1", destination=destination)
    scan(env, order, "1", destination=destination, serials=["SN1"])
    with pytest.raises(ConflictError, match="already been scanned"):
        scan(env, order, "1", destination=destination, serials=["SN1"])
    action = "confirm" if kind in ("BIN", "STORAGE_LOCATION") else "dispatch"
    result = orders.post(svc, order, Execute(request_id=uuid.uuid4()), user.id, action)
    if action == "dispatch":
        orders.post(svc, order, Receipt(request_id=uuid.uuid4(), scan_id=result["scans"][0]["id"], destination_bin_code=destination), user.id, "receive")
    serial = db.scalar(select(MaterialSerial).where(MaterialSerial.serial_number == "SN1"))
    assert serial.bin_id == bins[int(destination[1:])].id


def test_warehouse_access(env):
    db, svc, user, quant, mat, bins = env
    order = make(env)
    other = User(username="outsider", full_name="Other", email="other@example.com", hashed_password="unused", is_superuser=False, is_active=True, password_changed_at=datetime.now(timezone.utc))
    db.add(other); db.commit()
    with pytest.raises(HTTPException) as exc:
        orders.load(svc, order.id, other.id, "source")
    assert exc.value.status_code == 403


def test_mobile_http_contract(env):
    from fastapi import FastAPI
    from core.auth import CurrentUser, get_current_user
    from db.session import get_db
    from modules.warehouse.routers.transfer_orders_router import router
    db, svc, user, quant, mat, bins = env
    import asyncio
    import httpx
    app = FastAPI()
    app.include_router(router, prefix="/warehouse")
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(subject=str(user.id), permissions=frozenset(), claims={})
    async def exercise():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/warehouse/transfer-orders/options")
            assert response.status_code == 200, response.text
            assert response.json()["warehouses"][0]["can_source"] is True
            response = await client.get("/warehouse/transfer-orders/source-bins?warehouse_code=W0&material_code=M1&storage_location_code=S0")
            assert response.status_code == 200, response.text
            assert response.json()[0]["bin_code"] == "B0"
            response = await client.get("/warehouse/transfer-orders/source-stock?warehouse_code=W0&storage_location_code=S0")
            assert response.status_code == 200, response.text
            assert response.json()[0]["material_code"] == "M1"
            payload = dict(transfer_type="BIN", source_warehouse_code="W0", destination_warehouse_code="W0", source_storage_location_code="S0", destination_storage_location_code="S0", items=[dict(material_code="M1", quantity="2", uom="EA")])
            missing_path = "/warehouse/transfer-orders/11111111-1111-4111-8111-111111111111"
            response = await client.patch(missing_path, json=payload)
            assert response.status_code == 404, response.text
            assert "Transfer order" in response.json()["detail"]
            response = await client.get(missing_path)
            assert response.status_code == 404, response.text
            response = await client.post("/warehouse/transfer-orders", json=payload)
            assert response.status_code == 201, response.text
            order = response.json(); path = "/warehouse/transfer-orders/" + order["id"]
            response = await client.patch(path, json=payload)
            assert response.status_code == 200, response.text
            order = response.json()
            response = await client.post(path + "/release")
            assert response.status_code == 200, response.text
            response = await client.post(path + "/scan", json=dict(request_id=str(uuid.uuid4()), order_item_id=order["items"][0]["id"], material_code="M1", quantity="2", source_bin_code="B0"))
            assert response.status_code == 200, response.text
            scan_id = response.json()["scans"][0]["id"]
            response = await client.patch(path + "/scans/11111111-1111-4111-8111-111111111111/destination", json=dict(destination_bin_code="B1"))
            assert response.status_code == 404, response.text
            assert "Transfer scan" in response.json()["detail"]
            response = await client.patch(path + f"/scans/{scan_id}/destination", json=dict(destination_bin_code="B1"))
            assert response.status_code == 200, response.text
            request = dict(request_id=str(uuid.uuid4()))
            response = await client.post(path + "/confirm", json=request)
            assert response.status_code == 200, response.text
            assert response.json()["status"] == "COMPLETED"
            response = await client.post(path + "/confirm", json=request)
            assert response.status_code == 200
            assert response.json()["items"][0]["executed_quantity"] == "2"
    asyncio.run(exercise())


def test_source_bin_candidates_respect_stock_scope_and_access(env):
    db, svc, user, quant, mat, bins = env
    rows = orders.source_bins(svc, user.id, "W0", "M1", "S0")
    assert [r["bin_code"] for r in rows] == ["B0"]
    assert Decimal(rows[0]["available_quantity"]) == 10
    assert orders.source_bins(svc, user.id, "W0", "M1", "S1") == []
    assert orders.source_bins(svc, user.id, "W1", "M1") == []
    other = User(username="bin-outsider", full_name="Other", email="bin-other@example.com", hashed_password="unused", is_superuser=False, is_active=True, password_changed_at=datetime.now(timezone.utc))
    db.add(other); db.commit()
    with pytest.raises(HTTPException) as exc:
        orders.source_bins(svc, other.id, "W0", "M1")
    assert exc.value.status_code == 403
    quant.available_qty = 0; db.commit()
    assert orders.source_bins(svc, user.id, "W0", "M1", "S0") == []


def test_planned_source_bin_persisted_and_enforced(env):
    db, svc, user, quant, mat, bins = env
    payload = OrderCreate(transfer_type="BIN", source_warehouse_code="W0", destination_warehouse_code="W0",
        source_storage_location_code="S0", destination_storage_location_code="S0",
        items=[dict(material_code="M1", quantity="2", uom="EA", source_bin_code="b0")])
    result = orders.create(svc, payload, user.id)
    assert result["items"][0]["source_bin_code"] == "B0"
    assert quant.available_qty == 10
    order = orders.load(svc, uuid.UUID(result["id"]), user.id)
    order.status = "RELEASED"; db.commit()
    request = ScanCreate(request_id=uuid.uuid4(), order_item_id=result["items"][0]["id"], material_code="M1", quantity="1", source_bin_code="B1", destination_bin_code="B0")
    with pytest.raises(ConflictError, match="does not match the order line source bin"):
        orders.add_scan(svc, order, request, user.id)
    scan(env, order, "2")


@pytest.mark.parametrize("source_bin,quantity,repeat", [("B1", "1", False), ("B2", "1", False), ("B0", "11", False), ("B0", "6", True)])
def test_invalid_planned_source_bin_or_overallocation(env, source_bin, quantity, repeat):
    db, svc, user, quant, mat, bins = env
    line = dict(material_code="M1", quantity=quantity, uom="EA", source_bin_code=source_bin)
    payload = OrderCreate(transfer_type="BIN", source_warehouse_code="W0", destination_warehouse_code="W0",
        source_storage_location_code="S0", destination_storage_location_code="S0", items=[line, line] if repeat else [line])
    with pytest.raises(ConflictError, match="insufficient available stock"):
        orders.create(svc, payload, user.id)
    assert quant.available_qty == 10


def test_bin_first_stock_lists_only_materials_available_in_each_bin(env):
    db, svc, user, quant, mat, bins = env
    second = Material(material_code="M2", material_name="Second", base_uom="EA", is_active=True, is_serial_managed=False)
    db.add(second); db.flush()
    db.add(InventoryQuant(plant_id=quant.plant_id, warehouse_id=quant.warehouse_id,
        storage_location_id=quant.storage_location_id, bin_id=bins[1].id,
        material_id=second.id, available_qty=Decimal(3), uom="EA"))
    db.commit()
    stock = orders.source_stock(svc, user.id, "W0", "S0")
    assert [(r["bin_code"], r["material_code"]) for r in stock] == [("B0", "M1"), ("B1", "M2")]
    assert stock[1]["uom"] == "EA"
    assert Decimal(stock[1]["available_quantity"]) == 3
    assert orders.source_stock(svc, user.id, "W0", "S1") == []
    quant.available_qty = 0; db.commit()
    assert [r["bin_code"] for r in orders.source_stock(svc, user.id, "W0", "S0")] == ["B1"]


def test_planned_destination_bin_persisted_validated_and_enforced(env):
    db, svc, user, quant, mat, bins = env
    with pytest.raises(ConflictError, match="must differ"):
        orders.create(svc, OrderCreate(
            transfer_type="BIN", source_warehouse_code="W0", destination_warehouse_code="W0",
            source_storage_location_code="S0", destination_storage_location_code="S0",
            items=[dict(material_code="M1", quantity="2", uom="EA", source_bin_code="B0", destination_bin_code="B0")],
        ), user.id)
    with pytest.raises(ConflictError, match="different storage location"):
        orders.create(svc, OrderCreate(
            transfer_type="BIN", source_warehouse_code="W0", destination_warehouse_code="W0",
            source_storage_location_code="S0", destination_storage_location_code="S0",
            items=[dict(material_code="M1", quantity="2", uom="EA", source_bin_code="B0", destination_bin_code="B2")],
        ), user.id)
    created = orders.create(svc, OrderCreate(
        transfer_type="STORAGE_LOCATION", source_warehouse_code="W0", destination_warehouse_code="W0",
        source_storage_location_code="S0", destination_storage_location_code="S1",
        items=[dict(material_code="M1", quantity="2", uom="EA", source_bin_code="B0", destination_bin_code="b2")],
    ), user.id)
    assert created["items"][0]["destination_bin_code"] == "B2"
    order = orders.load(svc, uuid.UUID(created["id"]), user.id)
    order.status = "RELEASED"; db.commit()
    wrong_scan = ScanCreate(
        request_id=uuid.uuid4(), order_item_id=created["items"][0]["id"],
        material_code="M1", quantity="2", source_bin_code="B0", destination_bin_code="B1",
    )
    with pytest.raises(ConflictError, match="does not match the order line destination bin"):
        orders.add_scan(svc, order, wrong_scan, user.id)
    scanned = orders.add_scan(svc, order, ScanCreate(
        request_id=uuid.uuid4(), order_item_id=created["items"][0]["id"],
        material_code="M1", quantity="2",
    ), user.id)
    assert scanned["scans"][0]["source_bin_code"] == "B0"
    assert scanned["scans"][0]["destination_bin_code"] == "B2"
    confirmed = orders.post(svc, order, Execute(request_id=uuid.uuid4()), user.id, "confirm")
    assert confirmed["status"] == "COMPLETED"
    target = db.scalar(select(InventoryQuant).where(InventoryQuant.bin_id == bins[2].id))
    assert target.available_qty == 2


@pytest.mark.parametrize("kind", ["WAREHOUSE", "PLANT"])
def test_multiple_source_locations_plan_scan_and_post(env, kind):
    db, svc, user, quant, mat, bins = env
    second_location = db.get(StorageLocation, bins[2].storage_location_id)
    third_location = StorageLocation(storage_location_code="S-DEST", storage_location_name="Destination", warehouse_id=quant.warehouse_id, is_active=True)
    db.add(third_location); db.flush()
    second_destination = Bin(bin_code="B-SECOND-DEST", bin_name="Second destination", storage_location_id=second_location.id, is_active=True)
    sl_destination = Bin(bin_code="B-SL-DEST", bin_name="SL destination", storage_location_id=third_location.id, is_active=True)
    db.add_all([second_destination, sl_destination]); db.flush()
    second_quant = InventoryQuant(plant_id=quant.plant_id, warehouse_id=quant.warehouse_id, storage_location_id=second_location.id, bin_id=bins[2].id, material_id=mat.id, available_qty=Decimal(7), uom="EA")
    db.add(second_quant); db.commit()
    destinations = {"BIN": ["B1", second_destination.bin_code], "STORAGE_LOCATION": [sl_destination.bin_code] * 2, "WAREHOUSE": [None] * 2, "PLANT": [None] * 2}[kind]
    payload = OrderCreate(transfer_type=kind, source_warehouse_code="W0", destination_warehouse_code={"BIN":"W0", "STORAGE_LOCATION":"W0", "WAREHOUSE":"W1", "PLANT":"W2"}[kind],
        source_storage_location_codes=["S0", "S1"], destination_storage_location_code="S-DEST" if kind == "STORAGE_LOCATION" else None,
        items=[dict(material_code="M1", quantity=str(qty), uom="EA", source_bin_code=source_bin, destination_bin_code=destination) for qty, source_bin, destination in zip([3, 4], ["B0", "B2"], destinations)])
    public = orders.create(svc, payload, user.id)
    order = orders.load(svc, uuid.UUID(public["id"]), user.id, "source")
    assert order.data["source_storage_location_codes"] == ["S0", "S1"]
    order.status = "RELEASED"; db.commit()
    for item, source_quant, destination in zip(order.data["items"], [quant, second_quant], destinations):
        orders.add_scan(svc, order, ScanCreate(request_id=uuid.uuid4(), order_item_id=item["id"], material_code="M1", quantity=item["quantity"], source_bin_code=item["source_bin_code"], destination_bin_code=destination, quant_id=source_quant.id), user.id)
    result = orders.post(svc, order, Execute(request_id=uuid.uuid4()), user.id, "confirm" if kind in ("BIN", "STORAGE_LOCATION") else "dispatch")
    assert result["status"] == ("COMPLETED" if kind in ("BIN", "STORAGE_LOCATION") else "IN_TRANSIT")
    db.refresh(quant); db.refresh(second_quant)
    assert quant.available_qty == 7
    assert second_quant.available_qty == 3


def test_multiple_source_locations_reject_invalid_scope_and_routes(env):
    db, svc, user, quant, mat, bins = env
    base = dict(transfer_type="WAREHOUSE", source_warehouse_code="W0", destination_warehouse_code="W1", source_storage_location_codes=["S0", "S2"], items=[dict(material_code="M1", quantity="1", uom="EA", source_bin_code="B0")])
    with pytest.raises(ConflictError, match="does not belong"):
        orders.create(svc, OrderCreate(**base), user.id)
    base["source_storage_location_codes"] = ["S1"]
    with pytest.raises(ConflictError, match="outside the selected"):
        orders.create(svc, OrderCreate(**base), user.id)
    for kind in ("BIN", "STORAGE_LOCATION"):
        base.update(transfer_type=kind, destination_warehouse_code="W0", source_storage_location_codes=["S0", "S1"])
        with pytest.raises(ConflictError, match="only for Warehouse and Plant"):
            orders.create(svc, OrderCreate(**base), user.id)


def test_date_based_order_numbers_increment_without_changing_existing_orders(env):
    from datetime import datetime, timezone
    prefix = f"TRO-{datetime.now(timezone.utc):%Y%m%d}-"
    first = make(env)
    second = make(env)
    assert first.order_no == prefix + '0001'
    assert second.order_no == prefix + '0002'
