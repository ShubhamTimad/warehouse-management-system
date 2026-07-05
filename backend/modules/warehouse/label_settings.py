from __future__ import annotations

from modules.platform.settings.lookup import get_setting

DEFAULT_LABEL_TECHNOLOGY = "SCANNER_CODE"
DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY = {
    "SCANNER_CODE": "KEEP_SAME_CODE",
    "RFID": "REPLACE_WITH_NEW_CODE",
}

_LABEL_TECH_ALIASES = {
    "BARCODE": "SCANNER_CODE",
    "QR_CODE": "SCANNER_CODE",
    "SCANNER": "SCANNER_CODE",
    "SCANNER_CODE": "SCANNER_CODE",
    "RFID": "RFID",
}

_REPRINT_POLICY_ALIASES = {
    "KEEP": "KEEP_SAME_CODE",
    "KEEP_SAME_CODE": "KEEP_SAME_CODE",
    "SAME": "KEEP_SAME_CODE",
    "NEW": "REPLACE_WITH_NEW_CODE",
    "REPLACE": "REPLACE_WITH_NEW_CODE",
    "REPLACE_WITH_NEW_CODE": "REPLACE_WITH_NEW_CODE",
}

SETTING_KEY_DEFAULT_LABEL_TECHNOLOGY = "warehouse.labels.default_technology"


def normalize_label_technology(value: str | None) -> str:
    if value is None:
        return DEFAULT_LABEL_TECHNOLOGY
    normalized = str(value).strip().upper().replace("-", "_").replace(" ", "_")
    return _LABEL_TECH_ALIASES.get(normalized, DEFAULT_LABEL_TECHNOLOGY)


def normalize_reprint_policy(value: str | None, *, fallback: str) -> str:
    if value is None:
        return fallback
    normalized = str(value).strip().upper().replace("-", "_").replace(" ", "_")
    return _REPRINT_POLICY_ALIASES.get(normalized, fallback)


def get_default_label_technology() -> str:
    return normalize_label_technology(get_setting(SETTING_KEY_DEFAULT_LABEL_TECHNOLOGY))


def get_reprint_policy_for_label_technology(label_technology: str | None) -> str:
    normalized_technology = normalize_label_technology(label_technology)
    setting_key = f"warehouse.labels.reprint_policy.{normalized_technology.lower()}"
    fallback = DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY[normalized_technology]
    return normalize_reprint_policy(get_setting(setting_key), fallback=fallback)
