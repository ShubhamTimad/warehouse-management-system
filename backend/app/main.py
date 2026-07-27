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


@asynccontextmanager
async def lifespan(_: FastAPI):
    if _env_flag("SYNC_MODULES_ON_STARTUP", True):
        from db.session import SessionLocal

        db = SessionLocal()
        try:
            sync_all_modules_to_db(db)
            ensure_default_movement_types(db)
        finally:
            db.close()
    yield


app = FastAPI(lifespan=lifespan)
app.add_middleware(AdminAuditMiddleware)
app.add_middleware(SessionIdleMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.getenv("FRONTEND_ORIGIN", "http://localhost:5173"),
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


def _env_flag(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _frontend_dist_available() -> bool:
    return FRONTEND_INDEX_FILE.is_file()


def _frontend_fallback_enabled() -> bool:
    if not _frontend_dist_available():
        return False
    return _env_flag("SERVE_FRONTEND_DIST", True)


def _request_accepts_html(request: Request) -> bool:
    accept = (request.headers.get("accept") or "").lower()
    if "text/html" in accept:
        return True
    return (request.headers.get("sec-fetch-dest") or "").lower() == "document"


def _frontend_app_base() -> str:
    return (os.getenv("FRONTEND_APP_URL") or os.getenv("FRONTEND_ORIGIN") or "http://localhost:5173").rstrip("/")


def _resolve_frontend_asset(path: str) -> Path | None:
    normalized = path.lstrip("/")
    if not normalized:
        return None

    dist_root = FRONTEND_DIST_DIR.resolve()
    candidate = (dist_root / normalized).resolve()
    try:
        candidate.relative_to(dist_root)
    except ValueError:
        return None
    if candidate.is_file():
        return candidate
    return None


def _frontend_response(request: Request, path: str = "") -> Response | None:
    if not _frontend_fallback_enabled():
        return None

    asset = _resolve_frontend_asset(path)
    if asset is not None:
        return FileResponse(asset)

    if _request_accepts_html(request):
        return FileResponse(FRONTEND_INDEX_FILE)

    return None


def _frontend_redirect_response(request: Request, path: str = "") -> RedirectResponse:
    base = _frontend_app_base()
    normalized_path = path if path.startswith("/") else f"/{path.lstrip('/')}"
    target = f"{base}{normalized_path}"
    if request.url.query:
        target = f"{target}?{request.url.query}"
    return RedirectResponse(url=target, status_code=307)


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
def frontend_root(request: Request) -> Response:
    frontend = _frontend_response(request)
    if frontend is not None:
        return frontend
    target = os.getenv("FRONTEND_APP_URL", "http://localhost:5173")
    return RedirectResponse(url=target, status_code=307)


@app.get("/admin", include_in_schema=False)
@app.get("/admin/", include_in_schema=False)
def admin_root_redirect(request: Request) -> Response:
    """
    Convenience redirect for humans in a browser.

    The admin UI is served by the frontend app; the backend mounts JSON APIs at /admin/*.
    """
    frontend = _frontend_response(request)
    if frontend is not None:
        return frontend
    target = os.getenv("FRONTEND_ADMIN_URL", "http://localhost:5173/admin")
    return RedirectResponse(url=target, status_code=307)


@app.get("/admin/login", include_in_schema=False)
@app.get("/admin/login/", include_in_schema=False)
def admin_login_redirect(request: Request) -> Response:
    frontend = _frontend_response(request)
    if frontend is not None:
        return frontend
    target = os.getenv("FRONTEND_ADMIN_URL", "http://localhost:5173/admin")
    return RedirectResponse(url=f"{target.rstrip('/')}/login", status_code=307)


app.include_router(app_api_router)
app.include_router(admin_api_router, prefix="/admin")
app.mount("/api", _build_prefixed_api_app())

from modules.warehouse.routers.sap_router import issue_oauth_token
app.post("/oauth/token", tags=["oauth"])(issue_oauth_token)


@app.get("/{full_path:path}", include_in_schema=False)
def frontend_fallback(request: Request, full_path: str) -> Response:
    frontend = _frontend_response(request, full_path)
    if frontend is not None:
        return frontend
    if _request_accepts_html(request):
        return _frontend_redirect_response(request, full_path)
    raise HTTPException(status_code=404, detail="Not Found")
