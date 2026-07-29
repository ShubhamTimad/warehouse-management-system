from __future__ import annotations

import os

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from core.password_policy import password_policy_admin_view
from modules.platform.settings.financial_year import financial_year_period_for, get_financial_year_config
from modules.platform.settings.session_idle import (
    MAX_IDLE_MINUTES,
    MIN_IDLE_MINUTES,
    SETTING_KEY as SESSION_IDLE_SETTING_KEY,
    get_session_idle_timeout_minutes,
)
from modules.platform.settings.lookup import clear_setting_cache
from modules.platform.settings.model import Setting
from modules.platform.settings.schema import (
    AuthPolicyPublic,
    EmailDeliveryPublic,
    FinancialYearSettingsPublic,
    PasswordPolicyPublic,
    SessionIdleSettingsPublic,
    WarehouseCodeSettingsPublic,
)
from modules.platform.settings.smtp_config import (
    get_smtp_config,
    is_email_delivery_enabled,
    normalize_smtp_host,
    resolve_smtp_config_error,
    smtp_config_from_public,
)
from modules.platform.users.model import User
from modules.platform.mfa.policy_hooks import maybe_send_mfa_setup_for_user
from modules.warehouse.label_settings import (
    DEFAULT_BARCODE_BAR_HEIGHT,
    DEFAULT_BARCODE_BAR_WIDTH,
    DEFAULT_BARCODE_INCLUDE_HUMAN_READABLE,
    DEFAULT_BARCODE_SYMBOLOGY,
    DEFAULT_LABEL_HEIGHT_MM,
    DEFAULT_LABEL_TECHNOLOGY,
    DEFAULT_LABEL_WIDTH_MM,
    DEFAULT_PRINT_FORMAT,
    DEFAULT_QR_BORDER,
    DEFAULT_QR_BOX_SIZE,
    DEFAULT_QR_ERROR_CORRECTION,
    DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY,
    SETTING_KEY_BARCODE_BAR_HEIGHT,
    SETTING_KEY_BARCODE_BAR_WIDTH,
    SETTING_KEY_BARCODE_INCLUDE_HUMAN_READABLE,
    SETTING_KEY_BARCODE_SYMBOLOGY,
    SETTING_KEY_DEFAULT_LABEL_TECHNOLOGY,
    SETTING_KEY_LABEL_HEIGHT_MM,
    SETTING_KEY_LABEL_WIDTH_MM,
    SETTING_KEY_PRINT_FORMAT,
    SETTING_KEY_QR_BORDER,
    SETTING_KEY_QR_BOX_SIZE,
    SETTING_KEY_QR_ERROR_CORRECTION,
    get_warehouse_code_settings,
    normalize_label_technology,
    normalize_print_format,
    normalize_reprint_policy,
)


