import uuid
from datetime import datetime, timedelta, timezone
import hashlib
import os
import secrets
from urllib.parse import quote

from jose import JWTError
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from core.captcha import captcha_is_valid
from core.config import get_settings
from core.session_idle import SessionIdleExpiredError, assert_refresh_session_active
from core.password_policy import PasswordExpiredError, is_password_expired
from core.password_policy import validate_password
from core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    hash_password,
    verify_password,
)
from modules.platform.auth.model import PasswordResetToken, UserSession
from core.permissions import (
    get_flat_permission_codes_for_user,
    user_has_admin_access,
    user_has_mobile_access,
)
from modules.platform.auth.login_result import (
    AdminAccessDeniedError,
    AdminLoginRequiredError,
    CaptchaInvalidError,
    ForgotPasswordAccountInactiveError,
    ForgotPasswordDeliveryError,
    ForgotPasswordUserNotFoundError,
    LoginOutcome,
    LoginOutcomeMfaOtp,
    LoginOutcomeMfaSetup,
    LoginOutcomeTokens,
    MobileAccessDeniedError,
    PasswordLoginDisabledError,
)
from modules.platform.auth.schema import LoginRequest, ScopedPlant, ScopedWarehouse, TokenPair, UserMe
from modules.platform.auth_policy.service import get_global_policy
from modules.platform.roles.model import Role
from modules.platform.warehouse.model import Warehouse
from modules.platform.users.model import User
from modules.errors import NotFoundError
from modules.platform.emails.public_url import company_name, frontend_base_url
from modules.platform.emails.service import EmailNotificationService


class InvalidCredentialsError(Exception):
    pass


class InvalidRefreshTokenError(Exception):
    pass


def create_password_reset_token(
    db: Session,
    user_id: int,
    *,
    expires_minutes: int | None = None,
    frontend_base: str | None = None,
) -> tuple[str, str]:
    """Generates a secure password reset token and returns (raw_token, reset_link)."""
    raw = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    if expires_minutes is None:
        expires_minutes = int((os.environ.get("PASSWORD_RESET_TOKEN_EXPIRE_MINUTES") or "1440").strip() or "1440")
    if expires_minutes < 5:
        expires_minutes = 5
    now = datetime.now(timezone.utc)
    row = PasswordResetToken(
        user_id=int(user_id),
        token_hash=token_hash,
        expires_at=now + timedelta(minutes=expires_minutes),
    )
    db.add(row)
    db.flush()
    base = (frontend_base or frontend_base_url()).rstrip("/")
    reset_link = f"{base}/reset-password?token={quote(raw, safe='')}"
    return raw, reset_link


