from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.station.model import Station
from modules.platform.station.schema import StationCreate, StationUpdate
from modules.platform.storage_location.model import StorageLocation


class StationService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_storage_location(self, storage_location_id: uuid.UUID) -> StorageLocation:
        storage_location = self._db.get(StorageLocation, storage_location_id)
        if storage_location is None:
            raise NotFoundError("StorageLocation", str(storage_location_id))
        return storage_location

    def _ensure_unique_code(
        self,
        storage_location_id: uuid.UUID,
        station_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Station.id).where(
            Station.storage_location_id == storage_location_id,
            Station.station_code == station_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Station.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A station with this code already exists in the storage location."
            )

    def create_station(self, data: StationCreate) -> Station:
        self._get_storage_location(data.storage_location_id)
        self._ensure_unique_code(data.storage_location_id, data.station_code)

        station = Station(
            station_code=data.station_code,
            station_name=data.station_name,
            description=data.description,
            storage_location_id=data.storage_location_id,
            is_active=True,
        )
        self._db.add(station)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "A station with this code already exists in the storage location."
            ) from None

        self._db.refresh(station)
        return station

    def get_station(self, station_id: uuid.UUID) -> Station:
        station = self._db.get(Station, station_id)
        if station is None:
            raise NotFoundError("Station", str(station_id))
        return station

    def update_station(self, station_id: uuid.UUID, data: StationUpdate) -> Station:
        station = self.get_station(station_id)
        updates = data.model_dump(exclude_unset=True)

        current_storage_location_id = station.storage_location_id
        storage_location_id = updates.get(
            "storage_location_id",
            current_storage_location_id,
        )
        station_code = updates.get("station_code", station.station_code)

        if "storage_location_id" in updates and updates["storage_location_id"] is not None:
            self._get_storage_location(updates["storage_location_id"])
            station.storage_location_id = updates["storage_location_id"]

        if (
            storage_location_id != current_storage_location_id
            or station_code != station.station_code
        ):
            self._ensure_unique_code(
                storage_location_id,
                station_code,
                exclude_id=station.id,
            )

        if "station_code" in updates and updates["station_code"] is not None:
            station.station_code = updates["station_code"]

        if "station_name" in updates and updates["station_name"] is not None:
            station.station_name = updates["station_name"]

        if "description" in updates:
            station.description = updates["description"]

        if "is_active" in updates and updates["is_active"] is not None:
            station.is_active = updates["is_active"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update station because of a constraint violation."
            ) from None

        self._db.refresh(station)
        return station

    def list_stations(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        storage_location_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Station], int]:
        filters = []

        if storage_location_id is not None:
            filters.append(Station.storage_location_id == storage_location_id)

        if is_active is not None:
            filters.append(Station.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Station)
        list_stmt = select(Station)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                Station.station_name.asc(),
                Station.station_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        return list(self._db.scalars(list_stmt).all()), total

    def get_stations_by_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> list[Station]:
        self._get_storage_location(storage_location_id)

        stmt = (
            select(Station)
            .where(
                Station.storage_location_id == storage_location_id,
                Station.is_active.is_(True),
            )
            .order_by(
                Station.station_name.asc(),
                Station.station_code.asc(),
            )
        )

        return list(self._db.scalars(stmt).all())
