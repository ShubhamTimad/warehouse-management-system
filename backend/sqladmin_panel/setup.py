from __future__ import annotations

import logging
from fastapi import FastAPI

logger = logging.getLogger(__name__)

SQLADMIN_BASE_URL = "/sqladmin"


def mount_sqladmin(app: FastAPI):
    """Attach Master Admin (SQLAdmin) at /sqladmin, superuser-gated."""
    try:
        from sqladmin import Admin
        from core.config import get_settings
        from db.session import engine
        from sqladmin_panel.auth import SuperuserAdminAuth
        from sqladmin_panel.views import ADMIN_VIEWS

        settings = get_settings()
        authentication_backend = SuperuserAdminAuth(secret_key=settings.jwt_secret_key)
        admin = Admin(
            app,
            engine,
            base_url=SQLADMIN_BASE_URL,
            title="WMS Master Admin",
            authentication_backend=authentication_backend,
        )
        for view in ADMIN_VIEWS:
            admin.add_view(view)
        return admin
    except ImportError as e:
        logger.warning(f"sqladmin is not installed ({e}). Skipping SQLAdmin mount.")
        return None
    except Exception as e:
        logger.warning(f"Failed to mount sqladmin: {e}")
        return None
