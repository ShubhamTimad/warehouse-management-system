import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app_api.routes import router as app_api_router
from admin_api.routes import router as admin_api_router
from modules.platform.audit.middleware import AdminAuditMiddleware
from db.session import SessionLocal
from modules.platform.auth.session_idle_middleware import SessionIdleMiddleware
from modules.rbac_sync import sync_all_modules_to_db as sync_rbac
from modules.warehouse.reference_data import ensure_default_movement_types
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
        except Exception as exc:
            print(f"WARN: Failed to ensure physical_scan_sessions columns at startup: {exc}")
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
)


@app.middleware("http")
async def apply_forwarded_prefix(request: Request, call_next):
    prefix = _normalized_forwarded_prefix(request.headers.get("x-forwarded-prefix"))
    if prefix:
        request.scope["root_path"] = prefix
        request.scope["app_root_path"] = prefix
    return await call_next(request)


def _build_prefixed_api_app() -> FastAPI:
    prefixed_api = FastAPI(
        title="Warehouse Management API",
        docs_url="/docs",
        redoc_url=None,
        openapi_url="/openapi.json",
    )
    prefixed_api.include_router(app_api_router)
    prefixed_api.include_router(admin_api_router, prefix="/admin")
    return prefixed_api


app.include_router(app_api_router)
app.include_router(admin_api_router, prefix="/admin")
app.mount("/api", _build_prefixed_api_app())
mount_sqladmin(app)

from modules.warehouse.routers.sap_router import issue_oauth_token
app.post("/oauth/token", tags=["oauth"])(issue_oauth_token)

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
