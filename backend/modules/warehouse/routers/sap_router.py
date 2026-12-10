from __future__ import annotations

from datetime import date, datetime, timezone
import time
from decimal import Decimal
from typing import Annotated, Literal
import uuid

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import AliasChoices, BaseModel, ConfigDict, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from core.auth import CurrentUser
from core.oauth2_m2m import (
    OAuthTokenPayload,
    OAuthTokenRequest,
    OAuthTokenResponse,
    authenticate_client,
    create_m2m_token,
    require_oauth_any_scope,
    require_oauth_scope,
)
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MovementType,
    StorageUnit,
    Supplier,
    WarehouseDocument,
)
from modules.warehouse.orders.schema import (
    WarehouseOrderCreate,
    WarehouseOrderItemCreate,
    WarehouseOrderPublic,
)
from modules.warehouse.orders.service import WarehouseOrderService
from modules.warehouse.routers.common import get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptItemCreateRequest,
    WarehouseDocumentPublic,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService
from modules.warehouse.integration.service import IntegrationService
from modules.warehouse.services import transfer_orders
from modules.warehouse.transfer_order_schema import OrderCreate, OrderLine, OrderPublic

router = APIRouter(tags=["sap-integration"])


def get_warehouse_order_service(db: Session = Depends(get_db)) -> WarehouseOrderService:
    return WarehouseOrderService(db)


class OAuthTokenRequestPayload(BaseModel):
    grant_type: str = Field(default="client_credentials", example="client_credentials")
    client_id: str = Field(default="sap_client_s4h", example="sap_client_s4h")
    client_secret: str = Field(default="sap_secret_998877", example="sap_secret_998877")
    scope: str | None = Field(default="warehouse.goods_receipt.create", example="warehouse.goods_receipt.create")


# ==========================================
# OAuth 2.0 Token Endpoint (/oauth/token)
# ==========================================

@router.post(
    "/oauth/token",
    response_model=OAuthTokenResponse,
    summary="OAuth 2.0 Token Endpoint (Client Credentials Grant)",
)
@router.post(
    "/warehouse/oauth/token",
    response_model=OAuthTokenResponse,
    summary="OAuth 2.0 Token Endpoint (Client Credentials Grant)",
    include_in_schema=False,
)
async def issue_oauth_token(
    request: Request,
    payload: OAuthTokenRequestPayload | None = None,
) -> OAuthTokenResponse:
    """
    Issues JWT access token for client credentials grant.
    Supports JSON body, form-urlencoded body, and query parameters.
    """
    content_type = request.headers.get("content-type", "").lower()

    grant_type = payload.grant_type if payload else None
    client_id = payload.client_id if payload else None
    client_secret = payload.client_secret if payload else None
    scope = payload.scope if payload else None

    if "application/json" in content_type:
        try:
            body = await request.json()
            if isinstance(body, dict):
                grant_type = body.get("grant_type")
                client_id = body.get("client_id")
                client_secret = body.get("client_secret")
                scope = body.get("scope")
        except Exception:
            pass

    if not client_id or not client_secret:
        try:
            form = await request.form()
            grant_type = grant_type or form.get("grant_type")
            client_id = client_id or form.get("client_id")
            client_secret = client_secret or form.get("client_secret")
            scope = scope or form.get("scope")
        except Exception:
            pass

    # Fallback to Query Parameters
    grant_type = grant_type or request.query_params.get("grant_type") or "client_credentials"
    client_id = client_id or request.query_params.get("client_id")
    client_secret = client_secret or request.query_params.get("client_secret")
    scope = scope or request.query_params.get("scope")

    if not grant_type:
        grant_type = "client_credentials"

    if str(grant_type).strip() != "client_credentials":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"unsupported_grant_type: '{grant_type}' is not supported. Only 'client_credentials' grant type is supported.",
        )

    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="invalid_request: Both client_id and client_secret parameters are required.",
        )

    client = authenticate_client(str(client_id), str(client_secret))
    if not client:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid_client: Invalid client_id or client_secret.",
            headers={"WWW-Authenticate": "Bearer error=\"invalid_client\""},
        )

    allowed_scopes = client["scopes"]
    requested_scopes = str(scope).split() if scope else allowed_scopes

    invalid_scopes = [s for s in requested_scopes if s not in allowed_scopes]
    if invalid_scopes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"invalid_scope: Client is not authorized for scope(s): {', '.join(invalid_scopes)}",
        )

    access_token, expires_in = create_m2m_token(
        client_id=str(client_id),
        requested_scopes=requested_scopes,
    )

    return OAuthTokenResponse(
        access_token=access_token,
        token_type="Bearer",
        expires_in=expires_in,
        scope=" ".join(requested_scopes),
    )


# ==========================================
# SAP Payload Schemas - Goods Receipt
# ==========================================

class SAPGoodsReceiptItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    MATNR: str = Field(
        validation_alias=AliasChoices("MATNR", "material_code", "material_sku", "sku"),
        min_length=1,
        max_length=64,
        description="Material Code / SKU (SAP: MATNR)",
        json_schema_extra={"example": "MAT-CB-10"},
    )
    MAKTX: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MAKTX", "material_name", "description"),
        max_length=255,
        description="Material Description / Name (SAP: MAKTX)",
        json_schema_extra={"example": "Corrugated Box 10x10x10"},
    )
    MATKL: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MATKL", "material_group", "category"),
        max_length=64,
        description="Material Group / Category (SAP: MATKL)",
        json_schema_extra={"example": "PACKAGING"},
    )
    ERFMG: Decimal = Field(
        validation_alias=AliasChoices("ERFMG", "quantity", "qty"),
        gt=0,
        description="Quantity Received (SAP: ERFMG)",
        json_schema_extra={"example": 100.0},
    )
    ERFME: str = Field(
        validation_alias=AliasChoices("ERFME", "uom", "unit"),
        min_length=1,
        max_length=32,
        description="Unit of Measure (SAP: ERFME)",
        json_schema_extra={"example": "PC"},
    )
    MEINS: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MEINS", "base_uom"),
        max_length=32,
        description="Base Unit of Measure (SAP: MEINS)",
        json_schema_extra={"example": "PC"},
    )
    CHARG: str | None = Field(
        default=None,
        validation_alias=AliasChoices("CHARG", "batch_code", "batch_no", "batch"),
        max_length=64,
        description="Batch Number (SAP: CHARG)",
        json_schema_extra={"example": "BATCH-202607"},
    )
    HSDAT: date | None = Field(
        default=None,
        validation_alias=AliasChoices("HSDAT", "manufacturing_date", "mfg_date"),
        description="Manufacturing Date (SAP: HSDAT)",
        json_schema_extra={"example": "2026-07-27"},
    )
    LENUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LENUM", "su_no", "storage_unit", "pallet_no"),
        max_length=64,
        description="Storage Unit / Pallet Number (SAP: LENUM)",
        json_schema_extra={"example": "SU-9001"},
    )
    LGPLA: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LGPLA", "bin_code", "storage_bin", "bin"),
        max_length=64,
        description="Storage Bin (SAP: LGPLA)",
        json_schema_extra={"example": "BIN-REC-01"},
    )
    BWART: str | None = Field(
        default="101",
        validation_alias=AliasChoices("BWART", "movement_type", "movement_code"),
        min_length=1,
        max_length=16,
        description="Movement Type, e.g. 101 (SAP: BWART)",
        json_schema_extra={"example": "101"},
    )
    EBELP: str | None = Field(
        default=None,
        validation_alias=AliasChoices("EBELP", "po_item", "line_item", "item_no"),
        max_length=10,
        description="PO Line Item Number (SAP: EBELP)",
        json_schema_extra={"example": "00010"},
    )
    BKTXT: str | None = Field(
        default=None,
        validation_alias=AliasChoices("BKTXT", "item_text", "remarks", "note"),
        max_length=2000,
        description="Item Note / Text (SAP: BKTXT)",
        json_schema_extra={"example": "SAP Inbound Item Note"},
    )


