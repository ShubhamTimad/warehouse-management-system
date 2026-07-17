from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.rack.model import Rack
from modules.platform.rack.schema import (
    RackCreate,
    RackListResponse,
    RackResponse,
    RackUpdate,
)
from modules.platform.rack.service import RackService


router = APIRouter()


def get_rack_service(db: Session = Depends(get_db)) -> RackService:
    return RackService(db)


def _translate_rack_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=RackResponse, status_code=status.HTTP_201_CREATED)
def create_rack(
    payload: RackCreate,
    svc: Annotated[RackService, Depends(get_rack_service)],
    _: Annotated[object, Depends(require_permission("rack.create"))],
) -> Rack:
    try:
        return svc.create_rack(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_rack_error(exc) from exc


@router.get("", response_model=RackListResponse)
def list_racks(
    svc: Annotated[RackService, Depends(get_rack_service)],
    _: Annotated[object, Depends(require_permission("rack.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    station_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> RackListResponse:
    items, total = svc.list_racks(
        skip=skip,
        limit=limit,
        station_id=station_id,
        is_active=is_active,
    )

    return RackListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/by-station/{station_id}", response_model=list[RackResponse])
def get_racks_by_station(
    station_id: uuid.UUID,
    svc: Annotated[RackService, Depends(get_rack_service)],
    _: Annotated[object, Depends(require_permission("rack.view"))],
) -> list[Rack]:
    try:
        return svc.get_racks_by_station(station_id)
    except NotFoundError as exc:
        raise _translate_rack_error(exc) from exc


@router.get("/{rack_id}", response_model=RackResponse)
def get_rack(
    rack_id: uuid.UUID,
    svc: Annotated[RackService, Depends(get_rack_service)],
    _: Annotated[object, Depends(require_permission("rack.view"))],
) -> Rack:
    try:
        return svc.get_rack(rack_id)
    except NotFoundError as exc:
        raise _translate_rack_error(exc) from exc


@router.patch("/{rack_id}", response_model=RackResponse)
def update_rack(
    rack_id: uuid.UUID,
    payload: RackUpdate,
    svc: Annotated[RackService, Depends(get_rack_service)],
    _: Annotated[object, Depends(require_permission("rack.update"))],
) -> Rack:
    try:
        return svc.update_rack(rack_id, payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_rack_error(exc) from exc

