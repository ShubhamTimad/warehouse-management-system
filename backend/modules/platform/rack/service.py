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
from modules.platform.rack.schema import (
    RackCreate,
    RackUpdate,
    RackWithBinsGenerateRequest,
)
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


    def create_rack_with_bins(
        self,
        data: RackWithBinsGenerateRequest,
    ) -> dict[str, object]:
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
        self._db.flush()

        levels = data.levels if data.levels else ["A", "B", "C", "D"]
        bays = max(1, min(data.bays_per_level, 50))
        created_bins: list[Bin] = []

        for level in levels:
            lvl_clean = str(level).strip().upper()
            if not lvl_clean:
                continue
            for bay in range(1, bays + 1):
                if data.bin_naming_pattern and "{level}" in data.bin_naming_pattern:
                    b_code = (
                        data.bin_naming_pattern
                        .replace("{rack_code}", data.rack_code)
                        .replace("{level}", lvl_clean)
                        .replace("{bay}", f"{bay:02d}")
                    ).upper()
                else:
                    b_code = f"BIN-{data.rack_code}-{lvl_clean}{bay:02d}".upper()

                b_name = f"Bin {lvl_clean}{bay:02d} ({data.rack_code})"

                existing_bin = self._db.scalar(
                    select(Bin.id).where(
                        Bin.storage_location_id == data.storage_location_id,
                        func.upper(Bin.bin_code) == b_code,
                    )
                )
                if existing_bin is not None:
                    self._db.rollback()
                    raise ConflictError(f"Bin with code '{b_code}' already exists in this storage location.")

                bin_obj = Bin(
                    bin_code=b_code,
                    bin_name=b_name,
                    description=f"Storage bin level {lvl_clean} position {bay:02d} on rack {data.rack_code}.",
                    storage_location_id=data.storage_location_id,
                    rack_id=rack.id,
                    is_active=True,
                )
                self._db.add(bin_obj)
                created_bins.append(bin_obj)

        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError("Failed to generate rack and bins due to a conflict.") from exc

        self._db.refresh(rack)
        for b in created_bins:
            self._db.refresh(b)

        reloaded_rack = self.get_rack(rack.id)
        return {
            "rack": reloaded_rack,
            "bins": created_bins,
            "total_bins_created": len(created_bins),
        }

    def get_warehouse_map_layout(self, warehouse_id: str) -> dict[str, object]:
        import json
        from modules.platform.settings.lookup import get_setting

        key = f"warehouse_map_layout_{warehouse_id}"
        raw = get_setting(self._db, key)
        if not raw:
            return {"racks": {}, "gridSettings": {}}
        try:
            return json.loads(raw)
        except Exception:
            return {"racks": {}, "gridSettings": {}}

    def save_warehouse_map_layout(self, warehouse_id: str, layout_data: dict[str, object]) -> dict[str, object]:
        import json
        from modules.platform.settings.model import Setting

        key = f"warehouse_map_layout_{warehouse_id}"
        val = json.dumps(layout_data)
        row = self._db.scalar(select(Setting).where(Setting.key == key))
        if row is None:
            row = Setting(key=key, value=val)
            self._db.add(row)
        else:
            row.value = val
        self._db.commit()
        return layout_data


def get_rack_service(db: Session = Depends(get_db)) -> RackService:
    return RackService(db)
