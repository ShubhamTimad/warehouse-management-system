from pathlib import Path
import time

ASSETS_DIR = Path(__file__).resolve().parents[3] / "assets"
ALLOWED_MEDIA_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
}
EXT_TO_MEDIA = {v: k for k, v in ALLOWED_MEDIA_TYPES.items()}
MAX_LOGO_BYTES = 2 * 1024 * 1024


def find_brand_logo() -> tuple[Path, str, str] | None:
    if not ASSETS_DIR.exists():
        return None
    for ext, media_type in EXT_TO_MEDIA.items():
        path = ASSETS_DIR / f"brand-logo{ext}"
        if path.is_file():
            version = str(int(path.stat().st_mtime_ns))
            return path, media_type, version
    return None


def save_brand_logo(content: bytes, content_type: str) -> str:
    ext = ALLOWED_MEDIA_TYPES.get((content_type or "").split(";")[0].strip().lower())
    if not ext:
        raise ValueError("Only PNG, JPEG, WEBP, or SVG logo files are allowed.")
    if not content or len(content) > MAX_LOGO_BYTES:
        raise ValueError("Logo file must be non-empty and at most 2 MB.")
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    delete_brand_logo()
    target = ASSETS_DIR / f"brand-logo{ext}"
    target.write_bytes(content)
    return str(int(target.stat().st_mtime_ns or time.time_ns()))


def delete_brand_logo() -> None:
    if not ASSETS_DIR.exists():
        return
    for ext in EXT_TO_MEDIA:
        path = ASSETS_DIR / f"brand-logo{ext}"
        if path.is_file():
            path.unlink()