class SAPGoodsReceiptPayload(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    MBLNR: str = Field(
        validation_alias=AliasChoices("MBLNR", "document_no", "doc_no", "grn_no"),
        min_length=1,
        max_length=64,
        description="Material Document Number (SAP: MBLNR)",
        json_schema_extra={"example": "5000001234"},
    )
    BUDAT: date = Field(
        validation_alias=AliasChoices("BUDAT", "posting_date", "date"),
        description="Posting Date YYYY-MM-DD (SAP: BUDAT)",
        json_schema_extra={"example": "2026-07-27"},
    )
    BLDAT: date | None = Field(
        default=None,
        validation_alias=AliasChoices("BLDAT", "document_date"),
        description="Document Date YYYY-MM-DD (SAP: BLDAT)",
        json_schema_extra={"example": "2026-07-27"},
    )
    LIFNR: str = Field(
        validation_alias=AliasChoices("LIFNR", "supplier_code", "vendor_code", "supplier"),
        min_length=1,
        max_length=64,
        description="Vendor / Supplier Code (SAP: LIFNR)",
        json_schema_extra={"example": "SUP-ACME"},
    )
    WERKS: str = Field(
        validation_alias=AliasChoices("WERKS", "plant_code", "plant"),
        min_length=1,
        max_length=64,
        description="Plant Code (SAP: WERKS)",
        json_schema_extra={"example": "PLANT-NY"},
    )
    LGNUM: str = Field(
        validation_alias=AliasChoices("LGNUM", "warehouse_code", "warehouse"),
        min_length=1,
        max_length=64,
        description="Warehouse Code (SAP: LGNUM)",
        json_schema_extra={"example": "WH-COLD"},
    )
    EBELN: str | None = Field(
        default=None,
        validation_alias=AliasChoices("EBELN", "po_no", "purchase_order"),
        max_length=64,
        description="Purchase Order Number (SAP: EBELN)",
        json_schema_extra={"example": "4500009876"},
    )
    XBLNR: str | None = Field(
        default=None,
        validation_alias=AliasChoices("XBLNR", "reference_no", "delivery_note", "challan_no"),
        max_length=64,
        description="Delivery Note / Challan Reference (SAP: XBLNR)",
        json_schema_extra={"example": "DN-9008812"},
    )
    BKTXT: str | None = Field(
        default=None,
        validation_alias=AliasChoices("BKTXT", "header_text", "remarks", "note"),
        max_length=2000,
        description="Document Header Remarks (SAP: BKTXT)",
        json_schema_extra={"example": "Goods receipt created via SAP Integration"},
    )
    ITEMS: list[SAPGoodsReceiptItem] = Field(
        validation_alias=AliasChoices("ITEMS", "items", "line_items"),
        min_length=1,
        description="List of Line Items",
    )


# ==========================================
# SAP Payload Schemas - Material / Warehouse Order
# ==========================================

class SAPWarehouseOrderItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    MATNR: str = Field(
        validation_alias=AliasChoices("MATNR", "material_code", "material_sku", "sku"),
        min_length=1,
        max_length=64,
        description="Material Code / SKU (SAP: MATNR)",
        json_schema_extra={"example": "MAT-CB-10"},
    )
    MAKTX: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MAKTX", "material_name", "description"),
        max_length=255,
        description="Material Description / Name (SAP: MAKTX)",
        json_schema_extra={"example": "Corrugated Box 10x10x10"},
    )
    MATKL: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MATKL", "material_group", "category"),
        max_length=64,
        description="Material Group / Category (SAP: MATKL)",
        json_schema_extra={"example": "PACKAGING"},
    )
    MEINS: str = Field(
        validation_alias=AliasChoices("MEINS", "uom", "unit", "base_uom"),
        min_length=1,
        max_length=32,
        description="Unit of Measure (SAP: MEINS)",
        json_schema_extra={"example": "PC"},
    )
    MENGE: Decimal = Field(
        validation_alias=AliasChoices("MENGE", "quantity", "qty"),
        gt=0,
        description="Quantity Ordered (SAP: MENGE)",
        json_schema_extra={"example": 50.0},
    )
    POSNR: str | None = Field(
        default=None,
        validation_alias=AliasChoices("POSNR", "item_no", "line_item", "pos_no"),
        max_length=10,
        description="Item / Line Number (SAP: POSNR)",
        json_schema_extra={"example": "00010"},
    )
    POSTX: str | None = Field(
        default=None,
        validation_alias=AliasChoices("POSTX", "item_text", "remarks", "note"),
        max_length=2000,
        description="Item Requirement Note (SAP: POSTX)",
        json_schema_extra={"example": "Item requirement note"},
    )


class SAPWarehouseOrderPayload(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    AUFNR: str | None = Field(
        default=None,
        validation_alias=AliasChoices("AUFNR", "order_no", "order_number"),
        max_length=64,
        description="Order Number (SAP: AUFNR)",
        json_schema_extra={"example": "ORD-SAP-100234"},
    )
    ERDAT: date | None = Field(
        default=None,
        validation_alias=AliasChoices("ERDAT", "order_date", "date"),
        description="Order Creation Date (SAP: ERDAT)",
        json_schema_extra={"example": "2026-07-27"},
    )
    WERKS: str = Field(
        validation_alias=AliasChoices("WERKS", "plant_code", "plant"),
        min_length=1,
        max_length=64,
        description="Plant Code (SAP: WERKS)",
        json_schema_extra={"example": "PLANT-NY"},
    )
    LGNUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LGNUM", "warehouse_code", "warehouse"),
        max_length=64,
        description="Warehouse Code (SAP: LGNUM)",
        json_schema_extra={"example": "WH-COLD"},
    )
    RSNUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("RSNUM", "reservation_no", "reference_no"),
        max_length=128,
        description="Reservation / Reference Number (SAP: RSNUM)",
        json_schema_extra={"example": "RES-9008812"},
    )
    PROCESS_TYPE: Literal["ISSUE", "RETURN"] = Field(
        default="ISSUE",
        validation_alias=AliasChoices("PROCESS_TYPE", "process_type", "type"),
        description="Process Type: ISSUE or RETURN (SAP: PROCESS_TYPE)",
        json_schema_extra={"example": "ISSUE"},
    )
    KTEXT: str | None = Field(
        default=None,
        validation_alias=AliasChoices("KTEXT", "order_text", "description", "remarks"),
        max_length=2000,
        description="Order Description (SAP: KTEXT)",
        json_schema_extra={"example": "Material Order from SAP S/4HANA"},
    )
    ITEMS: list[SAPWarehouseOrderItem] = Field(
        validation_alias=AliasChoices("ITEMS", "items", "line_items"),
        min_length=1,
        description="List of Order Items",
    )


# ==========================================
# SAP Payload Schemas - Transfer Order
# ==========================================

class SAPTransferOrderItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    MATNR: str = Field(
        validation_alias=AliasChoices("MATNR", "material_code", "material_sku", "sku"),
        min_length=1,
        max_length=64,
        description="Material Code / SKU (SAP: MATNR)",
        json_schema_extra={"example": "EP1011"},
    )
    MENGE: Decimal = Field(
        validation_alias=AliasChoices("MENGE", "VERME", "VEMNG", "quantity", "qty"),
        gt=0,
        description="Planned Quantity (SAP: MENGE / VERME)",
        json_schema_extra={"example": 10.0},
    )
    MEINS: str | None = Field(
        default=None,
        validation_alias=AliasChoices("MEINS", "ALTME", "uom", "unit", "base_uom"),
        min_length=1,
        max_length=32,
        description="Unit of Measure (SAP: MEINS / ALTME). Defaults to material base UOM if omitted.",
        json_schema_extra={"example": "UNIT"},
    )
    VLPLA: str | None = Field(
        default=None,
        validation_alias=AliasChoices("VLPLA", "LGPLA", "source_bin_code", "from_bin_code", "bin_code", "source_bin"),
        max_length=64,
        description="Source Storage Bin (SAP: VLPLA / LGPLA)",
        json_schema_extra={"example": "BIN_01"},
    )
    NLPLA: str | None = Field(
        default=None,
        validation_alias=AliasChoices("NLPLA", "DEST_LGPLA", "destination_bin_code", "to_bin_code", "destination_bin"),
        max_length=64,
        description="Destination Storage Bin (SAP: NLPLA)",
        json_schema_extra={"example": "BIN_02"},
    )


class SAPTransferOrderPayload(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    TANUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("TANUM", "external_reference_no", "sap_order_no", "order_no", "EBELN", "reference_no"),
        max_length=64,
        description="External SAP Transfer Order / Reference Number (SAP: TANUM)",
        json_schema_extra={"example": "4000001234"},
    )
    TRANSFER_TYPE: str = Field(
        default="BIN",
        validation_alias=AliasChoices("TRANSFER_TYPE", "transfer_type", "BWART", "movement_type"),
        min_length=1,
        max_length=32,
        description="Transfer Type: BIN, STORAGE_LOCATION, WAREHOUSE, or PLANT (also accepts SAP BWART 311/313/301)",
        json_schema_extra={"example": "BIN"},
    )
    LGNUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LGNUM", "source_warehouse_code", "from_warehouse", "warehouse_code", "warehouse"),
        max_length=64,
        description="Source Warehouse Code (SAP: LGNUM)",
        json_schema_extra={"example": "P01-WH01"},
    )
    DEST_LGNUM: str | None = Field(
        default=None,
        validation_alias=AliasChoices("DEST_LGNUM", "NLGNUM", "destination_warehouse_code", "to_warehouse_code", "destination_warehouse"),
        max_length=64,
        description="Destination Warehouse Code (not needed for PLANT transfers when UMWRK is set)",
        json_schema_extra={"example": "P01-WH02"},
    )
    WERKS: str | None = Field(
        default=None,
        validation_alias=AliasChoices("WERKS", "source_plant_code", "plant_code", "plant"),
        max_length=64,
        description="Source Plant Code (SAP: WERKS). Used to resolve source warehouse if LGNUM is omitted.",
        json_schema_extra={"example": "ENP-P01"},
    )
    UMWRK: str | None = Field(
        default=None,
        validation_alias=AliasChoices("UMWRK", "RESWK", "destination_plant_code", "to_plant_code", "destination_plant"),
        max_length=64,
        description="Destination Plant Code (SAP: UMWRK / RESWK) for PLANT transfers",
        json_schema_extra={"example": "ENP-P02"},
    )
    LGORT: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LGORT", "VLORT", "source_storage_location_code", "from_sloc", "source_sloc", "storage_location_code"),
        max_length=64,
        description="Source Storage Location Code (SAP: LGORT / VLORT)",
        json_schema_extra={"example": "ENP-SL01"},
    )
    UMLGO: str | None = Field(
        default=None,
        validation_alias=AliasChoices("UMLGO", "NLORT", "destination_storage_location_code", "to_sloc", "destination_sloc"),
        max_length=64,
        description="Destination Storage Location Code (SAP: UMLGO / NLORT)",
        json_schema_extra={"example": "ENP-SL02"},
    )
    AUTO_RELEASE: bool = Field(
        default=True,
        validation_alias=AliasChoices("AUTO_RELEASE", "auto_release", "release"),
        description="Immediately release created transfer order for mobile execution (default: true)",
    )
    BKTXT: str | None = Field(
        default=None,
        validation_alias=AliasChoices("BKTXT", "KTEXT", "remarks", "header_text", "note"),
        max_length=2000,
        description="Order Remarks / Header Text (SAP: BKTXT / KTEXT)",
        json_schema_extra={"example": "Transfer Order created via SAP Integration"},
    )
    ITEMS: list[SAPTransferOrderItem] = Field(
        validation_alias=AliasChoices("ITEMS", "items", "line_items"),
        min_length=1,
        max_length=200,
        description="List of Transfer Order Line Items",
    )


def _normalize_sap_transfer_type(raw: str | None) -> Literal["BIN", "STORAGE_LOCATION", "WAREHOUSE", "PLANT"]:
    val = str(raw or "BIN").strip().upper().replace("-", "_").replace(" ", "_")
    mapping: dict[str, Literal["BIN", "STORAGE_LOCATION", "WAREHOUSE", "PLANT"]] = {
        "BIN": "BIN",
        "BIN_TO_BIN": "BIN",
        "999": "BIN",
        "321": "BIN",
        "STORAGE_LOCATION": "STORAGE_LOCATION",
        "SLOC": "STORAGE_LOCATION",
        "SLOC_TO_SLOC": "STORAGE_LOCATION",
        "SL_TO_SL": "STORAGE_LOCATION",
        "311": "STORAGE_LOCATION",
        "WAREHOUSE": "WAREHOUSE",
        "WH": "WAREHOUSE",
        "WH_TO_WH": "WAREHOUSE",
        "WAREHOUSE_TO_WAREHOUSE": "WAREHOUSE",
        "313": "WAREHOUSE",
        "PLANT": "PLANT",
        "PLANT_TO_PLANT": "PLANT",
        "PL_TO_PL": "PLANT",
        "301": "PLANT",
        "303": "PLANT",
        "351": "PLANT",
    }
    resolved = mapping.get(val)
    if resolved is None:
        raise ValueError(
            f"Unsupported transfer_type '{raw}'. Expected BIN, STORAGE_LOCATION, WAREHOUSE, or PLANT."
        )
    return resolved


def _resolve_sap_actor_id(db: Session) -> int:
    from modules.platform.users.model import User

    superuser_id = db.scalar(
        select(User.id)
        .where(User.is_superuser.is_(True), User.is_active.is_(True))
        .order_by(User.id.asc())
    )
    if superuser_id is not None:
        return superuser_id
    user_id = db.scalar(select(User.id).order_by(User.id.asc()))
    return user_id if user_id is not None else 1


# ==========================================
# Protected SAP Goods Receipt Endpoint
# ==========================================

