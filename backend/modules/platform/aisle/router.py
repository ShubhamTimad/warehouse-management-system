from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.aisle.model import Aisle
from modules.platform.aisle.schema import (
    AisleCreate,
    AisleListResponse,
    AisleResponse,
    AisleUpdate,
)
from modules.platform.aisle.service import AisleService


router = APIRouter()


def get_aisle_service(db: Session = Depends(get_db)) -> AisleService:
    return AisleService(db)


def _translate_aisle_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=AisleResponse, status_code=status.HTTP_201_CREATED)
def create_aisle(
    payload: AisleCreate,
    svc: Annotated[AisleService, Depends(get_aisle_service)],
    _: Annotated[object, Depends(require_permission("aisle.create"))],
) -> Aisle:
    try:
        return svc.create_aisle(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_aisle_error(exc) from exc


@router.get("", response_model=AisleListResponse)
def list_aisles(
    svc: Annotated[AisleService, Depends(get_aisle_service)],
    _: Annotated[object, Depends(require_permission("aisle.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    station_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> AisleListResponse:
    items, total = svc.list_aisles(
        skip=skip,
        limit=limit,
        station_id=station_id,
        is_active=is_active,
    )

    return AisleListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/by-station/{station_id}", response_model=list[AisleResponse])
def get_aisles_by_station(
    station_id: uuid.UUID,
    svc: Annotated[AisleService, Depends(get_aisle_service)],
    _: Annotated[object, Depends(require_permission("aisle.view"))],
) -> list[Aisle]:
    try:
        return svc.get_aisles_by_station(station_id)
    except NotFoundError as exc:
        raise _translate_aisle_error(exc) from exc


@router.get("/{aisle_id}", response_model=AisleResponse)
def get_aisle(
    aisle_id: uuid.UUID,
    svc: Annotated[AisleService, Depends(get_aisle_service)],
    _: Annotated[object, Depends(require_permission("aisle.view"))],
) -> Aisle:
    try:
        return svc.get_aisle(aisle_id)
    except NotFoundError as exc:
        raise _translate_aisle_error(exc) from exc


@router.patch("/{aisle_id}", response_model=AisleResponse)
def update_aisle(
    aisle_id: uuid.UUID,
    payload: AisleUpdate,
    svc: Annotated[AisleService, Depends(get_aisle_service)],
    _: Annotated[object, Depends(require_permission("aisle.update"))],
) -> Aisle:
    try:
        return svc.update_aisle(aisle_id, payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_aisle_error(exc) from exc

