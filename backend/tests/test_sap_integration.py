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
    SAPWarehouseOrderPayload,
    SAPWarehouseOrderItem,
    StockMovementEvent,
    StockMovementsSyncResponse,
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