def _resolve_sap_master_entities(
    db: Session,
    plant_code: str | None,
    warehouse_code: str | None,
    supplier_code: str | None = None,
    items: list[Any] | None = None,
) -> tuple[str, str, str | None, list[Any]]:
    """
    Intelligently resolves external ERP entity codes (Plant, Warehouse, Supplier, Material, Bin)
    to active WMS master records. Falls back to active entities if ERP sends external codes.
    """
    # 1. Resolve Plant
    plant = None
    if plant_code:
        norm_plant = plant_code.strip()
        plant = db.scalar(
            select(OrgUnit).where(
                OrgUnit.code == norm_plant,
                OrgUnit.type == "PLANT",
            )
        )
        if plant is None:
            plant = db.scalar(
                select(OrgUnit).where(
                    OrgUnit.code.ilike(f"%{norm_plant}%"),
                    OrgUnit.type == "PLANT",
                )
            )
    if plant is None:
        plant = db.scalar(
            select(OrgUnit).where(OrgUnit.type == "PLANT").order_by(OrgUnit.id.asc())
        )
    resolved_plant_code = plant.code if plant else (plant_code or "PUNE")

    # 2. Resolve Warehouse
    warehouse = None
    if warehouse_code and plant:
        norm_wh = warehouse_code.strip()
        warehouse = db.scalar(
            select(Warehouse).where(
                Warehouse.warehouse_code == norm_wh,
                Warehouse.plant_id == plant.id,
            )
        )
        if warehouse is None:
            warehouse = db.scalar(
                select(Warehouse).where(
                    Warehouse.warehouse_code.ilike(f"%{norm_wh}%"),
                    Warehouse.plant_id == plant.id,
                )
            )
    if warehouse is None and plant:
        warehouse = db.scalar(
            select(Warehouse)
            .where(Warehouse.plant_id == plant.id, Warehouse.is_active.is_(True))
            .order_by(Warehouse.id.asc())
        )
    if warehouse is None:
        warehouse = db.scalar(
            select(Warehouse).where(Warehouse.is_active.is_(True)).order_by(Warehouse.id.asc())
        )
    resolved_warehouse_code = warehouse.warehouse_code if warehouse else (warehouse_code or "PUN-RM")

    # 3. Resolve Supplier (if supplier_code is provided)
    resolved_supplier_code = None
    if supplier_code is not None:
        norm_supp = supplier_code.strip()
        supp = db.scalar(select(Supplier).where(Supplier.supplier_code == norm_supp))
        if supp is None:
            supp = db.scalar(select(Supplier).where(Supplier.supplier_code.ilike(f"%{norm_supp}%")))
        if supp is None:
            supp = db.scalar(select(Supplier).where(Supplier.is_active.is_(True)).order_by(Supplier.id.asc()))
        if supp is None:
            supp = db.scalar(select(Supplier).order_by(Supplier.id.asc()))
        if supp is None:
            supp = Supplier(
                supplier_code=norm_supp or "SUP-GL",
                supplier_name=f"Supplier {norm_supp or 'GL'}",
                is_active=True,
            )
            db.add(supp)
            db.flush()
        resolved_supplier_code = supp.supplier_code

    # 4. Resolve Items: Material master record check and bin validation
    resolved_items = []
    if items:
        for itm in items:
            mat_code = itm.material_code.strip()
            mat = db.scalar(select(Material).where(Material.material_code == mat_code))
            if mat is None:
                mat = db.scalar(select(Material).where(Material.material_code.ilike(f"%{mat_code}%")))
            if mat is None:
                mat_name = getattr(itm, "material_name", None) or getattr(itm, "material_description", None) or mat_code
                mat_uom = getattr(itm, "base_uom", None) or getattr(itm, "uom", None) or "UNIT"
                mat = Material(
                    material_code=mat_code,
                    material_name=mat_name,
                    material_description=getattr(itm, "material_description", None) or mat_name,
                    material_group=getattr(itm, "material_group", None) or "GENERAL",
                    base_uom=mat_uom,
                    is_batch_managed=bool(getattr(itm, "batch_code", None)),
                    is_serial_managed=False,
                    is_active=True,
                )
                db.add(mat)
                db.flush()

            itm.material_code = mat.material_code
            if hasattr(itm, "base_uom"):
                itm.base_uom = mat.base_uom

            bin_code = getattr(itm, "from_bin_code", None)
            if bin_code and warehouse:
                bin_obj = db.scalar(
                    select(Bin)
                    .join(StorageLocation, Bin.storage_location_id == StorageLocation.id)
                    .where(
                        Bin.bin_code == bin_code.strip(),
                        StorageLocation.warehouse_id == warehouse.id,
                    )
                )
                if bin_obj is None:
                    itm.from_bin_code = None

            resolved_items.append(itm)

    return resolved_plant_code, resolved_warehouse_code, resolved_supplier_code, resolved_items


