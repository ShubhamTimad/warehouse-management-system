from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.station.model import Station
from modules.platform.station.schema import (
    StationCreate,
    StationListResponse,
    StationResponse,
    StationUpdate,
)
from modules.platform.station.service import StationService


router = APIRouter()


def get_station_service(db: Session = Depends(get_db)) -> StationService:
    return StationService(db)


def _translate_station_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=StationResponse, status_code=status.HTTP_201_CREATED)
def create_station(
    payload: StationCreate,
    svc: Annotated[StationService, Depends(get_station_service)],
    _: Annotated[object, Depends(require_permission("station.create"))],
) -> Station:
    try:
        return svc.create_station(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_station_error(exc) from exc


@router.get("", response_model=StationListResponse)
def list_stations(
    svc: Annotated[StationService, Depends(get_station_service)],
    _: Annotated[object, Depends(require_permission("station.view"))],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    storage_location_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> StationListResponse:
    items, total = svc.list_stations(
        skip=skip,
        limit=limit,
        storage_location_id=storage_location_id,
        is_active=is_active,
    )

    return StationListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/by-storage-location/{storage_location_id}", response_model=list[StationResponse])
def get_stations_by_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[StationService, Depends(get_station_service)],
    _: Annotated[object, Depends(require_permission("station.view"))],
) -> list[Station]:
    try:
        return svc.get_stations_by_storage_location(storage_location_id)
    except NotFoundError as exc:
        raise _translate_station_error(exc) from exc


@router.get("/{station_id}", response_model=StationResponse)
def get_station(
    station_id: uuid.UUID,
    svc: Annotated[StationService, Depends(get_station_service)],
    _: Annotated[object, Depends(require_permission("station.view"))],
) -> Station:
    try:
        return svc.get_station(station_id)
    except NotFoundError as exc:
        raise _translate_station_error(exc) from exc


@router.patch("/{station_id}", response_model=StationResponse)
def update_station(
    station_id: uuid.UUID,
    payload: StationUpdate,
    svc: Annotated[StationService, Depends(get_station_service)],
    _: Annotated[object, Depends(require_permission("station.update"))],
) -> Station:
    try:
        return svc.update_station(station_id, payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_station_error(exc) from exc

