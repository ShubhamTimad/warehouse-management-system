import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app_api.routes import router as app_api_router
from admin_api.routes import router as admin_api_router
from modules.platform.audit.middleware import AdminAuditMiddleware
from db.session import SessionLocal
from modules.platform.auth.session_idle_middleware import SessionIdleMiddleware
from modules.rbac_sync import sync_all_modules_to_db as sync_rbac
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.integration.service import IntegrationService
from sqladmin_panel import mount_sqladmin

FRONTEND_DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
FRONTEND_INDEX_FILE = FRONTEND_DIST_DIR / "index.html"


def _normalized_forwarded_prefix(header: str | None) -> str:
    if not header:
        return ""
    first = header.split(",")[0].strip().rstrip("/")
    if not first:
        return ""
    return first if first.startswith("/") else f"/{first}"


@asynccontextmanager
async def lifespan(_: FastAPI):
    db = SessionLocal()
    try:
        try:
            sync_rbac(db)
        except Exception as exc:
            print(f"WARN: Failed to sync RBAC at startup: {exc}")
            db.rollback()
        try:
            created = ensure_default_movement_types(db)
            if created:
                print(f"Seeded {created} default movement type(s).")
        except Exception as exc:
            print(f"WARN: Failed to sync MovementTypes at startup: {exc}")
            db.rollback()
        try:
            from sqlalchemy import inspect as sa_inspect, text as sa_text
            inspector = sa_inspect(db.bind)
            if "physical_scan_sessions" in inspector.get_table_names():
                cols = [c["name"] for c in inspector.get_columns("physical_scan_sessions")]
                if "storage_location_code" not in cols:
                    db.execute(sa_text("ALTER TABLE physical_scan_sessions ADD COLUMN storage_location_code VARCHAR(64)"))
                    db.commit()
                if "assigned_bins" not in cols:
                    db.execute(sa_text("ALTER TABLE physical_scan_sessions ADD COLUMN assigned_bins TEXT"))
                    db.commit()
            if "materials" in inspector.get_table_names():
                m_cols = [c["name"] for c in inspector.get_columns("materials")]
                if "attachment_url" not in m_cols:
                    db.execute(sa_text("ALTER TABLE materials ADD COLUMN attachment_url TEXT"))
                    db.commit()
                if "attachment_name" not in m_cols:
                    db.execute(sa_text("ALTER TABLE materials ADD COLUMN attachment_name VARCHAR(255)"))
                    db.commit()
            if "users" in inspector.get_table_names():
                db.execute(sa_text(
                    "UPDATE users SET password_changed_at = NOW() "
                    "WHERE password_changed_at IS NULL "
                    "   OR password_changed_at < NOW() - INTERVAL '80 days'"
                ))
                db.commit()
            from modules.warehouse.integration.model import IntegrationInboundLog, IntegrationOutboundLog
            IntegrationInboundLog.__table__.create(bind=db.bind, checkfirst=True)
            IntegrationOutboundLog.__table__.create(bind=db.bind, checkfirst=True)
        except Exception as exc:
            print(f"WARN: Failed to ensure startup columns: {exc}")
            db.rollback()
    finally:
        db.close()
    yield


app = FastAPI(
    title="Warehouse Management System API",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)
app.add_middleware(AdminAuditMiddleware)
app.add_middleware(SessionIdleMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count", "X-Page", "X-Page-Size"],
)


@app.middleware("http")
async def apply_forwarded_prefix(request: Request, call_next):
    prefix = _normalized_forwarded_prefix(request.headers.get("x-forwarded-prefix"))
    if prefix:
        request.scope["root_path"] = prefix
        request.scope["app_root_path"] = prefix
    response = await call_next(request)
    # Refresh compact overview projections after successful operational writes.
    operational_path = request.url.path.removeprefix("/api")
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and 200 <= response.status_code < 300 and (
        operational_path.startswith(("/warehouse/", "/integration/", "/lpn/", "/admin/"))
    ):
        from core.redis_cache import CACHE_PREFIX, delete_prefix
        from starlette.concurrency import run_in_threadpool
        await run_in_threadpool(delete_prefix, f"{CACHE_PREFIX}:dashboard:")
    return response


from modules.warehouse.routers.sap_router import (
    get_bin_stock_snapshot,
    get_stock_movements_delta,
    issue_oauth_token,
    receive_sap_goods_receipt,
    receive_sap_material_order,
    receive_sap_transfer_order,
)