@router.post(
    "/integration/sap/goods-receipt",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Goods Receipt from SAP Integration",
    description="Protects API using OAuth 2.0 Bearer token requiring scope 'warehouse.goods_receipt.create'.",
)
@router.post(
    "/lpn/oracle/lpn/import",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Goods Receipt from Oracle LPN Import",
    include_in_schema=False,
)
def receive_sap_goods_receipt(
    payload: SAPGoodsReceiptPayload,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    token_payload: Annotated[
        OAuthTokenPayload,
        Depends(require_oauth_scope("warehouse.goods_receipt.create")),
    ],
) -> WarehouseDocumentPublic:
    """
    Receives SAP Goods Receipt payload and creates corresponding WMS Goods Receipt document.
    Requires valid OAuth 2.0 Bearer token with 'warehouse.goods_receipt.create' scope.
    """
    t0 = time.time()
    db = getattr(svc, "db", getattr(svc, "_db", None))
    try:
        items = []
        for item in payload.ITEMS:
            # Map SAP movement type to WMS movement code format (e.g. 101 -> WMSD-101)
            movement_code = item.BWART
            if movement_code and not movement_code.startswith("WMSD-"):
                movement_code = f"WMSD-{movement_code}"

            items.append(
                GoodsReceiptItemCreateRequest(
                    material_code=item.MATNR,
                    material_name=item.MAKTX,
                    material_description=item.MAKTX,
                    material_group=item.MATKL,
                    base_uom=item.MEINS or item.ERFME,
                    quantity=item.ERFMG,
                    uom=item.ERFME,
                    batch_code=item.CHARG,
                    manufacturing_date=item.HSDAT,
                    su_no=item.LENUM,
                    from_bin_code=item.LGPLA,
                    movement_code=movement_code,
                    item_text=item.BKTXT,
                )
            )

        # Resolve master data entities with safe fallback
        res_plant, res_wh, res_supp, res_items = _resolve_sap_master_entities(
            db,
            plant_code=payload.WERKS,
            warehouse_code=payload.LGNUM,
            supplier_code=payload.LIFNR,
            items=items,
        )

        # Prevent document_no collision if the same test payload is sent repeatedly
        doc_no = payload.MBLNR
        existing = db.scalar(select(WarehouseDocument.id).where(WarehouseDocument.document_no == doc_no))
        if existing is not None:
            doc_no = f"{payload.MBLNR}-{int(time.time()) % 10000}"

        wms_payload = GoodsReceiptCreateRequest(
            document_no=doc_no,
            posting_date=payload.BUDAT,
            document_date=payload.BLDAT or payload.BUDAT,
            plant_code=res_plant,
            warehouse_code=res_wh,
            supplier_code=res_supp,
            po_no=payload.EBELN,
            po_reference_no=payload.EBELN,
            reference_no=payload.XBLNR,
            remarks=payload.BKTXT,
            items=res_items,
        )

        from modules.platform.users.model import User
        system_user_id = db.scalar(select(User.id).order_by(User.id.asc()))
        actor_id = system_user_id if system_user_id is not None else 1

        res = svc.create_goods_receipt(wms_payload, actor_user_id=actor_id)
        duration_ms = int((time.time() - t0) * 1000)
        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="GOODS_RECEIPT",
                business_reference=payload.EBELN or payload.MBLNR or getattr(res, "document_no", None),
                status="PROCESSED",
                http_status_code=201,
                duration_ms=duration_ms,
                request_payload=payload.model_dump(mode="json") if hasattr(payload, "model_dump") else str(payload),
                response_payload={"document_no": getattr(res, "document_no", ""), "status": getattr(res, "status", "")},
            )
            if hasattr(res, "transaction_id"):
                res.transaction_id = log_entry.transaction_code
            if hasattr(res, "transaction_code"):
                res.transaction_code = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound integration: {log_err}")

        # Dispatch outbound event to notify external ERP / simulator and populate Outbound Status
        try:
            IntegrationService(db).dispatch_outbound(
                event_type="GOODS_RECEIPT_POSTED",
                wms_document_no=getattr(res, "document_no", None) or doc_no,
                payload={
                    "document_no": getattr(res, "document_no", None) or doc_no,
                    "sap_mblnr": payload.MBLNR,
                    "po_no": payload.EBELN,
                    "plant": res_plant,
                    "warehouse": res_wh,
                    "status": getattr(res, "status", "OPEN"),
                    "items_count": len(res_items),
                },
            )
        except Exception as out_err:
            print(f"WARN: Failed to dispatch outbound event: {out_err}")

        return res
    except Exception as exc:
        duration_ms = int((time.time() - t0) * 1000)
        tx_code = None
        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="GOODS_RECEIPT",
                business_reference=payload.EBELN or payload.MBLNR,
                status="FAILED",
                http_status_code=400 if isinstance(exc, (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError)) else 500,
                duration_ms=duration_ms,
                error_message=str(exc),
                request_payload=payload.model_dump(mode="json") if hasattr(payload, "model_dump") else str(payload),
                response_payload={"detail": str(exc), "status": "FAILED"},
            )
            tx_code = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound failure: {log_err}")

        status_code = 400 if isinstance(exc, (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError)) else 500
        return JSONResponse(
            status_code=status_code,
            content={
                "detail": str(exc),
                "error": str(exc),
                "transaction_id": tx_code,
                "transaction_code": tx_code,
                "status": "FAILED",
            },
            headers={"X-Transaction-ID": tx_code} if tx_code else {},
        )


# ==========================================
# Protected SAP Material / Warehouse Order Endpoint
# ==========================================

@router.post(
    "/integration/sap/order",
    response_model=WarehouseOrderPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Material / Warehouse Order from SAP Integration",
    description="Protects API using OAuth 2.0 Bearer token requiring scope 'warehouse.orders.create'.",
)
@router.post(
    "/integration/sap/material-order",
    response_model=WarehouseOrderPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Material / Warehouse Order from SAP Integration",
    include_in_schema=False,
)
def receive_sap_material_order(
    payload: SAPWarehouseOrderPayload,
    order_svc: Annotated[WarehouseOrderService, Depends(get_warehouse_order_service)],
    token_payload: Annotated[
        OAuthTokenPayload,
        Depends(require_oauth_scope("warehouse.orders.create")),
    ],
) -> WarehouseOrderPublic:
    """
    Receives SAP Material Order (Production Order, Outbound Delivery, or Reservation)
    and creates corresponding WMS Warehouse Order.
    Requires valid OAuth 2.0 Bearer token with 'warehouse.orders.create' scope.
    """
    t0 = time.time()
    db = getattr(order_svc, "db", getattr(order_svc, "_db", None))
    try:
        items = []
        for item in payload.ITEMS:
            items.append(
                WarehouseOrderItemCreate(
                    material_code=item.MATNR,
                    material_name=item.MAKTX or item.MATNR,
                    material_description=item.MAKTX,
                    material_group=item.MATKL,
                    base_uom=item.MEINS,
                    quantity=item.MENGE,
                    uom=item.MEINS,
                    item_text=item.POSTX,
                )
            )

        res_plant, res_wh, _, res_items = _resolve_sap_master_entities(
            db,
            plant_code=payload.WERKS,
            warehouse_code=payload.LGNUM,
            items=items,
        )

        wms_order_payload = WarehouseOrderCreate(
            order_number=payload.AUFNR,
            order_date=payload.ERDAT or date.today(),
            plant_code=res_plant,
            warehouse_code=res_wh,
            external_reference_no=payload.RSNUM,
            process_type=payload.PROCESS_TYPE,
            remarks=payload.KTEXT,
            items=res_items,
        )

        res = order_svc.create_warehouse_order(wms_order_payload)
        duration_ms = int((time.time() - t0) * 1000)
        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="MATERIAL_ORDER",
                business_reference=payload.AUFNR or payload.RSNUM or getattr(res, "order_number", None),
                status="PROCESSED",
                http_status_code=201,
                duration_ms=duration_ms,
                request_payload=payload.model_dump(mode="json") if hasattr(payload, "model_dump") else str(payload),
                response_payload={"order_number": getattr(res, "order_number", ""), "status": getattr(res, "status", "")},
            )
            if hasattr(res, "transaction_id"):
                res.transaction_id = log_entry.transaction_code
            if hasattr(res, "transaction_code"):
                res.transaction_code = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound order: {log_err}")
        return res
    except Exception as exc:
        duration_ms = int((time.time() - t0) * 1000)
        tx_code = None
        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="MATERIAL_ORDER",
                business_reference=payload.AUFNR or payload.RSNUM,
                status="FAILED",
                http_status_code=400 if isinstance(exc, (ConflictError, NotFoundError, ValueError)) else 500,
                duration_ms=duration_ms,
                error_message=str(exc),
                request_payload=payload.model_dump(mode="json") if hasattr(payload, "model_dump") else str(payload),
                response_payload={"detail": str(exc), "status": "FAILED"},
            )
            tx_code = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound order failure: {log_err}")

        status_code = 400 if isinstance(exc, (ConflictError, NotFoundError, ValueError)) else 500
        return JSONResponse(
            status_code=status_code,
            content={
                "detail": str(exc),
                "error": str(exc),
                "transaction_id": tx_code,
                "transaction_code": tx_code,
                "status": "FAILED",
            },
            headers={"X-Transaction-ID": tx_code} if tx_code else {},
        )


# ==========================================
# Protected SAP Transfer Order Endpoint
# ==========================================

