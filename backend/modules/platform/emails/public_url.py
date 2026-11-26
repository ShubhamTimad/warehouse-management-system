"""Resolve the public frontend origin used in emailed links."""

from __future__ import annotations

import os
from urllib.parse import urlparse

from fastapi import Request

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1"}


def _is_local_url(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return not host or host in _LOCAL_HOSTS


def _configured_frontend_url() -> str:
    return (os.environ.get("FRONTEND_APP_URL") or os.environ.get("FRONTEND_ORIGIN") or "").strip().rstrip("/")


def company_name() -> str:
    raw = (os.environ.get("SMTP_FROM_NAME") or "WMS Workspace").strip().strip('"').strip("'")
    return raw or "WMS Workspace"


def frontend_base_url(request: Request | None = None) -> str:
    """Prefer the site the user is already on, so reset links are not localhost."""
    if request is not None:
        origin = (request.headers.get("origin") or "").strip().rstrip("/")
        if origin:
            try:
                parsed = urlparse(origin)
                if parsed.scheme and parsed.netloc:
                    return f"{parsed.scheme}://{parsed.netloc}"
            except Exception:
                pass

        referer = (request.headers.get("referer") or "").strip().rstrip("/")
        if referer:
            try:
                parsed = urlparse(referer)
                if parsed.scheme and parsed.netloc:
                    return f"{parsed.scheme}://{parsed.netloc}"
            except Exception:
                pass

        forwarded_host = (request.headers.get("x-forwarded-host") or "").split(",")[0].strip()
        host = forwarded_host or (request.headers.get("host") or "").strip()
        hostname = host.split(":")[0].strip("[]").lower()
        if host and hostname not in _LOCAL_HOSTS:
            proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "http").split(",")[0].strip()
            return f"{proto}://{host}".rstrip("/")

    configured = _configured_frontend_url()
    if configured:
        return configured
    return "http://localhost:3111"