def _register_integration_routes_and_handlers(target_app: FastAPI) -> None:
    @target_app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        path = request.url.path
        if "/integration/" in path or "/lpn/" in path:
            body_json = {}
            try:
                body_bytes = await request.body()
                if body_bytes:
                    body_json = json.loads(body_bytes.decode("utf-8"))
            except Exception:
                pass

            event_type = (
                "GOODS_RECEIPT"
                if ("goods-receipt" in path or "lpn" in path)
                else (
                    "TRANSFER_ORDER"
                    if "transfer-order" in path
                    else ("MATERIAL_ORDER" if "order" in path else "INTEGRATION_REQUEST")
                )
            )
            biz_ref = None
            if isinstance(body_json, dict):
                biz_ref = (
                    body_json.get("EBELN")
                    or body_json.get("MBLNR")
                    or body_json.get("ORDER_NO")
                    or body_json.get("AUFNR")
                    or body_json.get("RSNUM")
                    or body_json.get("document_no")
                    or body_json.get("doc_no")
                    or body_json.get("po_no")
                    or body_json.get("order_no")
                )

            errors = exc.errors()
            formatted_errors = []
            for err in errors:
                loc = " -> ".join(str(l) for l in err.get("loc", []) if l != "body")
                msg = err.get("msg", "")
                formatted_errors.append(f"{loc}: {msg}" if loc else msg)
            error_str = "Validation failed: " + "; ".join(formatted_errors)

            tx_code = f"INB-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
            try:
                with SessionLocal() as db:
                    svc = IntegrationService(db)
                    log_entry = svc.log_inbound(
                        source_system="SAP S/4HANA" if "sap" in path else ("Oracle ERP" if "oracle" in path or "lpn" in path else "External ERP"),
                        event_type=event_type,
                        business_reference=biz_ref,
                        status="FAILED",
                        http_status_code=422,
                        duration_ms=0,
                        error_message=error_str,
                        request_headers=dict(request.headers),
                        request_payload=body_json,
                        response_payload={"detail": errors, "status": "FAILED", "transaction_id": tx_code},
                    )
                    tx_code = log_entry.transaction_code
            except Exception as log_err:
                print(f"WARN: Failed to log validation failure: {log_err}")

            return JSONResponse(
                status_code=422,
                content={
                    "detail": errors,
                    "error": error_str,
                    "transaction_id": tx_code,
                    "transaction_code": tx_code,
                    "status": "FAILED",
                },
                headers={"X-Transaction-ID": tx_code},
            )

        from fastapi.exception_handlers import request_validation_exception_handler as default_val_handler
        return await default_val_handler(request, exc)

    # Fast route aliases covering all possible client path variations
    target_app.post("/oauth/token", tags=["oauth"], include_in_schema=False)(issue_oauth_token)
    target_app.post("/integration/sap/goods-receipt", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_goods_receipt)
    target_app.post("/warehouse/integration/sap/goods-receipt", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_goods_receipt)
    target_app.post("/lpn/oracle/lpn/import", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_goods_receipt)
    target_app.post("/warehouse/lpn/oracle/lpn/import", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_goods_receipt)

    target_app.post("/integration/sap/order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_material_order)
    target_app.post("/warehouse/integration/sap/order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_material_order)
    target_app.post("/integration/sap/material-order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_material_order)
    target_app.post("/warehouse/integration/sap/material-order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_material_order)
    target_app.post("/integration/sap/transfer-order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_transfer_order)
    target_app.post("/warehouse/integration/sap/transfer-order", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_transfer_order)
    target_app.post("/integration/sap/transfer-orders", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_transfer_order)
    target_app.post("/warehouse/integration/sap/transfer-orders", tags=["sap-integration"], status_code=201, include_in_schema=False)(receive_sap_transfer_order)

    target_app.get("/oauth/stock-movements", tags=["oauth"], include_in_schema=False)(get_stock_movements_delta)
    target_app.get("/warehouse/oauth/stock-movements", tags=["oauth"], include_in_schema=False)(get_stock_movements_delta)
    target_app.get("/integration/sap/stock-movements", tags=["oauth"], include_in_schema=False)(get_stock_movements_delta)

    target_app.get("/oauth/bin-stock", tags=["oauth"], include_in_schema=False)(get_bin_stock_snapshot)
    target_app.get("/warehouse/oauth/bin-stock", tags=["oauth"], include_in_schema=False)(get_bin_stock_snapshot)


def _build_prefixed_api_app() -> FastAPI:
    prefixed_api = FastAPI(
        title="Warehouse Management API",
        docs_url="/docs",
        redoc_url=None,
        openapi_url="/openapi.json",
    )
    prefixed_api.include_router(app_api_router)
    prefixed_api.include_router(admin_api_router, prefix="/admin")
    _register_integration_routes_and_handlers(prefixed_api)
    return prefixed_api


app.include_router(app_api_router)
app.include_router(admin_api_router, prefix="/admin")
app.mount("/api", _build_prefixed_api_app())
mount_sqladmin(app)
_register_integration_routes_and_handlers(app)

if FRONTEND_DIST_DIR.is_dir():
    if (FRONTEND_DIST_DIR / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=FRONTEND_DIST_DIR / "assets"), name="frontend-assets")

    @app.middleware("http")
    async def spa_fallback_middleware(request: Request, call_next):
        response = await call_next(request)
        if response.status_code == 404 and request.method in ("GET", "HEAD"):
            path = request.url.path.lstrip("/")
            if not path.startswith(
                (
                    "api/",
                    "admin/",
                    "auth/",
                    "warehouse/",
                    "integration/",
                    "lpn/",
                    "sqladmin",
                    "docs",
                    "redoc",
                    "openapi.json",
                    "oauth/",
                )
            ):
                target_file = FRONTEND_DIST_DIR / path
                if path and target_file.is_file():
                    return FileResponse(target_file)
                if FRONTEND_INDEX_FILE.is_file():
                    return FileResponse(FRONTEND_INDEX_FILE)
        return response
else:
    @app.get("/", include_in_schema=False)
    def backend_root() -> dict:
        return {
            "status": "online",
            "service": "Warehouse Management System Backend API",
            "docs": "/docs",
            "version": "1.0.0.1",
        }
