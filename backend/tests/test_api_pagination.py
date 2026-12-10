from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ.setdefault("JWT_SECRET_KEY", "test-pagination-secret")

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi import Response
from fastapi.testclient import TestClient

from app.main import app
from core.auth import CurrentUser, get_current_user
from core.pagination import resolve_pagination, set_pagination_headers
from modules.warehouse.routers.common import get_warehouse_ops_service


def test_resolve_pagination_modes() -> None:
    p_default = resolve_pagination()
    assert (p_default.offset, p_default.limit, p_default.page, p_default.page_size) == (0, 20, 1, 20)

    p1 = resolve_pagination(skip=10, limit=25)
    assert (p1.offset, p1.limit, p1.page, p1.page_size) == (10, 25, 1, 25)

    p2 = resolve_pagination(offset=50, limit=25)
    assert (p2.offset, p2.limit, p2.page, p2.page_size) == (50, 25, 3, 25)

    p3 = resolve_pagination(page=3, page_size=15, limit=200)
    assert (p3.offset, p3.limit, p3.page, p3.page_size) == (30, 15, 3, 15)

    p4 = resolve_pagination(page=2, limit=20, max_limit=10)
    assert (p4.offset, p4.limit, p4.page, p4.page_size) == (10, 10, 2, 10)


def test_set_pagination_headers() -> None:
    resp = Response()
    set_pagination_headers(resp, total=45, offset=20, limit=10)
    assert resp.headers["X-Total-Count"] == "45"
    assert resp.headers["X-Page"] == "3"
    assert resp.headers["X-Page-Size"] == "10"


def test_openapi_list_endpoints_expose_pagination_params() -> None:
    schema = app.openapi()
    paths = schema["paths"]

    expected_paginated_get_paths = [
        "/warehouse/materials",
        "/warehouse/suppliers",
        "/warehouse/serials",
        "/warehouse/labels",
        "/warehouse/labels/pending-print",
        "/warehouse/inventory/quants",
        "/warehouse/inventory/empty-bins",
        "/warehouse/goods-receipts",
        "/warehouse/quality-inspections",
        "/warehouse/putaway/pending",
        "/warehouse/issues/orders",
        "/warehouse/issues/reservations",
        "/warehouse/returns/orders",
        "/warehouse/returns/reservations",
        "/warehouse/supplier-returns",
        "/warehouse/transfers/bin-to-bin",
        "/warehouse/transfers/storage-location-to-storage-location",
        "/warehouse/transfers/plant-to-plant",
        "/warehouse/tasks",
        "/warehouse/drafts",
        "/warehouse/utils/scan-history",
        "/warehouse/physical-scan/sessions",
        "/warehouse/inventory-count/documents",
        "/warehouse/reports/goods-receipts",
        "/warehouse/reports/issued-reservations",
        "/warehouse/reports/physical-inventory",
        "/admin/org-units",
        "/tasks/my-tasks",
        "/approvals/my-tasks",
        "/admin/users",
        "/admin/roles",
        "/admin/permissions",
        "/admin/features",
        "/admin/warehouses",
        "/admin/storage-locations",
        "/admin/racks",
        "/admin/bins",
        "/admin/purchase-orders",
        "/warehouse/orders",
        "/warehouse/reservations",
        "/warehouse/transfer-orders",
        "/warehouse/integration/inbound",
        "/warehouse/integration/outbound",
        "/warehouse/integration/sap/stock-movements",
        "/warehouse/integration/sap/bin-stock",
    ]

    for path in expected_paginated_get_paths:
        assert path in paths, f"Missing route {path}"
        get_op = paths[path]["get"]
        params_by_name = {p["name"]: p for p in get_op.get("parameters", [])}
        assert "limit" in params_by_name, f"Missing limit param on {path}"
        limit_default = params_by_name["limit"].get("schema", {}).get("default")
        assert limit_default == 20, f"Expected default limit=20 on {path}, got {limit_default}"
        if path in {
            "/warehouse/materials",
            "/warehouse/suppliers",
            "/warehouse/serials",
            "/warehouse/labels",
            "/warehouse/labels/pending-print",
            "/warehouse/inventory/quants",
            "/warehouse/inventory/empty-bins",
            "/warehouse/goods-receipts",
            "/warehouse/quality-inspections",
            "/warehouse/putaway/pending",
            "/warehouse/issues/orders",
            "/warehouse/issues/reservations",
            "/warehouse/returns/orders",
            "/warehouse/returns/reservations",
            "/warehouse/supplier-returns",
            "/warehouse/transfers/bin-to-bin",
            "/warehouse/transfers/storage-location-to-storage-location",
            "/warehouse/transfers/plant-to-plant",
            "/warehouse/tasks",
            "/warehouse/drafts",
            "/warehouse/utils/scan-history",
            "/warehouse/physical-scan/sessions",
            "/warehouse/inventory-count/documents",
            "/warehouse/reports/goods-receipts",
            "/warehouse/reports/issued-reservations",
            "/warehouse/reports/physical-inventory",
            "/admin/org-units",
            "/tasks/my-tasks",
            "/approvals/my-tasks",
        }:
            assert {"skip", "offset", "limit", "page", "page_size"}.issubset(params_by_name.keys()), (
                f"Missing pagination params on {path}: found {sorted(params_by_name.keys())}"
            )


def test_suppliers_endpoint_pagination_headers_and_slicing() -> None:
    captured: list[tuple[str | None, int, int]] = []

    class _DummyOpsService:
        def list_suppliers(self, search: str | None = None, offset: int = 0, limit: int = 20):
            captured.append((search, offset, limit))
            return []

    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        subject="1", permissions=frozenset(), claims={}
    )
    app.dependency_overrides[get_warehouse_ops_service] = lambda: _DummyOpsService()
    try:
        client = TestClient(app)
        res_default = client.get("/warehouse/suppliers")
        assert res_default.status_code == 200
        assert res_default.headers["X-Page"] == "1"
        assert res_default.headers["X-Page-Size"] == "20"

        res = client.get("/warehouse/suppliers?page=3&page_size=25&search=ABC")
        assert res.status_code == 200
        assert res.json() == []
        assert res.headers["X-Page"] == "3"
        assert res.headers["X-Page-Size"] == "25"
        assert captured == [(None, 0, 20), ("ABC", 50, 25)]
    finally:
        app.dependency_overrides.clear()