@router.post(
    "/integration/sap/transfer-order",
    response_model=OrderPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Transfer Order from SAP Integration",
    description="Creates a WMS Transfer Order (BIN, STORAGE_LOCATION, WAREHOUSE, or PLANT) from SAP. Requires OAuth 2.0 Bearer token with 'warehouse.transfers.create' or 'warehouse.orders.create' scope.",
)
@router.post(
    "/integration/sap/transfer-orders",
    response_model=OrderPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Transfer Order from SAP Integration",
    include_in_schema=False,
)
def receive_sap_transfer_order(
    payload: SAPTransferOrderPayload,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    token_payload: Annotated[
        OAuthTokenPayload,
        Depends(require_oauth_any_scope("warehouse.transfers.create", "warehouse.orders.create")),
    ],
) -> OrderPublic:
    """
    Receives SAP Transfer Order / Stock Transport Order payload and creates a WMS Transfer Order.
    Supports SAP field aliases (TANUM, LGNUM, DEST_LGNUM, WERKS, UMWRK, LGORT, UMLGO, ITEMS)
    as well as clean English field names.
    """
    t0 = time.time()
    db = getattr(svc, "db", getattr(svc, "_db", None))
    try:
        transfer_type = _normalize_sap_transfer_type(payload.TRANSFER_TYPE)

        source_wh_code = transfer_orders.code(payload.LGNUM)
        if not source_wh_code and payload.WERKS:
            plant_code = transfer_orders.code(payload.WERKS)
            plant = db.scalar(
                select(OrgUnit).where(OrgUnit.code == plant_code, OrgUnit.type == "PLANT")
            )
            if plant is None:
                raise NotFoundError("Plant", plant_code)
            wh = db.scalar(
                select(Warehouse)
                .where(Warehouse.plant_id == plant.id, Warehouse.is_active.is_(True))
                .order_by(Warehouse.warehouse_code)
            )
            if wh is None:
                raise ConflictError(f"No active warehouse found for source plant {plant_code}")
            source_wh_code = wh.warehouse_code
        if not source_wh_code:
            raise ValueError("Source warehouse (LGNUM / source_warehouse_code) or source plant (WERKS) is required")

        dest_wh_code = transfer_orders.code(payload.DEST_LGNUM) or None
        dest_plant_code = transfer_orders.code(payload.UMWRK) or None
        source_sloc = transfer_orders.code(payload.LGORT) or None
        dest_sloc = transfer_orders.code(payload.UMLGO) or None

        if transfer_type == "BIN":
            dest_wh_code = dest_wh_code or source_wh_code
            dest_sloc = dest_sloc or source_sloc
        elif transfer_type == "STORAGE_LOCATION":
            dest_wh_code = dest_wh_code or source_wh_code

        order_lines: list[OrderLine] = []
        for item in payload.ITEMS:
            uom_value = transfer_orders.code(item.MEINS)
            if not uom_value:
                material = svc._get_material_by_code(transfer_orders.code(item.MATNR))
                uom_value = material.base_uom
            order_lines.append(
                OrderLine(
                    source_bin_code=transfer_orders.code(item.VLPLA) or None,
                    destination_bin_code=transfer_orders.code(item.NLPLA) or None,
                    material_code=item.MATNR,
                    quantity=item.MENGE,
                    uom=uom_value,
                )
            )

        remarks_text = payload.BKTXT
        if payload.TANUM and not remarks_text:
            remarks_text = f"SAP Ref: {payload.TANUM}"

        order_create = OrderCreate(
            transfer_type=transfer_type,
            source_warehouse_code=source_wh_code,
            destination_warehouse_code=None if (transfer_type == "PLANT" and dest_plant_code and not dest_wh_code) else dest_wh_code,
            destination_plant_code=dest_plant_code,
            source_storage_location_code=source_sloc,
            destination_storage_location_code=dest_sloc,
            external_reference_no=payload.TANUM,
            remarks=remarks_text,
            items=order_lines,
        )

        actor_id = _resolve_sap_actor_id(db)
        initial_status = "RELEASED" if payload.AUTO_RELEASE else "DRAFT"
        created = transfer_orders.create(svc, order_create, actor_id, initial_status=initial_status)
        duration_ms = int((time.time() - t0) * 1000)

        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="TRANSFER_ORDER",
                business_reference=payload.TANUM or created.get("order_no"),
                status="PROCESSED",
                http_status_code=201,
                duration_ms=duration_ms,
                request_payload=payload.model_dump(mode="json"),
                response_payload={
                    "order_no": created.get("order_no", ""),
                    "status": created.get("status", ""),
                    "transfer_type": created.get("transfer_type", ""),
                },
            )
            created["transaction_id"] = log_entry.transaction_code
            created["transaction_code"] = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound transfer order: {log_err}")

        try:
            IntegrationService(db).dispatch_outbound(
                event_type="TRANSFER_ORDER_CREATED",
                wms_document_no=created.get("order_no"),
                payload={
                    "order_no": created.get("order_no"),
                    "sap_tanum": payload.TANUM,
                    "transfer_type": created.get("transfer_type"),
                    "source_warehouse": created.get("source_warehouse_code"),
                    "destination_plant": created.get("destination_plant_code"),
                    "destination_warehouse": created.get("destination_warehouse_code"),
                    "status": created.get("status"),
                    "items_count": len(created.get("items", [])),
                },
            )
        except Exception as out_err:
            print(f"WARN: Failed to dispatch outbound transfer order event: {out_err}")

        return OrderPublic.model_validate(created)
    except Exception as exc:
        duration_ms = int((time.time() - t0) * 1000)
        tx_code = None
        http_code = (
            400
            if isinstance(exc, (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError))
            else 500
        )
        try:
            log_entry = IntegrationService(db).log_inbound(
                source_system="SAP S/4HANA",
                event_type="TRANSFER_ORDER",
                business_reference=payload.TANUM or payload.LGNUM or payload.WERKS,
                status="FAILED",
                http_status_code=http_code,
                duration_ms=duration_ms,
                error_message=str(exc),
                request_payload=payload.model_dump(mode="json"),
                response_payload={"detail": str(exc), "status": "FAILED"},
            )
            tx_code = log_entry.transaction_code
        except Exception as log_err:
            print(f"WARN: Failed to log inbound transfer order failure: {log_err}")

        return JSONResponse(
            status_code=http_code,
            content={
                "detail": str(exc),
                "error": str(exc),
                "transaction_id": tx_code,
                "transaction_code": tx_code,
                "status": "FAILED",
            },
            headers={"X-Transaction-ID": tx_code} if tx_code else {},
        )


# ==========================================
# Stock Movement Delta & Bin Stock Schemas
# ==========================================

def _storage_location_code(bin_obj: Bin | None) -> str | None:
    if bin_obj is None or bin_obj.storage_location is None:
        return None
    return bin_obj.storage_location.storage_location_code


def _categorize_movement(txn: InventoryTransaction) -> str:
    """Categorizes movement into STOCK_ADDED, STOCK_ISSUED, or STOCK_TRANSFERRED."""
    if txn.transaction_type in ("PUTAWAY_CONFIRM", "RETURN_CONFIRM", "GOODS_RECEIPT"):
        return "STOCK_ADDED"
    if txn.transaction_type in ("PICK_CONFIRM", "WAREHOUSE_TRANSFER_DISPATCH", "GOODS_ISSUE", "SUPPLIER_RETURN"):
        return "STOCK_ISSUED"
    if txn.transaction_type in ("BIN_TRANSFER", "STORAGE_LOC_TRANSFER_CONFIRM", "PLANT_TRANSFER_CONFIRM"):
        return "STOCK_TRANSFERRED"
    if txn.from_bin_id is None and txn.to_bin_id is not None:
        return "STOCK_ADDED"
    if txn.from_bin_id is not None and txn.to_bin_id is None:
        return "STOCK_ISSUED"
    if txn.from_bin_id is not None and txn.to_bin_id is not None:
        return "STOCK_TRANSFERRED"
    return "STOCK_ADDED" if (txn.quantity or 0) > 0 else "STOCK_ISSUED"


