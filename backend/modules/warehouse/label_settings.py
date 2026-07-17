from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from modules.platform.settings.lookup import get_setting

DEFAULT_LABEL_TECHNOLOGY = "SCANNER_CODE"
DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY = {
    "SCANNER_CODE": "KEEP_SAME_CODE",
    "RFID": "REPLACE_WITH_NEW_CODE",
}
DEFAULT_BARCODE_SYMBOLOGY = "CODE128"
DEFAULT_BARCODE_BAR_WIDTH = 1.2
DEFAULT_BARCODE_BAR_HEIGHT = 42.0
DEFAULT_BARCODE_INCLUDE_HUMAN_READABLE = True
DEFAULT_QR_BOX_SIZE = 8
DEFAULT_QR_BORDER = 4
DEFAULT_QR_ERROR_CORRECTION = "M"
DEFAULT_LABEL_WIDTH_MM = 100.0
DEFAULT_LABEL_HEIGHT_MM = 50.0
DEFAULT_PRINT_FORMAT = "BOTH"

_LABEL_TECH_ALIASES = {
    "BARCODE": "SCANNER_CODE",
    "QR_CODE": "SCANNER_CODE",
    "SCANNER": "SCANNER_CODE",
    "SCANNER_CODE": "SCANNER_CODE",
    "RFID": "RFID",
}

_PRINT_FORMAT_ALIASES = {
    "BARCODE": "BARCODE_ONLY",
    "BARCODE_ONLY": "BARCODE_ONLY",
    "QR": "QR_ONLY",
    "QR_ONLY": "QR_ONLY",
    "BOTH": "BOTH",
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
SETTING_KEY_BARCODE_SYMBOLOGY = "warehouse.labels.barcode.symbology"
SETTING_KEY_BARCODE_BAR_WIDTH = "warehouse.labels.barcode.bar_width"
SETTING_KEY_BARCODE_BAR_HEIGHT = "warehouse.labels.barcode.bar_height"
SETTING_KEY_BARCODE_INCLUDE_HUMAN_READABLE = "warehouse.labels.barcode.include_human_readable"
SETTING_KEY_QR_BOX_SIZE = "warehouse.labels.qr.box_size"
SETTING_KEY_QR_BORDER = "warehouse.labels.qr.border"
SETTING_KEY_QR_ERROR_CORRECTION = "warehouse.labels.qr.error_correction"
SETTING_KEY_LABEL_WIDTH_MM = "warehouse.labels.size.width_mm"
SETTING_KEY_LABEL_HEIGHT_MM = "warehouse.labels.size.height_mm"
SETTING_KEY_PRINT_FORMAT = "warehouse.labels.print_format"


@dataclass(frozen=True, slots=True)
class WarehouseCodeSettings:
    default_label_technology: str = DEFAULT_LABEL_TECHNOLOGY
    barcode_symbology: str = DEFAULT_BARCODE_SYMBOLOGY
    barcode_bar_width: float = DEFAULT_BARCODE_BAR_WIDTH
    barcode_bar_height: float = DEFAULT_BARCODE_BAR_HEIGHT
    barcode_include_human_readable: bool = DEFAULT_BARCODE_INCLUDE_HUMAN_READABLE
    qr_box_size: int = DEFAULT_QR_BOX_SIZE
    qr_border: int = DEFAULT_QR_BORDER
    qr_error_correction: str = DEFAULT_QR_ERROR_CORRECTION
    label_width_mm: float = DEFAULT_LABEL_WIDTH_MM
    label_height_mm: float = DEFAULT_LABEL_HEIGHT_MM
    print_format: str = DEFAULT_PRINT_FORMAT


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


def normalize_print_format(value: str | None) -> str:
    if value is None:
        return DEFAULT_PRINT_FORMAT
    normalized = str(value).strip().upper().replace("-", "_").replace(" ", "_")
    return _PRINT_FORMAT_ALIASES.get(normalized, DEFAULT_PRINT_FORMAT)


def _get_int_setting(key: str, default: int, *, db: Session | None = None) -> int:
    raw = get_setting(key, db=db)
    if raw is None:
        return default
    try:
        return int(str(raw).strip())
    except (TypeError, ValueError):
        return default


def _get_float_setting(key: str, default: float, *, db: Session | None = None) -> float:
    raw = get_setting(key, db=db)
    if raw is None:
        return default
    try:
        return float(str(raw).strip())
    except (TypeError, ValueError):
        return default


def _get_bool_setting(key: str, default: bool, *, db: Session | None = None) -> bool:
    raw = get_setting(key, db=db)
    if raw is None:
        return default
    return str(raw).strip().lower() in {"1", "true", "yes", "on"}


def get_default_label_technology(*, db: Session | None = None) -> str:
    return normalize_label_technology(get_setting(SETTING_KEY_DEFAULT_LABEL_TECHNOLOGY, db=db))


def get_reprint_policy_for_label_technology(
    label_technology: str | None,
    *,
    db: Session | None = None,
) -> str:
    normalized_technology = normalize_label_technology(label_technology)
    setting_key = f"warehouse.labels.reprint_policy.{normalized_technology.lower()}"
    fallback = DEFAULT_REPRINT_POLICY_BY_TECHNOLOGY[normalized_technology]
    return normalize_reprint_policy(get_setting(setting_key, db=db), fallback=fallback)


def get_warehouse_code_settings(*, db: Session | None = None) -> WarehouseCodeSettings:
    barcode_symbology = str(
        get_setting(SETTING_KEY_BARCODE_SYMBOLOGY, db=db) or DEFAULT_BARCODE_SYMBOLOGY
    ).strip().upper()
    if barcode_symbology != "CODE128":
        barcode_symbology = DEFAULT_BARCODE_SYMBOLOGY

    qr_error_correction = str(
        get_setting(SETTING_KEY_QR_ERROR_CORRECTION, db=db) or DEFAULT_QR_ERROR_CORRECTION
    ).strip().upper()
    if qr_error_correction not in {"L", "M", "Q", "H"}:
        qr_error_correction = DEFAULT_QR_ERROR_CORRECTION

    return WarehouseCodeSettings(
        default_label_technology=get_default_label_technology(db=db),
        barcode_symbology=barcode_symbology,
        barcode_bar_width=_get_float_setting(
            SETTING_KEY_BARCODE_BAR_WIDTH,
            DEFAULT_BARCODE_BAR_WIDTH,
            db=db,
        ),
        barcode_bar_height=_get_float_setting(
            SETTING_KEY_BARCODE_BAR_HEIGHT,
            DEFAULT_BARCODE_BAR_HEIGHT,
            db=db,
        ),
        barcode_include_human_readable=_get_bool_setting(
            SETTING_KEY_BARCODE_INCLUDE_HUMAN_READABLE,
            DEFAULT_BARCODE_INCLUDE_HUMAN_READABLE,
            db=db,
        ),
        qr_box_size=_get_int_setting(SETTING_KEY_QR_BOX_SIZE, DEFAULT_QR_BOX_SIZE, db=db),
        qr_border=_get_int_setting(SETTING_KEY_QR_BORDER, DEFAULT_QR_BORDER, db=db),
        qr_error_correction=qr_error_correction,
        label_width_mm=_get_float_setting(SETTING_KEY_LABEL_WIDTH_MM, DEFAULT_LABEL_WIDTH_MM, db=db),
        label_height_mm=_get_float_setting(SETTING_KEY_LABEL_HEIGHT_MM, DEFAULT_LABEL_HEIGHT_MM, db=db),
        print_format=normalize_print_format(get_setting(SETTING_KEY_PRINT_FORMAT, db=db)),
    )
