import sys
from datetime import date
from decimal import Decimal
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.oauth2_m2m import authenticate_client, create_m2m_token, decode_and_validate_m2m_token
from modules.warehouse.routers.sap_router import (
    BinStockItem,
    BinStockSyncResponse,
    SAPGoodsReceiptPayload,
    SAPGoodsReceiptItem,
    SAPTransferOrderPayload,
    SAPTransferOrderItem,
    SAPWarehouseOrderPayload,
    SAPWarehouseOrderItem,
    StockMovementEvent,
    StockMovementsSyncResponse,
    _normalize_sap_transfer_type,
)


def test_oauth_m2m_token_generation_for_orders():
    client = authenticate_client("sap_client_s4h", "sap_secret_998877")
    assert client is not None
    assert "warehouse.orders.create" in client["scopes"]

    token, expires_in = create_m2m_token("sap_client_s4h", ["warehouse.orders.create"])
    assert token is not None
    assert expires_in > 0

    payload = decode_and_validate_m2m_token(token)
    assert payload.sub == "sap_client_s4h"
    assert "warehouse.orders.create" in payload.scope


def test_sap_material_order_payload_validation():
    payload = SAPWarehouseOrderPayload(
        AUFNR="ORD-SAP-99881",
        ERDAT=date.today(),
        WERKS="PLANT-NY",
        LGNUM="WH-COLD",
        RSNUM="RES-50001",
        PROCESS_TYPE="ISSUE",
        KTEXT="Production Order Inbound from SAP",
        ITEMS=[
            SAPWarehouseOrderItem(
                MATNR="MAT-CB-10",
                MAKTX="Corrugated Box 10x10x10",
                MATKL="PACKAGING",
                MEINS="PC",
                MENGE=Decimal("150.0"),
                POSNR="00010",
                POSTX="Urgent line item",
            )
        ],
    )
    assert payload.AUFNR == "ORD-SAP-99881"
    assert payload.ITEMS[0].MENGE == Decimal("150.0")
    assert payload.PROCESS_TYPE == "ISSUE"


def test_oauth_m2m_token_generation_for_stock_sync():
    client = authenticate_client("sap_client_s4h", "sap_secret_998877")
    assert client is not None
    assert "warehouse.inventory.read" in client["scopes"]
    assert "warehouse.stock.read" in client["scopes"]
    assert "warehouse.stock.sync" in client["scopes"]

    token, expires_in = create_m2m_token("sap_client_s4h", ["warehouse.inventory.read", "warehouse.stock.read"])
    assert token is not None
    assert expires_in > 0

    payload = decode_and_validate_m2m_token(token)
    assert payload.sub == "sap_client_s4h"
    assert "warehouse.inventory.read" in payload.scope
    assert "warehouse.stock.read" in payload.scope


def test_stock_movement_models_validation():
    import uuid
    from datetime import datetime, timezone

    event = StockMovementEvent(
        event_id=uuid.uuid4(),
        transaction_no="WHTXN-20261117-0001",
        movement_category="STOCK_ADDED",
        transaction_type="PUTAWAY_CONFIRM",
        movement_code="WMSD-101",
        document_no="GR-20261117-0001",
        external_reference_no="PO-99001",
        plant_code="PLANT-NY",
        warehouse_code="WH-COLD",
        material_code="MAT-001",
        material_name="Standard Gear",
        batch_code="B202611",
        su_no=None,
        from_bin_code=None,
        to_bin_code="BIN-A-01",
        from_storage_location_code=None,
        to_storage_location_code="SL-01",
        quantity=Decimal("50.0"),
        uom="UNIT",
        posted_at=datetime.now(timezone.utc),
        status="POSTED",
        remarks="Received from SAP",
    )
    assert event.movement_category == "STOCK_ADDED"
    assert event.quantity == Decimal("50.0")

    response = StockMovementsSyncResponse(
        synced_at=datetime.now(timezone.utc),
        total_count=1,
        count=1,
        offset=0,
        limit=100,
        has_more=False,
        events=[event],
    )
    assert response.total_count == 1
    assert len(response.events) == 1


def test_bin_stock_models_validation():
    import uuid
    from datetime import datetime, timezone

    item = BinStockItem(
        quant_id=uuid.uuid4(),
        plant_code="PLANT-NY",
        plant_name="New York Plant",
        warehouse_code="WH-COLD",
        warehouse_name="Cold Storage",
        storage_location_code="SL-01",
        bin_code="BIN-A-01",
        material_code="MAT-001",
        material_name="Standard Gear",
        is_batch_managed=True,
        is_serial_managed=False,
        batch_code="B202611",
        su_no=None,
        available_qty=Decimal("40.0"),
        allocated_qty=Decimal("10.0"),
        blocked_qty=Decimal("0.0"),
        total_qty=Decimal("50.0"),
        uom="UNIT",
        last_inventory_date=None,
        expiry_date=None,
        updated_at=datetime.now(timezone.utc),
    )
    assert item.available_qty == Decimal("40.0")
    assert item.total_qty == Decimal("50.0")

    response = BinStockSyncResponse(
        synced_at=datetime.now(timezone.utc),
        total_count=1,
        count=1,
        offset=0,
        limit=200,
        has_more=False,
        items=[item],
    )
    assert response.total_count == 1
    assert response.items[0].material_code == "MAT-001"