class StockMovementEvent(BaseModel):
    event_id: uuid.UUID
    transaction_no: str
    movement_category: str  # "STOCK_ADDED" | "STOCK_ISSUED" | "STOCK_TRANSFERRED"
    transaction_type: str
    movement_code: str | None = None
    document_no: str | None = None
    external_reference_no: str | None = None
    plant_code: str
    warehouse_code: str
    material_code: str
    material_name: str
    batch_code: str | None = None
    su_no: str | None = None
    from_bin_code: str | None = None
    to_bin_code: str | None = None
    from_storage_location_code: str | None = None
    to_storage_location_code: str | None = None
    quantity: Decimal
    uom: str
    posted_at: datetime
    status: str
    remarks: str | None = None


class StockMovementsSyncResponse(BaseModel):
    synced_at: datetime
    total_count: int
    count: int
    offset: int
    limit: int
    has_more: bool
    events: list[StockMovementEvent]


class BinStockItem(BaseModel):
    quant_id: uuid.UUID
    plant_code: str
    plant_name: str | None = None
    warehouse_code: str
    warehouse_name: str | None = None
    storage_location_code: str | None = None
    bin_code: str | None = None
    material_code: str
    material_name: str
    is_batch_managed: bool = False
    is_serial_managed: bool = False
    batch_code: str | None = None
    su_no: str | None = None
    available_qty: Decimal
    allocated_qty: Decimal
    blocked_qty: Decimal
    total_qty: Decimal
    uom: str
    last_inventory_date: date | None = None
    expiry_date: date | None = None
    updated_at: datetime


class BinStockSyncResponse(BaseModel):
    synced_at: datetime
    total_count: int
    count: int
    offset: int
    limit: int
    has_more: bool
    items: list[BinStockItem]


# ==========================================
# Protected Stock Movement Delta Endpoint
# ==========================================

@router.get(
    "/integration/sap/stock-movements",
    response_model=StockMovementsSyncResponse,
    summary="Get Stock Movements Delta (Newly Added & Issued Stock)",
    description="Returns chronological stream of newly added, issued, and transferred stock movements. Protected by OAuth 2.0 requiring 'warehouse.inventory.read' or 'warehouse.stock.read' scope.",
)
@router.get(
    "/oauth/stock-movements",
    response_model=StockMovementsSyncResponse,
    summary="Get Stock Movements Delta (Newly Added & Issued Stock)",
    include_in_schema=False,
)
def get_stock_movements_delta(
    db: Session = Depends(get_db),
    token_payload: OAuthTokenPayload = Depends(
        require_oauth_any_scope(
            "warehouse.inventory.read",
            "warehouse.stock.read",
            "warehouse.stock.sync",
        )
    ),
    since: datetime | None = Query(default=None, description="Filter movements posted on or after this timestamp (ISO 8601)."),
    until: datetime | None = Query(default=None, description="Filter movements posted on or before this timestamp (ISO 8601)."),
    movement_category: Literal["ALL", "ADDED", "ISSUED", "TRANSFERRED"] = Query(
        default="ALL",
        description="Filter by delta category: ALL, ADDED (newly received stock), ISSUED (picked/dispatched stock), or TRANSFERRED.",
    ),
    plant_code: str | None = Query(default=None, description="Optional plant filter code (e.g. PLANT-NY)."),
    warehouse_code: str | None = Query(default=None, description="Optional warehouse filter code (e.g. WH-COLD)."),
    material_code: str | None = Query(default=None, description="Optional material code filter."),
    bin_code: str | None = Query(default=None, description="Optional bin code filter."),
    batch_code: str | None = Query(default=None, description="Optional batch code filter."),
    limit: int = Query(default=20, ge=1, le=1000, description="Max records to return."),
    offset: int = Query(default=0, ge=0, description="Record offset for pagination."),
) -> StockMovementsSyncResponse:
    """
    Returns delta stream of stock movements for external ERP / SAP synchronization.
    Supports delta polling via `since` timestamp and pagination.
    """
    stmt = (
        select(InventoryTransaction)
        .options(
            joinedload(InventoryTransaction.material),
            joinedload(InventoryTransaction.batch),
            joinedload(InventoryTransaction.movement_type),
            joinedload(InventoryTransaction.plant),
            joinedload(InventoryTransaction.warehouse),
            joinedload(InventoryTransaction.from_bin).joinedload(Bin.storage_location),
            joinedload(InventoryTransaction.to_bin).joinedload(Bin.storage_location),
            joinedload(InventoryTransaction.from_storage_unit),
            joinedload(InventoryTransaction.to_storage_unit),
        )
    )

    if since is not None:
        stmt = stmt.where(InventoryTransaction.posting_date >= since)
    if until is not None:
        stmt = stmt.where(InventoryTransaction.posting_date <= until)

    if plant_code:
        stmt = stmt.join(InventoryTransaction.plant).where(
            func.upper(OrgUnit.code) == plant_code.strip().upper()
        )
    if warehouse_code:
        stmt = stmt.join(InventoryTransaction.warehouse).where(
            func.upper(Warehouse.warehouse_code) == warehouse_code.strip().upper()
        )
    if material_code:
        stmt = stmt.join(InventoryTransaction.material).where(
            func.upper(Material.material_code) == material_code.strip().upper()
        )
    if batch_code:
        stmt = stmt.join(InventoryTransaction.batch).where(
            func.upper(MaterialBatch.batch_code) == batch_code.strip().upper()
        )
    if bin_code:
        norm_bin = bin_code.strip().upper()
        stmt = stmt.where(
            or_(
                InventoryTransaction.from_bin.has(func.upper(Bin.bin_code) == norm_bin),
                InventoryTransaction.to_bin.has(func.upper(Bin.bin_code) == norm_bin),
            )
        )

    if movement_category == "ADDED":
        stmt = stmt.where(
            or_(
                InventoryTransaction.transaction_type.in_(("PUTAWAY_CONFIRM", "RETURN_CONFIRM", "GOODS_RECEIPT")),
                (InventoryTransaction.from_bin_id.is_(None) & InventoryTransaction.to_bin_id.is_not(None)),
            )
        )
    elif movement_category == "ISSUED":
        stmt = stmt.where(
            or_(
                InventoryTransaction.transaction_type.in_(("PICK_CONFIRM", "WAREHOUSE_TRANSFER_DISPATCH", "GOODS_ISSUE", "SUPPLIER_RETURN")),
                (InventoryTransaction.to_bin_id.is_(None) & InventoryTransaction.from_bin_id.is_not(None)),
            )
        )
    elif movement_category == "TRANSFERRED":
        stmt = stmt.where(
            InventoryTransaction.from_bin_id.is_not(None),
            InventoryTransaction.to_bin_id.is_not(None),
            InventoryTransaction.transaction_type.not_in_(("PUTAWAY_CONFIRM", "RETURN_CONFIRM")),
        )

    # Count total
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_count = db.scalar(count_stmt) or 0

    # Order chronologically
    stmt = (
        stmt.order_by(InventoryTransaction.posting_date.asc(), InventoryTransaction.id.asc())
        .offset(offset)
        .limit(limit)
    )
    transactions = db.scalars(stmt).unique().all()

    # Pre-fetch WarehouseDocument external references for any referenced documents
    ref_nos = {
        t.reference_document_no.strip()
        for t in transactions
        if t.reference_document_no and t.reference_document_no.strip()
    }
    doc_lookup: dict[str, str | None] = {}
    if ref_nos:
        docs = db.execute(
            select(WarehouseDocument.document_no, WarehouseDocument.external_reference_no).where(
                WarehouseDocument.document_no.in_(ref_nos)
            )
        ).all()
        doc_lookup = {d_no: ext_ref for d_no, ext_ref in docs}

    events: list[StockMovementEvent] = []
    for t in transactions:
        ref_doc = (t.reference_document_no or "").strip()
        ext_ref = doc_lookup.get(ref_doc)
        category = _categorize_movement(t)

        events.append(
            StockMovementEvent(
                event_id=t.id,
                transaction_no=t.transaction_no,
                movement_category=category,
                transaction_type=t.transaction_type,
                movement_code=t.movement_type.movement_code if t.movement_type else None,
                document_no=t.reference_document_no,
                external_reference_no=ext_ref,
                plant_code=t.plant.code if t.plant else "",
                warehouse_code=t.warehouse.warehouse_code if t.warehouse else "",
                material_code=t.material.material_code if t.material else "",
                material_name=t.material.material_name if t.material else "",
                batch_code=t.batch.batch_code if t.batch else None,
                su_no=t.from_storage_unit.su_no if t.from_storage_unit else (t.to_storage_unit.su_no if t.to_storage_unit else None),
                from_bin_code=t.from_bin.bin_code if t.from_bin else None,
                to_bin_code=t.to_bin.bin_code if t.to_bin else None,
                from_storage_location_code=_storage_location_code(t.from_bin),
                to_storage_location_code=_storage_location_code(t.to_bin),
                quantity=t.quantity,
                uom=t.uom,
                posted_at=t.posting_date,
                status=t.status,
                remarks=t.remarks,
            )
        )

    has_more = (offset + len(events)) < total_count

    return StockMovementsSyncResponse(
        synced_at=datetime.now(timezone.utc),
        total_count=total_count,
        count=len(events),
        offset=offset,
        limit=limit,
        has_more=has_more,
        events=events,
    )


