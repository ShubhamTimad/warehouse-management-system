from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.aisle.model import Aisle
from modules.platform.aisle.schema import AisleCreate, AisleUpdate
from modules.platform.station.model import Station


class AisleService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_station(self, station_id: uuid.UUID) -> Station:
        station = self._db.get(Station, station_id)
        if station is None:
            raise NotFoundError("Station", str(station_id))
        return station

    def _ensure_unique_code(
        self,
        station_id: uuid.UUID,
        aisle_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Aisle.id).where(
            Aisle.station_id == station_id,
            Aisle.aisle_code == aisle_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Aisle.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError("An aisle with this code already exists in the station.")

    def create_aisle(self, data: AisleCreate) -> Aisle:
        self._get_station(data.station_id)
        self._ensure_unique_code(data.station_id, data.aisle_code)

        aisle = Aisle(
            aisle_code=data.aisle_code,
            aisle_name=data.aisle_name,
            description=data.description,
            station_id=data.station_id,
            is_active=True,
        )
        self._db.add(aisle)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("An aisle with this code already exists in the station.") from None

        self._db.refresh(aisle)
        return aisle

    def get_aisle(self, aisle_id: uuid.UUID) -> Aisle:
        aisle = self._db.get(Aisle, aisle_id)
        if aisle is None:
            raise NotFoundError("Aisle", str(aisle_id))
        return aisle

    def update_aisle(self, aisle_id: uuid.UUID, data: AisleUpdate) -> Aisle:
        aisle = self.get_aisle(aisle_id)
        updates = data.model_dump(exclude_unset=True)

        current_station_id = aisle.station_id
        station_id = updates.get("station_id", current_station_id)
        aisle_code = updates.get("aisle_code", aisle.aisle_code)

        if "station_id" in updates and updates["station_id"] is not None:
            self._get_station(updates["station_id"])
            aisle.station_id = updates["station_id"]

        if station_id != current_station_id or aisle_code != aisle.aisle_code:
            self._ensure_unique_code(
                station_id,
                aisle_code,
                exclude_id=aisle.id,
            )

        if "aisle_code" in updates and updates["aisle_code"] is not None:
            aisle.aisle_code = updates["aisle_code"]

        if "aisle_name" in updates and updates["aisle_name"] is not None:
            aisle.aisle_name = updates["aisle_name"]

        if "description" in updates:
            aisle.description = updates["description"]

        if "is_active" in updates and updates["is_active"] is not None:
            aisle.is_active = updates["is_active"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update aisle because of a constraint violation."
            ) from None

        self._db.refresh(aisle)
        return aisle

    def list_aisles(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        station_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Aisle], int]:
        filters = []

        if station_id is not None:
            filters.append(Aisle.station_id == station_id)

        if is_active is not None:
            filters.append(Aisle.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Aisle)
        list_stmt = select(Aisle)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                Aisle.aisle_name.asc(),
                Aisle.aisle_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        return list(self._db.scalars(list_stmt).all()), total

    def get_aisles_by_station(self, station_id: uuid.UUID) -> list[Aisle]:
        self._get_station(station_id)

        stmt = (
            select(Aisle)
            .where(
                Aisle.station_id == station_id,
                Aisle.is_active.is_(True),
            )
            .order_by(
                Aisle.aisle_name.asc(),
                Aisle.aisle_code.asc(),
            )
        )

        return list(self._db.scalars(stmt).all())