class SettingsService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def get_password_policy(self) -> PasswordPolicyPublic:
        return PasswordPolicyPublic.model_validate(password_policy_admin_view(db=self._db))

    def put_password_policy(self, payload: PasswordPolicyPublic) -> PasswordPolicyPublic:
        mapping: list[tuple[str, str]] = [
            ("password.min_length", str(payload.min_length)),
            (
                "password.require_uppercase",
                "true" if payload.require_uppercase else "false",
            ),
            (
                "password.require_lowercase",
                "true" if payload.require_lowercase else "false",
            ),
            ("password.require_digit", "true" if payload.require_digit else "false"),
            (
                "password.require_special",
                "true" if payload.require_special else "false",
            ),
            ("password.max_age_days", str(payload.max_age_days)),
        ]
        for key, value in mapping:
            self._upsert(key, value)
        self._db.commit()
        clear_setting_cache(*[k for k, _ in mapping])
        return self.get_password_policy()

    def get_auth_policy(self) -> AuthPolicyPublic:
        def b(key: str, default: bool) -> bool:
            row = self._db.scalar(select(Setting).where(Setting.key == key))
            if row is None or row.value is None:
                return default
            return str(row.value).strip().lower() in ("1", "true", "yes", "on")

        return AuthPolicyPublic(
            password_enabled=b("auth.password_enabled", True),
            mfa_enabled=b("auth.mfa_enabled", False),
            captcha_enabled=b("auth.captcha_enabled", False),
            mfa_enforced=b("auth.mfa_enforced", False),
        )

    def put_auth_policy(self, payload: AuthPolicyPublic) -> AuthPolicyPublic:
        before = self.get_auth_policy()
        mapping: list[tuple[str, str]] = [
            ("auth.password_enabled", "true" if payload.password_enabled else "false"),
            ("auth.mfa_enabled", "true" if payload.mfa_enabled else "false"),
            ("auth.captcha_enabled", "true" if payload.captcha_enabled else "false"),
            ("auth.mfa_enforced", "true" if payload.mfa_enforced else "false"),
        ]
        for key, value in mapping:
            self._upsert(key, value)
        self._db.commit()
        clear_setting_cache(*[k for k, _ in mapping])

        # If MFA was just enabled globally, send setup emails to all active users missing setup.
        if (not before.mfa_enabled) and payload.mfa_enabled:
            stmt = (
                select(User)
                .where(User.is_active.is_(True), User.is_superuser.is_(False))
                .options(selectinload(User.mfa_record), selectinload(User.org_units))
            )
            for u in self._db.scalars(stmt).unique().all():
                maybe_send_mfa_setup_for_user(self._db, u, event_code="MFA_SETUP_REQUIRED")

        return self.get_auth_policy()

    def get_email_delivery(self) -> EmailDeliveryPublic:
        def s(key: str, default: str = "") -> str:
            row = self._db.scalar(select(Setting).where(Setting.key == key))
            if row is None or row.value is None:
                return default
            return str(row.value).strip()

        def env(key: str, default: str = "") -> str:
            return str(os.environ.get(key) or default).strip()

        def merged_text(key: str, env_key: str, default: str = "") -> str:
            value = s(key)
            if value:
                return value
            return env(env_key, default)

        def b(key: str, default: bool) -> bool:
            raw = s(key, "")
            if not raw:
                return default
            return raw.lower() in ("1", "true", "yes", "on")

        env_delivery = env("EMAIL_DELIVERY_ENABLED", "")
        db_delivery = s("email.delivery_enabled", "")
        if env_delivery:
            delivery_enabled = env_delivery.lower() in ("1", "true", "yes", "on")
        elif db_delivery:
            delivery_enabled = db_delivery.lower() in ("1", "true", "yes", "on")
        else:
            delivery_enabled = is_email_delivery_enabled()

        port_raw = merged_text("smtp.port", "SMTP_PORT", "587")
        try:
            port = int(port_raw or "587")
        except ValueError:
            port = 587

        smtp_username = merged_text("smtp.username", "SMTP_USERNAME")
        smtp_from_email = merged_text("smtp.from_email", "SMTP_FROM_EMAIL") or smtp_username

        return EmailDeliveryPublic(
            delivery_enabled=delivery_enabled,
            smtp_host=normalize_smtp_host(merged_text("smtp.host", "SMTP_HOST")),
            smtp_port=port,
            smtp_username=smtp_username,
            smtp_password="",
            password_configured=bool(s("smtp.password") or env("SMTP_PASSWORD")),
            smtp_use_tls=b(
                "smtp.use_tls",
                env("SMTP_USE_TLS", "true").lower() in ("1", "true", "yes", "on"),
            ),
            smtp_from_email=smtp_from_email,
            smtp_from_name=merged_text("smtp.from_name", "SMTP_FROM_NAME"),
        )

    def put_email_delivery(self, payload: EmailDeliveryPublic) -> EmailDeliveryPublic:
        hint = resolve_smtp_config_error(payload)
        if hint and payload.delivery_enabled:
            raise ValueError(hint)
        smtp_host = normalize_smtp_host(payload.smtp_host)
        mapping: list[tuple[str, str]] = [
            ("email.delivery_enabled", "true" if payload.delivery_enabled else "false"),
            ("smtp.host", smtp_host),
            ("smtp.port", str(payload.smtp_port)),
            ("smtp.username", payload.smtp_username.strip()),
            ("smtp.use_tls", "true" if payload.smtp_use_tls else "false"),
            ("smtp.from_email", payload.smtp_from_email.strip()),
            ("smtp.from_name", payload.smtp_from_name.strip()),
        ]
        if payload.smtp_password.strip():
            mapping.append(("smtp.password", payload.smtp_password.strip()))
        for key, value in mapping:
            self._upsert(key, value)
        self._db.commit()
        clear_setting_cache(*[k for k, _ in mapping])
        return self.get_email_delivery()

    def get_session_idle(self) -> SessionIdleSettingsPublic:
        return SessionIdleSettingsPublic(
            idle_timeout_minutes=get_session_idle_timeout_minutes(),
        )

    def put_session_idle(self, payload: SessionIdleSettingsPublic) -> SessionIdleSettingsPublic:
        minutes = max(
            MIN_IDLE_MINUTES,
            min(MAX_IDLE_MINUTES, int(payload.idle_timeout_minutes)),
        )
        self._upsert(SESSION_IDLE_SETTING_KEY, str(minutes))
        self._db.commit()
        clear_setting_cache(SESSION_IDLE_SETTING_KEY)
        return SessionIdleSettingsPublic(idle_timeout_minutes=minutes)

    def get_financial_year(self) -> FinancialYearSettingsPublic:
        cfg = get_financial_year_config()
        period = financial_year_period_for()
        return FinancialYearSettingsPublic(
            start_month=cfg.start_month,
            start_day=cfg.start_day,
            period_label=period.label,
            period_start=period.start.isoformat(),
            period_end=period.end.isoformat(),
        )

    def put_financial_year(self, payload: FinancialYearSettingsPublic) -> FinancialYearSettingsPublic:
        mapping: list[tuple[str, str]] = [
            ("financial_year.start_month", str(payload.start_month)),
            ("financial_year.start_day", str(payload.start_day)),
        ]
        for key, value in mapping:
            self._upsert(key, value)
        self._db.commit()
        clear_setting_cache(*[k for k, _ in mapping])
        return self.get_financial_year()

    def get_warehouse_code_settings(self) -> WarehouseCodeSettingsPublic:
        current = get_warehouse_code_settings(db=self._db)
        return WarehouseCodeSettingsPublic(
            default_label_technology=current.default_label_technology,
            barcode_symbology=current.barcode_symbology,
            barcode_bar_width=current.barcode_bar_width,
            barcode_bar_height=current.barcode_bar_height,
            barcode_include_human_readable=current.barcode_include_human_readable,
            qr_box_size=current.qr_box_size,
            qr_border=current.qr_border,
            qr_error_correction=current.qr_error_correction,
            label_width_mm=current.label_width_mm,
            label_height_mm=current.label_height_mm,
            print_format=current.print_format,
            scanner_reprint_policy=self._normalize_reprint_policy_value(
                self._setting_text("warehouse.labels.reprint_policy.scanner_code"),
                fallback=DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY["SCANNER_CODE"],
            ),
            rfid_reprint_policy=self._normalize_reprint_policy_value(
                self._setting_text("warehouse.labels.reprint_policy.rfid"),
                fallback=DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY["RFID"],
            ),
        )

    def put_warehouse_code_settings(
        self,
        payload: WarehouseCodeSettingsPublic,
    ) -> WarehouseCodeSettingsPublic:
        default_label_technology = normalize_label_technology(payload.default_label_technology)
        barcode_symbology = str(payload.barcode_symbology).strip().upper() or DEFAULT_BARCODE_SYMBOLOGY
        if barcode_symbology != "CODE128":
            barcode_symbology = DEFAULT_BARCODE_SYMBOLOGY

        qr_error_correction = str(payload.qr_error_correction).strip().upper() or DEFAULT_QR_ERROR_CORRECTION
        if qr_error_correction not in {"L", "M", "Q", "H"}:
            qr_error_correction = DEFAULT_QR_ERROR_CORRECTION

        print_format = normalize_print_format(payload.print_format)
        scanner_reprint_policy = self._normalize_reprint_policy_value(
            payload.scanner_reprint_policy,
            fallback=DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY["SCANNER_CODE"],
        )
        rfid_reprint_policy = self._normalize_reprint_policy_value(
            payload.rfid_reprint_policy,
            fallback=DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY["RFID"],
        )

        mapping: list[tuple[str, str]] = [
            (SETTING_KEY_DEFAULT_LABEL_TECHNOLOGY, default_label_technology),
            (SETTING_KEY_BARCODE_SYMBOLOGY, barcode_symbology),
            (SETTING_KEY_BARCODE_BAR_WIDTH, str(payload.barcode_bar_width or DEFAULT_BARCODE_BAR_WIDTH)),
            (SETTING_KEY_BARCODE_BAR_HEIGHT, str(payload.barcode_bar_height or DEFAULT_BARCODE_BAR_HEIGHT)),
            (
                SETTING_KEY_BARCODE_INCLUDE_HUMAN_READABLE,
                "true" if payload.barcode_include_human_readable else "false",
            ),
            (SETTING_KEY_QR_BOX_SIZE, str(payload.qr_box_size or DEFAULT_QR_BOX_SIZE)),
            (SETTING_KEY_QR_BORDER, str(payload.qr_border or DEFAULT_QR_BORDER)),
            (SETTING_KEY_QR_ERROR_CORRECTION, qr_error_correction),
            (SETTING_KEY_LABEL_WIDTH_MM, str(payload.label_width_mm or DEFAULT_LABEL_WIDTH_MM)),
            (SETTING_KEY_LABEL_HEIGHT_MM, str(payload.label_height_mm or DEFAULT_LABEL_HEIGHT_MM)),
            (SETTING_KEY_PRINT_FORMAT, print_format),
            ("warehouse.labels.reprint_policy.scanner_code", scanner_reprint_policy),
            ("warehouse.labels.reprint_policy.rfid", rfid_reprint_policy),
        ]
        for key, value in mapping:
            self._upsert(key, value)
        self._db.commit()
        clear_setting_cache(*[k for k, _ in mapping])
        return self.get_warehouse_code_settings()

    def _stored_smtp_password(self) -> str | None:
        row = self._db.scalar(select(Setting).where(Setting.key == "smtp.password"))
        if row is None or row.value is None:
            return None
        raw = str(row.value).strip()
        return raw or None

    def _setting_text(self, key: str, default: str = "") -> str:
        row = self._db.scalar(select(Setting).where(Setting.key == key))
        if row is None or row.value is None:
            return default
        return str(row.value).strip()

    @staticmethod
    def _normalize_reprint_policy_value(value: str | None, *, fallback: str) -> str:
        return normalize_reprint_policy(value, fallback=fallback)

    def send_test_email(
        self,
        *,
        to_email: str,
        config: EmailDeliveryPublic | None = None,
    ) -> None:
        from modules.platform.emails.service import EmailSender

        recipient = to_email.strip().lower()
        if not recipient:
            raise ValueError("to_email is required")

        cfg = None
        if config is not None:
            hint = resolve_smtp_config_error(config)
            if hint:
                raise ValueError(hint)
            cfg = smtp_config_from_public(
                config,
                stored_password=self._stored_smtp_password(),
            )
        else:
            cfg = get_smtp_config()

        if cfg is None:
            raise ValueError(
                "Email delivery is disabled or incomplete. Enable delivery, set SMTP host and From address, "
                "then save—or send the test with your current form values."
            )
        if cfg.username and not cfg.password:
            raise ValueError("App password is required for SMTP authentication.")

        sender = EmailSender()
        sender.send_email(
            to_email=recipient,
            subject="Test email — Ultra Workspace",
            body=(
                "<p>This is a test message from your workspace email settings.</p>"
                "<p>If you received this, SMTP is configured correctly.</p>"
            ),
            cfg=cfg,
        )

    def _upsert(self, key: str, value: str) -> None:
        row = self._db.scalar(select(Setting).where(Setting.key == key))
        if row is None:
            self._db.add(Setting(key=key, value=value))
        else:
            row.value = value