def test_warehouse_schemas_include_transaction_id():
    from modules.warehouse.schema import WarehouseDocumentPublic
    from modules.warehouse.orders.schema import WarehouseOrderPublic

    doc_fields = WarehouseDocumentPublic.model_fields
    assert "transaction_id" in doc_fields
    assert "transaction_code" in doc_fields

    order_fields = WarehouseOrderPublic.model_fields
    assert "transaction_id" in order_fields
    assert "transaction_code" in order_fields


def test_integration_service_inbound_and_outbound_models():
    from modules.warehouse.integration.model import IntegrationInboundLog, IntegrationOutboundLog
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)
    inb = IntegrationInboundLog(
        transaction_code="INB-20261123-A1B2C3",
        source_system="SAP S/4HANA",
        event_type="GOODS_RECEIPT",
        business_reference="PO-45001",
        status="FAILED",
        http_status_code=422,
        error_message="Validation failed: BUDAT: Field required",
        received_at=now,
        processed_at=now,
    )
    assert inb.transaction_code.startswith("INB-")
    assert inb.status == "FAILED"

    outb = IntegrationOutboundLog(
        transaction_code="OUT-20261123-D4E5F6",
        target_system="SAP S/4HANA",
        event_type="GOODS_RECEIPT_POSTED",
        wms_document_no="500064368",
        status="SENT_OK",
        created_at=now,
        processed_at=now,
    )
    assert outb.transaction_code.startswith("OUT-")
    assert outb.status == "SENT_OK"


def test_sap_goods_receipt_supports_both_german_and_english_field_names():
    # 1. Traditional SAP German payload
    sap_payload = SAPGoodsReceiptPayload.model_validate({
        "MBLNR": "5000001234",
        "BUDAT": "2026-11-23",
        "LIFNR": "SUP-ACME",
        "WERKS": "PUNE",
        "LGNUM": "PUN-RM",
        "EBELN": "4500009876",
        "ITEMS": [
            {
                "MATNR": "MAT-CB-10",
                "MAKTX": "Corrugated Box 10x10x10",
                "ERFMG": 100.0,
                "ERFME": "PC",
            }
        ]
    })

    # 2. Friendly English payload
    english_payload = SAPGoodsReceiptPayload.model_validate({
        "document_no": "5000001234",
        "posting_date": "2026-11-23",
        "supplier_code": "SUP-ACME",
        "plant": "PUNE",
        "warehouse": "PUN-RM",
        "po_no": "4500009876",
        "items": [
            {
                "material_code": "MAT-CB-10",
                "material_name": "Corrugated Box 10x10x10",
                "quantity": 100.0,
                "uom": "PC",
            }
        ]
    })

    assert sap_payload.MBLNR == english_payload.MBLNR == "5000001234"
    assert sap_payload.BUDAT == english_payload.BUDAT
    assert sap_payload.WERKS == english_payload.WERKS == "PUNE"
    assert sap_payload.LGNUM == english_payload.LGNUM == "PUN-RM"
    assert sap_payload.ITEMS[0].MATNR == english_payload.ITEMS[0].MATNR == "MAT-CB-10"
    assert sap_payload.ITEMS[0].ERFMG == english_payload.ITEMS[0].ERFMG == Decimal("100.0")
    assert sap_payload.ITEMS[0].ERFME == english_payload.ITEMS[0].ERFME == "PC"


def test_sap_transfer_order_payload_supports_german_and_english_aliases():
    sap_payload = SAPTransferOrderPayload.model_validate({
        "TANUM": "4000001234",
        "TRANSFER_TYPE": "301",
        "LGNUM": "P01-WH01",
        "UMWRK": "ENP-P02",
        "LGORT": "ENP-SL01",
        "AUTO_RELEASE": True,
        "BKTXT": "Urgent plant replenishment",
        "ITEMS": [
            {
                "MATNR": "EP1011",
                "MENGE": 10,
                "MEINS": "NOS",
                "VLPLA": "BIN_01",
            }
        ],
    })
    english_payload = SAPTransferOrderPayload.model_validate({
        "external_reference_no": "4000001234",
        "transfer_type": "plant_to_plant",
        "source_warehouse_code": "P01-WH01",
        "destination_plant_code": "ENP-P02",
        "source_storage_location_code": "ENP-SL01",
        "auto_release": True,
        "remarks": "Urgent plant replenishment",
        "items": [
            {
                "material_code": "EP1011",
                "quantity": 10,
                "uom": "NOS",
                "source_bin_code": "BIN_01",
            }
        ],
    })

    assert sap_payload.TANUM == english_payload.TANUM == "4000001234"
    assert sap_payload.LGNUM == english_payload.LGNUM == "P01-WH01"
    assert sap_payload.UMWRK == english_payload.UMWRK == "ENP-P02"
    assert _normalize_sap_transfer_type(sap_payload.TRANSFER_TYPE) == "PLANT"
    assert _normalize_sap_transfer_type(english_payload.TRANSFER_TYPE) == "PLANT"
    assert sap_payload.ITEMS[0].MATNR == english_payload.ITEMS[0].MATNR == "EP1011"
    assert sap_payload.ITEMS[0].VLPLA == english_payload.ITEMS[0].VLPLA == "BIN_01"


