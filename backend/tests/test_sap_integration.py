import sys
from datetime import date
from decimal import Decimal
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.oauth2_m2m import authenticate_client, create_m2m_token, decode_and_validate_m2m_token
from modules.warehouse.routers.sap_router import (
    SAPGoodsReceiptPayload,
    SAPGoodsReceiptItem,
    SAPWarehouseOrderPayload,
    SAPWarehouseOrderItem,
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
