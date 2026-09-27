from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Form, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from core.auth import CurrentUser
from core.oauth2_m2m import (
    OAuthTokenPayload,
    OAuthTokenRequest,
    OAuthTokenResponse,
    authenticate_client,
    create_m2m_token,
    require_oauth_scope,
)
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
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
    MATNR: str = Field(min_length=1, max_length=64, example="MAT-CB-10")
    MAKTX: str | None = Field(default=None, max_length=255, example="Corrugated Box 10x10x10")
    MATKL: str | None = Field(default=None, max_length=64, example="PACKAGING")
    ERFMG: Decimal = Field(gt=0, example=100.0)
    ERFME: str = Field(min_length=1, max_length=32, example="PC")
    MEINS: str | None = Field(default=None, max_length=32, example="PC")
    CHARG: str | None = Field(default=None, max_length=64, example="BATCH-202607")
    HSDAT: date | None = Field(default=None, example="2026-07-27")
    LENUM: str | None = Field(default=None, max_length=64, example="SU-9001")
    LGPLA: str | None = Field(default=None, max_length=64, example="BIN-REC-01")
    BWART: str | None = Field(default="101", min_length=1, max_length=16, example="101")
    EBELP: str | None = Field(default=None, max_length=10, example="00010")
    BKTXT: str | None = Field(default=None, max_length=2000, example="SAP Inbound Item Note")


class SAPGoodsReceiptPayload(BaseModel):
    MBLNR: str = Field(min_length=1, max_length=64, example="5000001234")
    BUDAT: date = Field(..., example="2026-07-27")
    BLDAT: date | None = Field(default=None, example="2026-07-27")
    LIFNR: str = Field(min_length=1, max_length=64, example="SUP-ACME")
    WERKS: str = Field(min_length=1, max_length=64, example="PLANT-NY")
    LGNUM: str = Field(min_length=1, max_length=64, example="WH-COLD")
    EBELN: str | None = Field(default=None, max_length=64, example="4500009876")
    XBLNR: str | None = Field(default=None, max_length=64, example="DN-9008812")
    BKTXT: str | None = Field(default=None, max_length=2000, example="Goods receipt created via SAP Integration")
    ITEMS: list[SAPGoodsReceiptItem] = Field(min_length=1)


# ==========================================
# SAP Payload Schemas - Material / Warehouse Order
# ==========================================

class SAPWarehouseOrderItem(BaseModel):
    MATNR: str = Field(min_length=1, max_length=64, example="MAT-CB-10")
    MAKTX: str | None = Field(default=None, max_length=255, example="Corrugated Box 10x10x10")
    MATKL: str | None = Field(default=None, max_length=64, example="PACKAGING")
    MEINS: str = Field(min_length=1, max_length=32, example="PC")
    MENGE: Decimal = Field(gt=0, example=50.0)
    POSNR: str | None = Field(default=None, max_length=10, example="00010")
    POSTX: str | None = Field(default=None, max_length=2000, example="Item requirement note")


class SAPWarehouseOrderPayload(BaseModel):
    AUFNR: str | None = Field(default=None, max_length=64, example="ORD-SAP-100234")
    ERDAT: date | None = Field(default=None, example="2026-07-27")
    WERKS: str = Field(min_length=1, max_length=64, example="PLANT-NY")
    LGNUM: str | None = Field(default=None, max_length=64, example="WH-COLD")
    RSNUM: str | None = Field(default=None, max_length=128, example="RES-9008812")
    PROCESS_TYPE: Literal["ISSUE", "RETURN"] = Field(default="ISSUE", example="ISSUE")
    KTEXT: str | None = Field(default=None, max_length=2000, example="Material Order from SAP S/4HANA")
    ITEMS: list[SAPWarehouseOrderItem] = Field(min_length=1)


# ==========================================
# Protected SAP Goods Receipt Endpoint
# ==========================================

@router.post(
    "/integration/sap/goods-receipt",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create Goods Receipt from SAP Integration",
    description="Protects API using OAuth 2.0 Bearer token requiring scope 'warehouse.goods_receipt.create'.",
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

    wms_payload = GoodsReceiptCreateRequest(
        document_no=payload.MBLNR,
        posting_date=payload.BUDAT,
        document_date=payload.BLDAT,
        plant_code=payload.WERKS,
        warehouse_code=payload.LGNUM,
        supplier_code=payload.LIFNR,
        po_no=payload.EBELN,
        po_reference_no=payload.EBELN,
        reference_no=payload.XBLNR,
        remarks=payload.BKTXT,
        items=items,
    )

    try:
        # Map system integration actor ID (default system user 1 for SAP client integration)
        actor_id = 1
        return svc.create_goods_receipt(wms_payload, actor_user_id=actor_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise translate_warehouse_error(exc) from exc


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
    items = []
    for item in payload.ITEMS:
        items.append(
            WarehouseOrderItemCreate(
                material_code=item.MATNR,
                material_name=item.MAKTX,
                material_description=item.MAKTX,
                material_group=item.MATKL,
                base_uom=item.MEINS,
                quantity=item.MENGE,
                uom=item.MEINS,
                item_text=item.POSTX,
            )
        )

    wms_order_payload = WarehouseOrderCreate(
        order_number=payload.AUFNR,
        order_date=payload.ERDAT or date.today(),
        plant_code=payload.WERKS,
        warehouse_code=payload.LGNUM,
        external_reference_no=payload.RSNUM,
        process_type=payload.PROCESS_TYPE,
        remarks=payload.KTEXT,
        items=items,
    )

    try:
        return order_svc.create_warehouse_order(wms_order_payload)
    except (ConflictError, NotFoundError, ValueError) as exc:
        if isinstance(exc, NotFoundError):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
        if isinstance(exc, ConflictError):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
        if isinstance(exc, ValueError):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))

