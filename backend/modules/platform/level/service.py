from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.level.model import Level
from modules.platform.level.schema import LevelCreate, LevelUpdate
from modules.platform.rack.model import Rack


class LevelService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_rack(self, rack_id: uuid.UUID) -> Rack:
        rack = self._db.get(Rack, rack_id)
        if rack is None:
            raise NotFoundError("Rack", str(rack_id))
        return rack

    def _ensure_unique_code(
        self,
        rack_id: uuid.UUID,
        level_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Level.id).where(
            Level.rack_id == rack_id,
            Level.level_code == level_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Level.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError("A level with this code already exists in the rack.")

    def create_level(self, data: LevelCreate) -> Level:
        self._get_rack(data.rack_id)
        self._ensure_unique_code(data.rack_id, data.level_code)

        level = Level(
            level_code=data.level_code,
            level_name=data.level_name,
            description=data.description,
            rack_id=data.rack_id,
            is_active=True,
        )
        self._db.add(level)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("A level with this code already exists in the rack.") from None

        self._db.refresh(level)
        return level

    def get_level(self, level_id: uuid.UUID) -> Level:
        level = self._db.get(Level, level_id)
        if level is None:
            raise NotFoundError("Level", str(level_id))
        return level

    def update_level(self, level_id: uuid.UUID, data: LevelUpdate) -> Level:
        level = self.get_level(level_id)
        updates = data.model_dump(exclude_unset=True)

        current_rack_id = level.rack_id
        rack_id = updates.get("rack_id", current_rack_id)
        level_code = updates.get("level_code", level.level_code)

        if "rack_id" in updates and updates["rack_id"] is not None:
            self._get_rack(updates["rack_id"])
            level.rack_id = updates["rack_id"]

        if rack_id != current_rack_id or level_code != level.level_code:
            self._ensure_unique_code(
                rack_id,
                level_code,
                exclude_id=level.id,
            )

        if "level_code" in updates and updates["level_code"] is not None:
            level.level_code = updates["level_code"]

        if "level_name" in updates and updates["level_name"] is not None:
            level.level_name = updates["level_name"]

        if "description" in updates:
            level.description = updates["description"]

        if "is_active" in updates and updates["is_active"] is not None:
            level.is_active = updates["is_active"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update level because of a constraint violation."
            ) from None

        self._db.refresh(level)
        return level

    def list_levels(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        rack_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Level], int]:
        filters = []

        if rack_id is not None:
            filters.append(Level.rack_id == rack_id)

        if is_active is not None:
            filters.append(Level.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Level)
        list_stmt = select(Level)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                Level.level_name.asc(),
                Level.level_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)
        return list(self._db.scalars(list_stmt).all()), total

    def get_levels_by_rack(self, rack_id: uuid.UUID) -> list[Level]:
        self._get_rack(rack_id)

        stmt = (
            select(Level)
            .where(
                Level.rack_id == rack_id,
                Level.is_active.is_(True),
            )
            .order_by(
                Level.level_name.asc(),
                Level.level_code.asc(),
            )
        )

        return list(self._db.scalars(stmt).all())
