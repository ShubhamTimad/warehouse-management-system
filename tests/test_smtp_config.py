from __future__ import annotations

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from db.base import Base
from modules.platform.settings.lookup import clear_setting_cache
from modules.platform.settings.service import SettingsService
from modules.platform.settings.smtp_config import get_smtp_config, is_email_delivery_enabled


@pytest.fixture(autouse=True)
def reset_setting_cache() -> None:
    clear_setting_cache()
    yield
    clear_setting_cache()


@pytest.fixture()
def db() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    with SessionLocal() as session:
        yield session


def test_env_override_enables_delivery_even_without_db_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("modules.platform.settings.smtp_config.get_setting", lambda *_args, **_kwargs: None)
    monkeypatch.setenv("EMAIL_DELIVERY_ENABLED", "true")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "noreply@example.com")
    monkeypatch.setenv("SMTP_PASSWORD", "app-password")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "noreply@example.com")
    monkeypatch.setenv("SMTP_FROM_NAME", "Ultra Workspace")

    assert is_email_delivery_enabled() is True

    cfg = get_smtp_config()
    assert cfg is not None
    assert cfg.host == "smtp.gmail.com"
    assert cfg.from_email == "noreply@example.com"


def test_settings_service_reports_env_backed_email_config(
    db: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("EMAIL_DELIVERY_ENABLED", "true")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "noreply@example.com")
    monkeypatch.setenv("SMTP_PASSWORD", "app-password")
    monkeypatch.setenv("SMTP_USE_TLS", "true")
    monkeypatch.setenv("SMTP_FROM_EMAIL", "noreply@example.com")
    monkeypatch.setenv("SMTP_FROM_NAME", "Ultra Workspace")

    settings = SettingsService(db).get_email_delivery()

    assert settings.delivery_enabled is True
    assert settings.smtp_host == "smtp.gmail.com"
    assert settings.smtp_port == 587
    assert settings.smtp_username == "noreply@example.com"
    assert settings.password_configured is True
    assert settings.smtp_use_tls is True
    assert settings.smtp_from_email == "noreply@example.com"
    assert settings.smtp_from_name == "Ultra Workspace"