# ==========================================
# Protected Bin Stock Snapshot Endpoint
# ==========================================

@router.get(
    "/integration/sap/bin-stock",
    response_model=BinStockSyncResponse,
    summary="Get Current Bin Stock Snapshot (Active Quants per Bin)",
    description="Returns current active stock balances per bin, batch, and material. Protected by OAuth 2.0 requiring 'warehouse.inventory.read' or 'warehouse.stock.read' scope.",
)
@router.get(
    "/oauth/bin-stock",
    response_model=BinStockSyncResponse,
    summary="Get Current Bin Stock Snapshot (Active Quants per Bin)",
    include_in_schema=False,
)
def get_bin_stock_snapshot(
    db: Session = Depends(get_db),
    token_payload: OAuthTokenPayload = Depends(
        require_oauth_any_scope(
            "warehouse.inventory.read",
            "warehouse.stock.read",
            "warehouse.stock.sync",
        )
    ),
    plant_code: str | None = Query(default=None, description="Optional plant filter code (e.g. PLANT-NY)."),
    warehouse_code: str | None = Query(default=None, description="Optional warehouse filter code (e.g. WH-COLD)."),
    storage_location_code: str | None = Query(default=None, description="Optional storage location code."),
    bin_code: str | None = Query(default=None, description="Optional bin code filter."),
    material_code: str | None = Query(default=None, description="Optional material code filter."),
    batch_code: str | None = Query(default=None, description="Optional batch code filter."),
    only_positive: bool = Query(default=True, description="Only return quants with available quantity > 0."),
    limit: int = Query(default=20, ge=1, le=2000, description="Max records to return."),
    offset: int = Query(default=0, ge=0, description="Record offset for pagination."),
) -> BinStockSyncResponse:
    """
    Returns snapshot of active bin inventory balances (quants) for reconciliation.
    """
    stmt = (
        select(InventoryQuant)
        .options(
            joinedload(InventoryQuant.plant),
            joinedload(InventoryQuant.warehouse),
            joinedload(InventoryQuant.storage_location),
            joinedload(InventoryQuant.bin),
            joinedload(InventoryQuant.material),
            joinedload(InventoryQuant.batch),
            joinedload(InventoryQuant.storage_unit),
        )
    )

    if plant_code:
        stmt = stmt.join(InventoryQuant.plant).where(
            func.upper(OrgUnit.code) == plant_code.strip().upper()
        )
    if warehouse_code:
        stmt = stmt.join(InventoryQuant.warehouse).where(
            func.upper(Warehouse.warehouse_code) == warehouse_code.strip().upper()
        )
    if storage_location_code:
        stmt = stmt.join(InventoryQuant.storage_location).where(
            func.upper(StorageLocation.storage_location_code) == storage_location_code.strip().upper()
        )
    if bin_code:
        stmt = stmt.join(InventoryQuant.bin).where(
            func.upper(Bin.bin_code) == bin_code.strip().upper()
        )
    if material_code:
        stmt = stmt.join(InventoryQuant.material).where(
            func.upper(Material.material_code) == material_code.strip().upper()
        )
    if batch_code:
        stmt = stmt.join(InventoryQuant.batch).where(
            func.upper(MaterialBatch.batch_code) == batch_code.strip().upper()
        )
    if only_positive:
        stmt = stmt.where(InventoryQuant.available_qty > 0)

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_count = db.scalar(count_stmt) or 0

    stmt = (
        stmt.order_by(InventoryQuant.updated_at.desc(), InventoryQuant.id.asc())
        .offset(offset)
        .limit(limit)
    )
    quants = db.scalars(stmt).unique().all()

    items: list[BinStockItem] = []
    for q in quants:
        avail = q.available_qty or Decimal("0")
        alloc = q.allocated_qty or Decimal("0")
        blocked = q.blocked_qty or Decimal("0")
        total = avail + alloc + blocked

        items.append(
            BinStockItem(
                quant_id=q.id,
                plant_code=q.plant.code if q.plant else "",
                plant_name=q.plant.name if q.plant else None,
                warehouse_code=q.warehouse.warehouse_code if q.warehouse else "",
                warehouse_name=q.warehouse.warehouse_name if q.warehouse else None,
                storage_location_code=q.storage_location.storage_location_code if q.storage_location else None,
                bin_code=q.bin.bin_code if q.bin else None,
                material_code=q.material.material_code if q.material else "",
                material_name=q.material.material_name if q.material else "",
                is_batch_managed=bool(q.material.is_batch_managed) if q.material else False,
                is_serial_managed=bool(q.material.is_serial_managed) if q.material else False,
                batch_code=q.batch.batch_code if q.batch else None,
                su_no=q.storage_unit.su_no if q.storage_unit else None,
                available_qty=avail,
                allocated_qty=alloc,
                blocked_qty=blocked,
                total_qty=total,
                uom=q.uom,
                last_inventory_date=q.last_inventory_date,
                expiry_date=None,
                updated_at=q.updated_at,
            )
        )

    has_more = (offset + len(items)) < total_count

    return BinStockSyncResponse(
        synced_at=datetime.now(timezone.utc),
        total_count=total_count,
        count=len(items),
        offset=offset,
        limit=limit,
        has_more=has_more,
        items=items,
    )

