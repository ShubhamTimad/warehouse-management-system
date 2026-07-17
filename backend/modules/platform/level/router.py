from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.level.model import Level
from modules.platform.level.schema import (
    LevelCreate,
    LevelListResponse,
    LevelResponse,
    LevelUpdate,
)
from modules.platform.level.service import LevelService


router = APIRouter()


def get_level_service(db: Session = Depends(get_db)) -> LevelService:
    return LevelService(db)


def _translate_level_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=LevelResponse, status_code=status.HTTP_201_CREATED)
def create_level(
    payload: LevelCreate,
    svc: Annotated[LevelService, Depends(get_level_service)],
    _: Annotated[object, Depends(require_permission("level.create"))],
) -> Level:
    try:
        return svc.create_level(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_level_error(exc) from exc


@router.get("", response_model=LevelListResponse)
def list_levels(
    svc: Annotated[LevelService, Depends(get_level_service)],
    _: Annotated[object, Depends(require_permission("level.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    rack_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> LevelListResponse:
    items, total = svc.list_levels(
        skip=skip,
        limit=limit,
        rack_id=rack_id,
        is_active=is_active,
    )

    return LevelListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/by-rack/{rack_id}", response_model=list[LevelResponse])
def get_levels_by_rack(
    rack_id: uuid.UUID,
    svc: Annotated[LevelService, Depends(get_level_service)],
    _: Annotated[object, Depends(require_permission("level.view"))],
) -> list[Level]:
    try:
        return svc.get_levels_by_rack(rack_id)
    except NotFoundError as exc:
        raise _translate_level_error(exc) from exc


@router.get("/{level_id}", response_model=LevelResponse)
def get_level(
    level_id: uuid.UUID,
    svc: Annotated[LevelService, Depends(get_level_service)],
    _: Annotated[object, Depends(require_permission("level.view"))],
) -> Level:
    try:
        return svc.get_level(level_id)
    except NotFoundError as exc:
        raise _translate_level_error(exc) from exc


@router.patch("/{level_id}", response_model=LevelResponse)
def update_level(
    level_id: uuid.UUID,
    payload: LevelUpdate,
    svc: Annotated[LevelService, Depends(get_level_service)],
    _: Annotated[object, Depends(require_permission("level.update"))],
) -> Level:
    try:
        return svc.update_level(level_id, payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_level_error(exc) from exc