class AuthService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _access_token_lifetime(self) -> timedelta:
        """JWT lifetime; idle enforcement is separate (``SessionIdleMiddleware``)."""
        settings = get_settings()
        return timedelta(minutes=settings.access_token_expire_minutes)

    def _issue_token_pair(self, user: User) -> TokenPair:
        settings = get_settings()
        jti = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        access = create_access_token(
            {"sub": str(user.id), "jti": jti},
            expires_delta=self._access_token_lifetime(),
        )
        delta = timedelta(days=settings.refresh_token_expire_days)
        refresh = create_refresh_token(subject=str(user.id), jti=jti, expires_delta=delta)
        self._db.add(
            UserSession(
                refresh_jti=jti,
                user_id=user.id,
                expires_at=now + delta,
                last_activity_at=now,
            )
        )
        self._db.commit()
        return TokenPair(access_token=access, refresh_token=refresh)

    def issue_token_pair(self, user: User) -> TokenPair:
        """Public: used after MFA verification."""
        return self._issue_token_pair(user)

    def assert_client_access(self, user: User, client_type: str | None) -> None:
        if (client_type or "web").lower() != "mobile":
            return
        if user.is_superuser or user_has_mobile_access(self._db, int(user.id)):
            return
        raise MobileAccessDeniedError

    def assert_login_portal_access(
        self,
        user: User,
        login_portal: str | None,
    ) -> None:
        portal = (login_portal or "").lower().strip()
        if portal == "workspace":
            if user.is_superuser:
                raise AdminLoginRequiredError
        elif portal == "admin":
            if not user_has_admin_access(self._db, user):
                raise AdminAccessDeniedError

    def _load_user_for_login(self, data: LoginRequest) -> User | None:
        if data.email is not None:
            identifier = str(data.email).lower().strip()
            user = self._db.scalar(
                select(User)
                .where((func.lower(User.email) == identifier) | (func.lower(User.username) == identifier))
                .options(selectinload(User.roles), selectinload(User.org_units), selectinload(User.mfa_record))
            )
            if user:
                return user
        if data.username is not None:
            uname = str(data.username).lower().strip()
            user = self._db.scalar(
                select(User)
                .where(func.lower(User.username) == uname)
                .options(selectinload(User.roles), selectinload(User.org_units), selectinload(User.mfa_record))
            )
            if user:
                return user
        if data.phone:
            phone = str(data.phone).strip()
            return self._db.scalar(
                select(User)
                .where(User.phone == phone)
                .options(selectinload(User.roles), selectinload(User.org_units), selectinload(User.mfa_record))
            )
        return None

    def login_outcome(self, data: LoginRequest) -> LoginOutcome:
        user = self._load_user_for_login(data)
        if (
            user is None
            or not user.is_active
            or not verify_password(data.password, user.hashed_password)
        ):
            raise InvalidCredentialsError
        if is_password_expired(user, db=self._db):
            raise PasswordExpiredError

        self.assert_client_access(user, data.client_type)
        self.assert_login_portal_access(user, data.login_portal)

        if user.is_superuser:
            return LoginOutcomeTokens(tokens=self._issue_token_pair(user))

        pol = get_global_policy(self._db)
        if not pol.password_enabled:
            raise PasswordLoginDisabledError
        if pol.captcha_enabled and not captcha_is_valid(
            token=data.captcha_token, captcha_enabled=True
        ):
            raise CaptchaInvalidError

        if not pol.mfa_enabled:
            return LoginOutcomeTokens(tokens=self._issue_token_pair(user))

        mfa = user.mfa_record
        setup_ok = mfa is not None and bool(mfa.setup_completed) and bool(mfa.is_enabled)
        if not setup_ok:
            if pol.mfa_enforced:
                msvc = MfaService(self._db)
                raw = msvc.create_setup_token(int(user.id))
                exp_min = int((os.environ.get("MFA_SETUP_TOKEN_EXPIRE_MINUTES") or "10080").strip() or "10080")
                return LoginOutcomeMfaSetup(setup_token=raw, expires_in_seconds=max(60, exp_min * 60))
            return LoginOutcomeTokens(tokens=self._issue_token_pair(user))

        msvc = MfaService(self._db)
        ch = msvc.create_login_challenge(int(user.id))
        return LoginOutcomeMfaOtp(challenge_token=ch, expires_in_seconds=600)

    def refresh(self, refresh_token: str) -> TokenPair:
        settings = get_settings()
        try:
            payload = decode_refresh_token(refresh_token)
        except JWTError as exc:
            raise InvalidRefreshTokenError from exc
        jti = payload.get("jti")
        sub = payload.get("sub")
        if not jti or not isinstance(jti, str) or sub is None:
            raise InvalidRefreshTokenError
        user_id = int(sub) if isinstance(sub, str) else int(sub)
        now = datetime.now(timezone.utc)
        row = self._db.scalar(
            select(UserSession).where(
                UserSession.refresh_jti == jti,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > now,
            )
        )
        if row is None:
            raise InvalidRefreshTokenError
        try:
            assert_refresh_session_active(self._db, row)
        except SessionIdleExpiredError as exc:
            raise InvalidRefreshTokenError from exc
        row.revoked_at = now
        new_jti = str(uuid.uuid4())
        delta = timedelta(days=settings.refresh_token_expire_days)
        new_refresh = create_refresh_token(
            subject=str(user_id), jti=new_jti, expires_delta=delta
        )
        self._db.add(
            UserSession(
                refresh_jti=new_jti,
                user_id=user_id,
                expires_at=now + delta,
                last_activity_at=now,
            )
        )
        access = create_access_token(
            {"sub": str(user_id), "jti": new_jti},
            expires_delta=self._access_token_lifetime(),
        )
        self._db.commit()
        return TokenPair(access_token=access, refresh_token=new_refresh)

    def get_me(self, user_id: int) -> User:
        user = self._db.scalar(
            select(User)
            .where(User.id == user_id)
            .options(
                selectinload(User.roles).selectinload(Role.org_units),
                selectinload(User.roles).selectinload(Role.warehouses).selectinload(Warehouse.plant),
                selectinload(User.org_units),
            )
        )
        if user is None:
            raise NotFoundError("User", user_id)
        return user

    def _resolve_role_scope(self, user: User) -> tuple[bool, list[ScopedPlant], bool, list[ScopedWarehouse]]:
        """Union plant/WH scope across assigned roles. Empty role scope = unrestricted for that axis."""
        if user.is_superuser:
            return True, [], True, []

        roles = list(user.roles or [])
        if not roles:
            return True, [], True, []

        plant_scope_all = False
        warehouse_scope_all = False
        plants_by_id: dict[int, ScopedPlant] = {}
        warehouses_by_id: dict[str, ScopedWarehouse] = {}

        for role in roles:
            role_plants = list(role.org_units or [])
            if not role_plants:
                plant_scope_all = True
            else:
                for plant in role_plants:
                    plants_by_id[plant.id] = ScopedPlant(
                        id=plant.id,
                        code=plant.code,
                        name=plant.name,
                    )

            role_warehouses = list(role.warehouses or [])
            if not role_warehouses:
                warehouse_scope_all = True
            else:
                for warehouse in role_warehouses:
                    plant = warehouse.plant
                    warehouses_by_id[str(warehouse.id)] = ScopedWarehouse(
                        id=warehouse.id,
                        warehouse_code=warehouse.warehouse_code,
                        warehouse_name=warehouse.warehouse_name,
                        plant_id=warehouse.plant_id,
                        plant_code=plant.code if plant is not None else None,
                        is_quality_inspection_enabled=bool(warehouse.is_quality_inspection_enabled),
                        is_rfid_enabled=bool(warehouse.is_rfid_enabled),
                        material_scan_mode=getattr(warehouse, "material_scan_mode", None) or "SCANNER_CODE",
                        bin_scan_mode=getattr(warehouse, "bin_scan_mode", None) or "SCANNER_CODE",
                    )

        # If any role was unrestricted, ignore collected lists for that axis.
        if plant_scope_all:
            plants: list[ScopedPlant] = []
        else:
            plants = sorted(plants_by_id.values(), key=lambda p: p.code)

        if warehouse_scope_all:
            warehouses: list[ScopedWarehouse] = []
        else:
            # Keep warehouses that still fall inside plant scope when plants are restricted.
            warehouses = []
            allowed_plant_ids = {p.id for p in plants} if not plant_scope_all else None
            for warehouse in sorted(warehouses_by_id.values(), key=lambda w: w.warehouse_code):
                if allowed_plant_ids is not None and warehouse.plant_id not in allowed_plant_ids:
                    continue
                warehouses.append(warehouse)

        return plant_scope_all, plants, warehouse_scope_all, warehouses

    def get_me_public(self, user_id: int) -> UserMe:
        user = self.get_me(user_id)
        org = user.org_units[0] if user.org_units else None
        codes = get_flat_permission_codes_for_user(self._db, user_id)
        role_names = sorted({r.name for r in user.roles})
        role_display = ", ".join(role_names) if role_names else None
        plant_scope_all, plants, warehouse_scope_all, warehouses = self._resolve_role_scope(user)
        return UserMe(
            id=user.id,
            full_name=user.full_name,
            email=user.email,
            phone=user.phone,
            created_at=user.created_at,
            is_superuser=user.is_superuser,
            is_active=user.is_active,
            role=role_display,
            org_unit=None if org is None else org.name,
            permissions=codes,
            plant_scope_all=plant_scope_all,
            plants=plants,
            warehouse_scope_all=warehouse_scope_all,
            warehouses=warehouses,
        )

    def forgot_password(self, *, email: str, frontend_base: str | None = None) -> None:
        email_norm = (email or "").strip().lower()
        if not email_norm or "@" not in email_norm:
            raise ForgotPasswordUserNotFoundError()

        user = self._db.scalar(select(User).where(func.lower(User.email) == email_norm))
        if user is None:
            raise ForgotPasswordUserNotFoundError()
        if not user.is_active:
            raise ForgotPasswordAccountInactiveError()

        expires_minutes = int((os.environ.get("PASSWORD_RESET_TOKEN_EXPIRE_MINUTES") or "30").strip() or "30")
        if expires_minutes < 5:
            expires_minutes = 5

        _, reset_link = create_password_reset_token(
            self._db, int(user.id), expires_minutes=expires_minutes, frontend_base=frontend_base
        )
        self._db.commit()

        base = (frontend_base or frontend_base_url()).rstrip("/")
        result = EmailNotificationService(self._db).trigger_event(
            event_code="FORGOT_PASSWORD",
            payload={
                "user_name": user.full_name,
                "email": user.email,
                "username": user.username,
                "reset_link": reset_link,
                "login_link": f"{base}/workspace/login",
                "company_name": company_name(),
                "expiry_minutes": expires_minutes,
            },
        )
        if result.status != "sent":
            hint = result.error or "Email could not be sent."
            if result.status == "skipped":
                hint = (
                    "Password reset email is not configured. Enable the FORGOT_PASSWORD template mapping "
                    "and SMTP in Settings."
                )
            raise ForgotPasswordDeliveryError(hint)

    def reset_password(self, *, token: str, new_password: str) -> None:
        raw = (token or "").strip()
        if not raw:
            raise ValueError("Invalid token")
        validate_password(new_password, db=self._db)

        token_hash = hashlib.sha256(raw.encode("utf-8")).hexdigest()
        now = datetime.now(timezone.utc)
        row = self._db.scalar(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == token_hash,
                PasswordResetToken.used_at.is_(None),
                PasswordResetToken.expires_at > now,
            )
        )
        if row is None:
            raise ValueError("Invalid or expired token")

        user = self._db.get(User, int(row.user_id))
        if user is None:
            raise ValueError("Invalid token")

        user.hashed_password = hash_password(new_password)
        user.password_changed_at = now
        row.used_at = now
        self._db.commit()

        if user.email:
            base = frontend_base_url().rstrip("/")
            EmailNotificationService(self._db).trigger_event(
                event_code="PASSWORD_RESET",
                payload={
                    "user_name": user.full_name,
                    "email": user.email,
                    "username": user.username,
                    "login_link": f"{base}/workspace/login",
                    "company_name": company_name(),
                },
            )
