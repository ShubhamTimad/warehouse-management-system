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
        import db.models  # noqa: F401

        try:
            Base.metadata.create_all(bind=engine)
        except Exception as exc:
            print(f"[Lifespan] DB Base.metadata.create_all warning: {exc}")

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
