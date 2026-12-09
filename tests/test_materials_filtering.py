"""Regression tests for backend material stock calculation and stock_status filtering."""
import asyncio
from decimal import Decimal

from fastapi import FastAPI
import httpx
import pytest

from core import redis_cache
from core.auth import CurrentUser, get_current_user
from core.permissions import invalidate_permission_cache
from db.session import get_db
from modules.warehouse.model import InventoryQuant, Material
from modules.warehouse.routers.materials_router import router as materials_router
from test_transfer_orders import env  # noqa: F401


@pytest.fixture(autouse=True)
def clean_permission_cache():
    invalidate_permission_cache()
    yield
    invalidate_permission_cache()


def test_materials_endpoint_filters_stock_status_and_warehouse_scope(env, monkeypatch):  # noqa: F811
    db, svc, user, quant, material, bins = env
    # Existing quant gives M1 qty=10 in W0; set reorder_level=5 -> Sufficient Stock
    material.reorder_level = Decimal("5")
    low_mat = Material(
        material_code="M-LOW",
        material_name="Low Stock Material",
        base_uom="EA",
        reorder_level=Decimal("10"),
        is_active=True,
    )
    out_mat = Material(
        material_code="M-OUT",
        material_name="Out of Stock Material",
        base_uom="EA",
        reorder_level=Decimal("10"),
        attachment_url="data:application/pdf;base64,ZmFrZQ==",
        attachment_name="spec.pdf",
        is_active=True,
    )
    db.add_all([low_mat, out_mat])
    db.flush()

    low_quant = InventoryQuant(
        plant_id=quant.plant_id,
        warehouse_id=quant.warehouse_id,
        storage_location_id=quant.storage_location_id,
        bin_id=quant.bin_id,
        material_id=low_mat.id,
        available_qty=Decimal("4"),
        uom="EA",
    )
    db.add(low_quant)
    db.commit()

    monkeypatch.setattr(redis_cache, "get_json", lambda _: None)
    monkeypatch.setattr(redis_cache, "set_json", lambda *a, **k: None)
    app = FastAPI()
    app.include_router(materials_router, prefix="/warehouse")
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        subject=str(user.id),
        permissions=frozenset(),
        claims={},
    )

    async def run():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            summary_res = await client.get("/warehouse/materials/stock-summary?warehouse_code=W0")
            assert summary_res.status_code == 200, summary_res.text
            assert summary_res.json() == {"all": 3, "sufficient": 1, "low": 1, "out": 1}

            all_res = await client.get("/warehouse/materials?warehouse_code=W0&stock_status=ALL&limit=50")
            assert all_res.status_code == 200, all_res.text
            by_code = {row["material_code"]: row for row in all_res.json()}
            assert by_code["M1"]["stock_status"] == "Sufficient Stock"
            assert Decimal(str(by_code["M1"]["available_qty"])) == Decimal("10")
            assert by_code["M-LOW"]["stock_status"] == "Low Stock"
            assert Decimal(str(by_code["M-LOW"]["available_qty"])) == Decimal("4")
            assert by_code["M-OUT"]["stock_status"] == "Out of Stock"
            assert Decimal(str(by_code["M-OUT"]["available_qty"])) == Decimal("0")

            out_res = await client.get("/warehouse/materials?warehouse_code=W0&stock_status=OUT&include_attachments=false&limit=50")
            assert out_res.status_code == 200, out_res.text
            assert [row["material_code"] for row in out_res.json()] == ["M-OUT"]
            assert out_res.json()[0]["attachment_url"] is None

            detail_res = await client.get("/warehouse/materials/M-OUT?warehouse_code=W0")
            assert detail_res.status_code == 200, detail_res.text
            assert detail_res.json()["attachment_url"] == "data:application/pdf;base64,ZmFrZQ=="

            low_res = await client.get("/warehouse/materials?warehouse_code=W0&stock_status=LOW&limit=50")
            assert low_res.status_code == 200, low_res.text
            assert [row["material_code"] for row in low_res.json()] == ["M-LOW"]

            suff_res = await client.get("/warehouse/materials?warehouse_code=W0&stock_status=SUFFICIENT&limit=50")
            assert suff_res.status_code == 200, suff_res.text
            assert [row["material_code"] for row in suff_res.json()] == ["M1"]

            search_out = await client.get("/warehouse/materials?warehouse_code=W0&stock_status=OUT&search=M1")
            assert search_out.status_code == 200
            assert search_out.json() == []

            w1_summary = await client.get("/warehouse/materials/stock-summary?warehouse_code=W1")
            assert w1_summary.status_code == 200
            assert w1_summary.json() == {"all": 3, "sufficient": 0, "low": 0, "out": 3}

    try:
        asyncio.run(run())
    finally:
        app.dependency_overrides.clear()
