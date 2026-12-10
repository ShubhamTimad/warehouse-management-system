from __future__ import annotations

from dataclasses import dataclass

from fastapi import Response


@dataclass(frozen=True, slots=True)
class PaginationParams:
    offset: int
    limit: int
    page: int
    page_size: int


def resolve_pagination(
    *,
    skip: int = 0,
    offset: int | None = None,
    limit: int = 20,
    page: int | None = None,
    page_size: int | None = None,
    max_limit: int = 2000,
) -> PaginationParams:
    """Normalize skip/offset/limit and page/page_size query parameters."""
    safe_limit = min(max(1, int(limit)), max_limit)
    if page is not None:
        safe_page = max(1, int(page))
        effective_limit = min(max(1, int(page_size or safe_limit)), max_limit)
        effective_offset = (safe_page - 1) * effective_limit
        return PaginationParams(
            offset=effective_offset,
            limit=effective_limit,
            page=safe_page,
            page_size=effective_limit,
        )
    raw_offset = offset if offset is not None else skip
    effective_offset = max(0, int(raw_offset))
    return PaginationParams(
        offset=effective_offset,
        limit=safe_limit,
        page=(effective_offset // safe_limit) + 1,
        page_size=safe_limit,
    )


def set_pagination_headers(
    response: Response | None,
    *,
    total: int | None = None,
    offset: int = 0,
    limit: int = 20,
) -> None:
    """Attach standard pagination response headers without changing array response bodies."""
    if response is None:
        return
    safe_limit = max(1, int(limit))
    page = (max(0, int(offset)) // safe_limit) + 1
    if total is not None:
        response.headers["X-Total-Count"] = str(total)
    response.headers["X-Page"] = str(page)
    response.headers["X-Page-Size"] = str(safe_limit)
