"""HTTP coverage for action request-ID echoes and unchanged stock retry semantics."""
import asyncio
import uuid
from decimal import Decimal

import httpx
import pytest
from fastapi import FastAPI
from sqlalchemy import func, select

from core.auth import CurrentUser, get_current_user
from core.permissions import invalidate_permission_cache
from db.session import get_db
from modules.warehouse.model import InventoryQuant, InventoryTransaction
from modules.warehouse.routers.transfer_orders_router import router
from modules.warehouse.transfer_order_schema import Execute, Receipt, ScanCreate
from test_transfer_orders import env, make


@pytest.fixture(autouse=True)
def clean_permission_cache():
    invalidate_permission_cache()
    yield
    invalidate_permission_cache()


def application(env):
    db, _, user, *_ = env
    app = FastAPI()
    app.include_router(router, prefix="/warehouse")
    app.include_router(router, prefix="/api/warehouse")
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        subject=str(user.id), permissions=frozenset(), claims={},
    )
    return app


def client(env):
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=application(env), raise_app_exceptions=False),
        base_url="http://test",
    )


def scan_payload(order):
    return {
        "request_id": str(uuid.uuid4()), "order_item_id": order.data["items"][0]["id"],
        "material_code": "M1", "quantity": "1", "source_bin_code": "B0", "serial_numbers": [],
    }


def ledger_count(db):
    return db.scalar(select(func.count()).select_from(InventoryTransaction))


@pytest.mark.parametrize("prefix", ["/warehouse", "/api/warehouse"])
@pytest.mark.parametrize("kind,destination", [
    ("BIN", "B1"), ("STORAGE_LOCATION", "B2"), ("WAREHOUSE", "B3"), ("PLANT", "B4"),
])
def test_action_echoes_and_retries_do_not_duplicate_stock(env, prefix, kind, destination):
    db, _, _, source_quant, material, bins = env
    order = make(env, kind, quantity="1")
    path = f"{prefix}/transfer-orders/{order.id}"
    scan = scan_payload(order)
    execute = {"request_id": str(uuid.uuid4())}
    action = "confirm" if kind in ("BIN", "STORAGE_LOCATION") else "dispatch"

    async def run():
        async with client(env) as http:
            response = await http.post(path + "/scan", json=scan)
            assert response.status_code == 200, response.text
            assert response.json()["request_id"] == scan["request_id"]
            scan_id = response.json()["scans"][0]["id"]
            response = await http.post(path + "/scan", json=scan)
            assert response.status_code == 200, response.text
            assert response.json()["request_id"] == scan["request_id"]
            assert len(response.json()["scans"]) == 1
            db.refresh(source_quant)
            assert source_quant.available_qty == Decimal("10")

            changed_scan = scan | {"quantity": "0.5"}
            response = await http.post(path + "/scan", json=changed_scan)
            assert response.status_code == 409, response.text
            assert response.json()["detail"] == "request_id was already used with different data"
            response = await http.post(path + "/" + action, json={"request_id": scan["request_id"]})
            assert response.status_code == 409, response.text
            assert ledger_count(db) == 0

            wrong_action = "dispatch" if action == "confirm" else "confirm"
            response = await http.post(path + "/" + wrong_action, json={"request_id": str(uuid.uuid4())})
            assert response.status_code == 409, response.text
            assert response.json()["detail"] == "Action is not valid for this transfer type"
            assert ledger_count(db) == 0

            response = await http.patch(path + f"/scans/{scan_id}/destination", json={"destination_bin_code": destination})
            assert response.status_code == 200, response.text
            assert "request_id" not in response.json()
            response = await http.post(path + "/" + action, json=execute)
            assert response.status_code == 200, response.text
            assert response.json()["request_id"] == execute["request_id"]
            expected_state = "COMPLETED" if action == "confirm" else "IN_TRANSIT"
            assert response.json()["status"] == expected_state
            posted_count = ledger_count(db)
            response = await http.post(path + "/" + action, json=execute)
            assert response.status_code == 200, response.text
            assert response.json()["request_id"] == execute["request_id"]
            assert ledger_count(db) == posted_count

            if action == "dispatch":
                receipt = {"request_id": str(uuid.uuid4()), "scan_id": scan_id, "destination_bin_code": destination}
                response = await http.post(path + "/receive", json=receipt | {"request_id": execute["request_id"]})
                assert response.status_code == 409, response.text
                assert ledger_count(db) == posted_count
                response = await http.post(path + "/receive", json=receipt)
                assert response.status_code == 200, response.text
                assert response.json()["request_id"] == receipt["request_id"]
                assert response.json()["status"] == "COMPLETED"
                posted_count = ledger_count(db)
                response = await http.post(path + "/receive", json=receipt)
                assert response.status_code == 200, response.text
                assert response.json()["request_id"] == receipt["request_id"]
                assert ledger_count(db) == posted_count
                response = await http.post(path + "/receive", json=receipt | {"destination_bin_code": "B0"})
                assert response.status_code == 409, response.text
                assert ledger_count(db) == posted_count

            # An old scan retry must echo that scan's ID, rather than the most recent action's ID.
            response = await http.post(path + "/scan", json=scan)
            assert response.status_code == 200, response.text
            retry = response.json()
            assert retry["request_id"] == scan["request_id"]
            assert retry["status"] == "COMPLETED"
            assert len(retry["scans"]) == 1
            assert ledger_count(db) == posted_count
            response = await http.get(path)
            assert response.status_code == 200, response.text
            assert "request_id" not in response.json()
            assert {key: value for key, value in retry.items() if key != "request_id"} == response.json()

    asyncio.run(run())
    db.refresh(source_quant)
    assert source_quant.available_qty == Decimal("9")
    target = db.scalar(select(InventoryQuant).where(
        InventoryQuant.bin_id == bins[int(destination[1:])].id,
        InventoryQuant.material_id == material.id,
    ))
    assert target.available_qty == Decimal("1")
    assert "request_id" not in order.data  # Echo is response metadata; existing action history remains the store.


