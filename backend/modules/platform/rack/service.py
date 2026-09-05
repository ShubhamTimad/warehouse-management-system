from __future__ import annotations

import uuid
from typing import Sequence

from fastapi import Depends
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.rack.model import Rack
from modules.platform.rack.schema import RackCreate, RackUpdate
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse


class RackService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_storage_location(self, storage_location_id: uuid.UUID) -> StorageLocation:
        location = self._db.get(StorageLocation, storage_location_id)
        if location is None:
            raise NotFoundError("StorageLocation", str(storage_location_id))
        return location

    def _ensure_unique_code_in_storage_location(
        self,
        storage_location_id: uuid.UUID,
        rack_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        norm_code = rack_code.strip().upper()
        stmt = select(Rack.id).where(
            Rack.storage_location_id == storage_location_id,
            func.upper(Rack.rack_code) == norm_code,
        )
        if exclude_id is not None:
            stmt = stmt.where(Rack.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError("A rack with this code already exists in the selected storage location.")

    def create_rack(self, data: RackCreate) -> Rack:
        self._get_storage_location(data.storage_location_id)
        self._ensure_unique_code_in_storage_location(
            data.storage_location_id,
            data.rack_code,
        )
        rack = Rack(
            rack_code=data.rack_code,
            rack_name=data.rack_name,
            description=data.description,
            storage_location_id=data.storage_location_id,
            is_active=True,
        )
        self._db.add(rack)
        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("A rack with this code already exists in the selected storage location.") from None
        self._db.refresh(rack)
        return self.get_rack(rack.id)

    def update_rack(
        self,
        rack_id: uuid.UUID,
        data: RackUpdate,
    ) -> Rack:
        rack = self.get_rack(rack_id)
        updates = data.model_dump(exclude_unset=True)

        target_location_id = updates.get("storage_location_id", rack.storage_location_id)
        target_code = updates.get("rack_code", rack.rack_code)

        if "storage_location_id" in updates and updates["storage_location_id"] is not None:
            self._get_storage_location(updates["storage_location_id"])
            if updates["storage_location_id"] != rack.storage_location_id:
                linked_bins = self._db.scalar(
                    select(func.count()).select_from(Bin).where(Bin.rack_id == rack.id)
                )
                if linked_bins:
                    raise ConflictError(
                        "Cannot move this rack to another storage location while bins are mapped to it."
                    )

        if ("rack_code" in updates or "storage_location_id" in updates) and target_code:
            self._ensure_unique_code_in_storage_location(
                target_location_id,
                target_code,
                exclude_id=rack.id,
            )

        if "rack_code" in updates and updates["rack_code"] is not None:
            rack.rack_code = updates["rack_code"]
        if "rack_name" in updates and updates["rack_name"] is not None:
            rack.rack_name = updates["rack_name"]
        if "description" in updates:
            rack.description = updates["description"]
        if "storage_location_id" in updates and updates["storage_location_id"] is not None:
            rack.storage_location_id = updates["storage_location_id"]
        if "is_active" in updates and updates["is_active"] is not None:
            rack.is_active = updates["is_active"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("Could not update rack because of a constraint violation.") from None
        self._db.refresh(rack)
        return self.get_rack(rack.id)

    def get_rack(self, rack_id: uuid.UUID) -> Rack:
        stmt = (
            select(Rack)
            .options(
                joinedload(Rack.storage_location)
                .joinedload(StorageLocation.warehouse)
                .joinedload(Warehouse.plant)
            )
            .where(Rack.id == rack_id)
        )
        rack = self._db.scalar(stmt)
        if rack is None:
            raise NotFoundError("Rack", str(rack_id))
        return rack

    def list_racks(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        storage_location_id: uuid.UUID | None = None,
        warehouse_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[Sequence[Rack], int]:
        filters = []
        if storage_location_id is not None:
            filters.append(Rack.storage_location_id == storage_location_id)
        if warehouse_id is not None:
            filters.append(StorageLocation.warehouse_id == warehouse_id)
        if is_active is not None:
            filters.append(Rack.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Rack)
        list_stmt = (
            select(Rack)
            .options(
                joinedload(Rack.storage_location)
                .joinedload(StorageLocation.warehouse)
                .joinedload(Warehouse.plant)
            )
            .order_by(Rack.rack_code.asc())
        )

        if warehouse_id is not None:
            count_stmt = count_stmt.join(
                StorageLocation,
                StorageLocation.id == Rack.storage_location_id,
            )
            list_stmt = list_stmt.join(
                StorageLocation,
                StorageLocation.id == Rack.storage_location_id,
            )

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        total = self._db.scalar(count_stmt) or 0
        items = self._db.scalars(list_stmt.offset(skip).limit(limit)).unique().all()
        return items, total

    def get_racks_by_storage_location(self, storage_location_id: uuid.UUID) -> Sequence[Rack]:
        self._get_storage_location(storage_location_id)
        stmt = (
            select(Rack)
            .options(
                joinedload(Rack.storage_location)
                .joinedload(StorageLocation.warehouse)
                .joinedload(Warehouse.plant)
            )
            .where(Rack.storage_location_id == storage_location_id)
            .order_by(Rack.rack_code.asc())
        )
        return self._db.scalars(stmt).all()

    def delete_rack(self, rack_id: uuid.UUID) -> None:
        rack = self.get_rack(rack_id)
        self._db.delete(rack)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError("Could not delete rack because other records still reference it.") from exc


def get_rack_service(db: Session = Depends(get_db)) -> RackService:
    return RackService(db)
