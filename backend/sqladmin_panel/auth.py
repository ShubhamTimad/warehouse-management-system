from __future__ import annotations

from sqlalchemy import select
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from core.security import verify_password
from db.session import SessionLocal
from modules.platform.users.model import User


class SuperuserAdminAuth(AuthenticationBackend):
    """Gate SQLAdmin behind existing WMS superusers."""

    async def login(self, request: Request) -> bool:
        form = await request.form()
        username = str(form.get("username") or "").strip()
        password = str(form.get("password") or "")
        if not username or not password:
            return False

        db = SessionLocal()
        try:
            user = db.scalar(select(User).where(User.username == username))
            if user is None or not user.is_active or not user.is_superuser:
                return False
            if not verify_password(password, user.hashed_password):
                return False
            request.session.update({"sqladmin_user_id": user.id})
            return True
        finally:
            db.close()

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        user_id = request.session.get("sqladmin_user_id")
        if not user_id:
            return False

        db = SessionLocal()
        try:
            user = db.get(User, int(user_id))
            return bool(user and user.is_active and user.is_superuser)
        except (TypeError, ValueError):
            return False
        finally:
            db.close()