def test_plan_and_read_responses_keep_their_existing_shape(env):
    body = {
        "transfer_type": "BIN", "source_warehouse_code": "W0", "destination_warehouse_code": "W0",
        "source_storage_location_code": "S0", "destination_storage_location_code": "S0",
        "items": [{"material_code": "M1", "quantity": "1", "uom": "EA", "source_bin_code": "B0"}],
    }

    async def run():
        async with client(env) as http:
            response = await http.post("/warehouse/transfer-orders", json=body)
            assert response.status_code == 201, response.text
            assert "request_id" not in response.json()
            original_item = response.json()["items"][0]["id"]
            path = "/warehouse/transfer-orders/" + response.json()["id"]
            response = await http.patch(path, json=body)
            assert response.status_code == 200, response.text
            assert "request_id" not in response.json()
            assert response.json()["items"][0]["id"] != original_item
            response = await http.post(path + "/release")
            assert response.status_code == 200, response.text
            assert "request_id" not in response.json()
            for url in (path, "/warehouse/transfer-orders?limit=20&offset=0"):
                response = await http.get(url)
                assert response.status_code == 200, response.text
                rows = response.json() if isinstance(response.json(), list) else [response.json()]
                assert all("request_id" not in row for row in rows)

    asyncio.run(run())


def test_deleted_scan_retry_echoes_original_id_without_recreating_scan(env):
    db, _, _, source_quant, *_ = env
    order = make(env, quantity="1")
    path = f"/warehouse/transfer-orders/{order.id}"
    payload = scan_payload(order)

    async def run():
        async with client(env) as http:
            response = await http.post(path + "/scan", json=payload)
            assert response.status_code == 200, response.text
            scan_id = response.json()["scans"][0]["id"]
            response = await http.delete(path + f"/scans/{scan_id}")
            assert response.status_code == 200, response.text
            assert response.json()["scans"] == []
            assert "request_id" not in response.json()
            response = await http.post(path + "/scan", json=payload)
            assert response.status_code == 200, response.text
            assert response.json()["request_id"] == payload["request_id"]
            assert response.json()["scans"] == []
            response = await http.post(path + "/cancel")
            assert response.status_code == 200, response.text
            assert "request_id" not in response.json()
            assert response.json()["status"] == "CANCELLED"

    asyncio.run(run())
    db.refresh(source_quant)
    assert source_quant.available_qty == Decimal("10")
    assert ledger_count(db) == 0


@pytest.mark.parametrize("action", ["scan", "confirm", "dispatch", "receive"])
@pytest.mark.parametrize("invalid", ["missing", None, "not-a-uuid"])
def test_action_still_requires_a_valid_client_uuid(env, action, invalid):
    db, *_ = env
    order = make(env, quantity="1")
    body = scan_payload(order) if action == "scan" else {}
    if action == "receive":
        body.update(scan_id=str(uuid.uuid4()), destination_bin_code="B3")
    if invalid == "missing":
        body.pop("request_id", None)
    else:
        body["request_id"] = invalid

    async def run():
        async with client(env) as http:
            response = await http.post(f"/warehouse/transfer-orders/{order.id}/{action}", json=body)
            assert response.status_code == 422, response.text

    asyncio.run(run())
    assert ledger_count(db) == 0
    assert order.data["scans"] == []


def test_swagger_has_distinct_action_examples_and_action_only_response_ids(env):
    contract = application(env).openapi()
    ids = []
    for prefix in ("/warehouse", "/api/warehouse"):
        for action, model in (("scan", ScanCreate), ("confirm", Execute), ("dispatch", Execute), ("receive", Receipt)):
            operation = contract["paths"][prefix + "/transfer-orders/{order_id}/" + action]["post"]
            assert operation["responses"]["200"]["content"]["application/json"]["schema"]["$ref"].endswith("/OrderActionPublic")
            example = next(iter(operation["requestBody"]["content"]["application/json"]["examples"].values()))["value"]
            model.model_validate(example)
            if prefix == "/warehouse":
                ids.append(example["request_id"])
    assert len(set(ids)) == 4
    assert "request_id" in contract["components"]["schemas"]["OrderActionPublic"]["required"]
    assert "request_id" not in contract["components"]["schemas"]["OrderPublic"]["properties"]
