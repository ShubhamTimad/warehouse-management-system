import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, RedirectResponse, Response
from starlette.middleware.cors import CORSMiddleware

from admin_api.routes import router as admin_api_router
from app_api.routes import router as app_api_router
from modules.platform.audit import AdminAuditMiddleware
from modules.platform.auth.session_idle_middleware import SessionIdleMiddleware

from modules.rbac_sync import sync_all_modules_to_db
from modules.warehouse.reference_data import ensure_default_movement_types


REPO_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_DIST_DIR = REPO_ROOT / "frontend" / "dist"
FRONTEND_INDEX_FILE = FRONTEND_DIST_DIR / "index.html"


def _normalized_forwarded_prefix(raw: str | None) -> str:
    raw = (raw or "").strip()
    if not raw:
        return ""
    path = raw if raw.startswith("/") else f"/{raw}"
    return path.rstrip("/")


def _env_flag(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    if _env_flag("SYNC_MODULES_ON_STARTUP", True):
        from db.session import SessionLocal, engine
        from db.base import Base
        from sqlalchemy import text
        import db.models  # noqa: F401

        try:
            Base.metadata.create_all(bind=engine)
            with engine.begin() as conn:
                conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS racks (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        rack_code VARCHAR(64) NOT NULL,
                        rack_name VARCHAR(255) NOT NULL,
                        description TEXT NULL,
                        storage_location_id UUID NOT NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
                        is_active BOOLEAN NOT NULL DEFAULT true,
                        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                        CONSTRAINT uq_rack_sl_code UNIQUE (storage_location_id, rack_code)
                    );
                """))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_racks_rack_code ON racks (rack_code);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_racks_storage_location_id ON racks (storage_location_id);"))
                conn.execute(text("""
                    DO $$
                    BEGIN
                        IF NOT EXISTS (
                            SELECT 1 FROM information_schema.columns 
                            WHERE table_name = 'bins' AND column_name = 'rack_id'
                        ) THEN
                            ALTER TABLE bins ADD COLUMN rack_id UUID NULL REFERENCES racks(id) ON DELETE SET NULL;
                            CREATE INDEX IF NOT EXISTS ix_bins_rack_id ON bins (rack_id);
                        END IF;
                    END
                    $$;
                """))
        except Exception as exc:
            print(f"[Lifespan] DB Schema auto-creation warning: {exc}")

        db = SessionLocal()
        try:
            sync_all_modules_to_db(db)
            ensure_default_movement_types(db)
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
    allow_origins=[
        os.getenv("FRONTEND_ORIGIN", "http://localhost:3111"),
        os.getenv("FRONTEND_APP_URL", "http://localhost:3111"),
        "http://127.0.0.1:3111",
    ],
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


@app.get("/", include_in_schema=False)
def backend_root() -> dict:
    return {
        "status": "online",
        "service": "Warehouse Management System Backend API",
        "docs": "/docs",
        "version": "1.0.0",
    }


app.include_router(app_api_router)
app.include_router(admin_api_router, prefix="/admin")
app.mount("/api", _build_prefixed_api_app())

from modules.warehouse.routers.sap_router import issue_oauth_token
app.post("/oauth/token", tags=["oauth"])(issue_oauth_token)
