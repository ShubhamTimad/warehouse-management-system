"""Redis cache helpers for hot warehouse read APIs.

Fail-open: if Redis is disabled or unreachable, callers fall through to Postgres.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
from functools import lru_cache
from typing import Any

logger = logging.getLogger(__name__)

CACHE_PREFIX = "wms:v1"
DEFAULT_TTL_SECONDS = 60


def _truthy(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


def redis_enabled() -> bool:
    if not _truthy(os.environ.get("REDIS_ENABLED", "true")):
        return False
    return bool(os.environ.get("REDIS_URL", "").strip())


@lru_cache(maxsize=1)
def _client():
    if not redis_enabled():
        return None
    try:
        import redis

        url = os.environ["REDIS_URL"].strip()
        client = redis.Redis.from_url(
            url,
            decode_responses=True,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
        )
        client.ping()
        return client
    except Exception as exc:  # noqa: BLE001 — fail-open
        logger.warning("Redis unavailable (%s); continuing without cache", exc)
        return None


def reset_client() -> None:
    """Drop cached client (tests / reconnect)."""
    _client.cache_clear()


def cache_key(resource: str, **parts: Any) -> str:
    payload = json.dumps(parts, sort_keys=True, default=str, separators=(",", ":"))
    digest = hashlib.sha1(payload.encode("utf-8")).hexdigest()[:16]
    return f"{CACHE_PREFIX}:{resource}:{digest}"


def get_json(key: str) -> Any | None:
    client = _client()
    if client is None:
        return None
    try:
        raw = client.get(key)
        if raw is None:
            return None
        return json.loads(raw)
    except Exception as exc:  # noqa: BLE001
        logger.debug("Redis GET failed for %s: %s", key, exc)
        return None


def set_json(key: str, value: Any, *, ttl_seconds: int = DEFAULT_TTL_SECONDS) -> None:
    client = _client()
    if client is None:
        return
    try:
        client.setex(key, max(1, int(ttl_seconds)), json.dumps(value, default=str))
    except Exception as exc:  # noqa: BLE001
        logger.debug("Redis SET failed for %s: %s", key, exc)


def delete_prefix(prefix: str) -> int:
    """Delete keys matching prefix* (SCAN). Returns deleted count."""
    client = _client()
    if client is None:
        return 0
    pattern = prefix if prefix.endswith("*") else f"{prefix}*"
    deleted = 0
    try:
        for key in client.scan_iter(match=pattern, count=200):
            deleted += int(client.delete(key) or 0)
    except Exception as exc:  # noqa: BLE001
        logger.debug("Redis DELETE prefix failed for %s: %s", pattern, exc)
        return deleted
    return deleted


def invalidate_inventory_caches() -> None:
    """Drop stock-sensitive list caches after putaway/pick/transfer/return."""
    delete_prefix(f"{CACHE_PREFIX}:empty-bins:")
    delete_prefix(f"{CACHE_PREFIX}:quants:")
    delete_prefix(f"{CACHE_PREFIX}:materials:")


def invalidate_master_caches() -> None:
    """Drop master/form-option caches after warehouse/SLoc/material changes."""
    delete_prefix(f"{CACHE_PREFIX}:form-options:")
    delete_prefix(f"{CACHE_PREFIX}:warehouses:")
    delete_prefix(f"{CACHE_PREFIX}:storage-locations:")
    delete_prefix(f"{CACHE_PREFIX}:materials:")


def dump_models(rows: list[Any]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for row in rows:
        if hasattr(row, "model_dump"):
            out.append(row.model_dump(mode="json"))
        elif isinstance(row, dict):
            out.append(row)
        else:
            out.append(json.loads(json.dumps(row, default=str)))
    return out


def dump_model(row: Any) -> dict[str, Any]:
    if hasattr(row, "model_dump"):
        return row.model_dump(mode="json")
    if isinstance(row, dict):
        return row
    return json.loads(json.dumps(row, default=str))