def test_sap_transfer_order_endpoint_auth_and_creation(monkeypatch):
    import os
    import uuid
    from datetime import datetime, timezone
    from types import SimpleNamespace
    from fastapi.testclient import TestClient

    os.environ.setdefault("JWT_SECRET_KEY", "test-sap-transfer-secret")
    from app.main import app
    from modules.warehouse.routers import sap_router
    from modules.warehouse.routers.common import get_warehouse_ops_service

    client_info = authenticate_client("sap_client_s4h", "sap_secret_998877")
    assert client_info is not None
    assert "warehouse.transfers.create" in client_info["scopes"]

    captured: list[tuple[dict, str]] = []
    now = datetime.now(timezone.utc)

    def _fake_create(svc, order_create, actor_id, existing=None, *, initial_status="DRAFT"):
        captured.append((order_create.model_dump(mode="json"), initial_status))
        return {
            "id": str(uuid.uuid4()),
            "order_no": "TRO-SAPTEST0001",
            "transfer_type": order_create.transfer_type,
            "status": initial_status,
            "source_warehouse_code": order_create.source_warehouse_code,
            "destination_warehouse_code": order_create.destination_warehouse_code,
            "destination_plant_code": order_create.destination_plant_code,
            "source_storage_location_code": order_create.source_storage_location_code,
            "destination_storage_location_code": order_create.destination_storage_location_code,
            "external_reference_no": order_create.external_reference_no,
            "remarks": order_create.remarks,
            "items": [
                {
                    "id": str(uuid.uuid4()),
                    "material_code": item.material_code,
                    "quantity": str(item.quantity),
                    "uom": item.uom,
                    "source_bin_code": item.source_bin_code,
                    "executed_quantity": "0",
                    "scanned_quantity": "0",
                    "received_quantity": "0",
                    "remaining_quantity": str(item.quantity),
                    "cancelled_quantity": "0",
                }
                for item in order_create.items
            ],
            "scans": [],
            "created_at": now,
            "updated_at": now,
        }

    class _FakeIntegrationService:
        def __init__(self, _db):
            pass

        def log_inbound(self, **_kwargs):
            return SimpleNamespace(transaction_code="INB-20261208-0001")

        def dispatch_outbound(self, **_kwargs):
            return None

    monkeypatch.setattr(sap_router.transfer_orders, "create", _fake_create)
    monkeypatch.setattr(sap_router, "_resolve_sap_actor_id", lambda _db: 1)
    monkeypatch.setattr(sap_router, "IntegrationService", _FakeIntegrationService)
    app.dependency_overrides[get_warehouse_ops_service] = lambda: SimpleNamespace(_db=None)

    try:
        client = TestClient(app)
        body = {
            "TANUM": "4000001234",
            "TRANSFER_TYPE": "PLANT",
            "LGNUM": "P01-WH01",
            "UMWRK": "ENP-P02",
            "LGORT": "ENP-SL01",
            "ITEMS": [
                {
                    "MATNR": "EP1011",
                    "MENGE": 5,
                    "MEINS": "NOS",
                    "VLPLA": "BIN_01",
                }
            ],
        }

        unauth_res = client.post("/warehouse/integration/sap/transfer-order", json=body)
        assert unauth_res.status_code == 401

        wrong_scope_token, _ = create_m2m_token("sap_client_s4h", ["warehouse.stock.read"])
        forbidden_res = client.post(
            "/warehouse/integration/sap/transfer-order",
            headers={"Authorization": f"Bearer {wrong_scope_token}"},
            json=body,
        )
        assert forbidden_res.status_code == 403

        valid_token, _ = create_m2m_token("sap_client_s4h", ["warehouse.transfers.create"])
        ok_res = client.post(
            "/warehouse/integration/sap/transfer-order",
            headers={"Authorization": f"Bearer {valid_token}"},
            json=body,
        )
        assert ok_res.status_code == 201
        data = ok_res.json()
        assert data["order_no"] == "TRO-SAPTEST0001"
        assert data["status"] == "RELEASED"
        assert data["transfer_type"] == "PLANT"
        assert data["destination_plant_code"] == "ENP-P02"
        assert data["destination_warehouse_code"] is None
        assert data["external_reference_no"] == "4000001234"
        assert data["transaction_code"] == "INB-20261208-0001"
        assert len(captured) == 1
        assert captured[0][1] == "RELEASED"
    finally:
        app.dependency_overrides.clear()
