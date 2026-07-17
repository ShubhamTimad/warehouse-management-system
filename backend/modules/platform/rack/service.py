from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from modules.errors import ConflictError, NotFoundError
from modules.platform.aisle.model import Aisle
from modules.platform.rack.model import Rack
from modules.platform.rack.schema import RackCreate, RackUpdate
from modules.platform.station.model import Station


def _truncate_with_suffix(base: str, suffix: str, max_length: int) -> str:
    if len(base) + len(suffix) <= max_length:
        return f"{base}{suffix}"
    return f"{base[: max_length - len(suffix)]}{suffix}"


class RackService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_station(self, station_id: uuid.UUID) -> Station:
        station = self._db.get(Station, station_id)
        if station is None:
            raise NotFoundError("Station", str(station_id))
        return station

    def _get_or_create_station_aisle(self, station_id: uuid.UUID) -> Aisle:
        station = self._get_station(station_id)

        aisle = self._db.scalar(
            select(Aisle)
            .where(Aisle.station_id == station_id)
            .order_by(
                Aisle.created_at.asc(),
                Aisle.aisle_name.asc(),
                Aisle.aisle_code.asc(),
            )
        )
        if aisle is not None:
            return aisle

        aisle = Aisle(
            aisle_code=_truncate_with_suffix(station.station_code, "-A1", 64),
            aisle_name=_truncate_with_suffix(station.station_name, " Aisle 1", 255),
            description="Auto-created default aisle for rack assignment.",
            station_id=station_id,
            is_active=True,
        )
        self._db.add(aisle)
        self._db.flush()
        return aisle

    def _ensure_unique_code(
        self,
        aisle_id: uuid.UUID,
        rack_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Rack.id).where(
            Rack.aisle_id == aisle_id,
            Rack.rack_code == rack_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Rack.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError("A rack with this code already exists in the station.")

    def create_rack(self, data: RackCreate) -> Rack:
        aisle = self._get_or_create_station_aisle(data.station_id)
        self._ensure_unique_code(aisle.id, data.rack_code)

        rack = Rack(
            rack_code=data.rack_code,
            rack_name=data.rack_name,
            description=data.description,
            aisle_id=aisle.id,
            is_active=True,
        )
        self._db.add(rack)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("A rack with this code already exists in the station.") from None

        self._db.refresh(rack)
        return self.get_rack(rack.id)

    def get_rack(self, rack_id: uuid.UUID) -> Rack:
        stmt = (
            select(Rack)
            .options(joinedload(Rack.aisle))
            .where(Rack.id == rack_id)
        )
        rack = self._db.scalar(stmt)
        if rack is None:
            raise NotFoundError("Rack", str(rack_id))
        return rack

    def update_rack(self, rack_id: uuid.UUID, data: RackUpdate) -> Rack:
        rack = self.get_rack(rack_id)
        updates = data.model_dump(exclude_unset=True)

        new_aisle_id = rack.aisle_id
        new_rack_code = updates.get("rack_code", rack.rack_code)
        if "station_id" in updates and updates["station_id"] is not None:
            new_aisle_id = self._get_or_create_station_aisle(updates["station_id"]).id

        if new_aisle_id != rack.aisle_id or new_rack_code != rack.rack_code:
            self._ensure_unique_code(
                new_aisle_id,
                new_rack_code,
                exclude_id=rack.id,
            )

        if "rack_code" in updates and updates["rack_code"] is not None:
            rack.rack_code = updates["rack_code"]

        if "rack_name" in updates and updates["rack_name"] is not None:
            rack.rack_name = updates["rack_name"]

        if "description" in updates:
            rack.description = updates["description"]

        if "station_id" in updates and updates["station_id"] is not None:
            rack.aisle_id = new_aisle_id

        if "is_active" in updates and updates["is_active"] is not None:
            rack.is_active = updates["is_active"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update rack because of a constraint violation."
            ) from None

        self._db.refresh(rack)
        return self.get_rack(rack.id)

    def list_racks(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        station_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Rack], int]:
        count_stmt = select(func.count()).select_from(Rack)
        list_stmt = select(Rack).options(joinedload(Rack.aisle))

        if station_id is not None:
            count_stmt = count_stmt.join(Aisle, Rack.aisle_id == Aisle.id).where(
                Aisle.station_id == station_id
            )
            list_stmt = list_stmt.join(Aisle, Rack.aisle_id == Aisle.id).where(
                Aisle.station_id == station_id
            )

        if is_active is not None:
            count_stmt = count_stmt.where(Rack.is_active.is_(is_active))
            list_stmt = list_stmt.where(Rack.is_active.is_(is_active))

        list_stmt = (
            list_stmt.order_by(
                Rack.rack_name.asc(),
                Rack.rack_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        items = list(self._db.scalars(list_stmt).unique().all())
        return items, total

    def get_racks_by_station(self, station_id: uuid.UUID) -> list[Rack]:
        self._get_station(station_id)

        stmt = (
            select(Rack)
            .join(Aisle, Rack.aisle_id == Aisle.id)
            .options(joinedload(Rack.aisle))
            .where(
                Aisle.station_id == station_id,
                Rack.is_active.is_(True),
            )
            .order_by(
                Rack.rack_name.asc(),
                Rack.rack_code.asc(),
            )
        )

        return list(self._db.scalars(stmt).unique().all())
