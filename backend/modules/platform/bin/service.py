from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.bin.schema import BinCreate, BinUpdate
from modules.platform.storage_type.model import StorageType


class BinService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_storage_type(self, storage_type_id: uuid.UUID) -> StorageType:
        storage_type = self._db.get(StorageType, storage_type_id)

        if storage_type is None:
            raise NotFoundError(
                "StorageType",
                str(storage_type_id),
            )

        return storage_type

    def _ensure_unique_code(
        self,
        storage_type_id: uuid.UUID,
        bin_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Bin.id).where(
            Bin.storage_type_id == storage_type_id,
            Bin.bin_code == bin_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Bin.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A bin with this code already exists in the selected storage type."
            )

    def create_bin(self, data: BinCreate) -> Bin:
        self._get_storage_type(data.storage_type_id)

        self._ensure_unique_code(
            data.storage_type_id,
            data.bin_code,
        )

        bin_obj = Bin(
            bin_code=data.bin_code,
            bin_name=data.bin_name,
            description=data.description,
            storage_type_id=data.storage_type_id,
            is_active=True,
        )

        self._db.add(bin_obj)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "A bin with this code already exists."
            ) from None

        self._db.refresh(bin_obj)
        return bin_obj

    def get_bin(self, bin_id: uuid.UUID) -> Bin:
        bin_obj = self._db.get(Bin, bin_id)

        if bin_obj is None:
            raise NotFoundError(
                "Bin",
                str(bin_id),
            )

        return bin_obj

    def update_bin(
        self,
        bin_id: uuid.UUID,
        data: BinUpdate,
    ) -> Bin:
        bin_obj = self.get_bin(bin_id)

        updates = data.model_dump(exclude_unset=True)

        if "storage_type_id" in updates and updates["storage_type_id"] is not None:
            self._get_storage_type(updates["storage_type_id"])

        new_storage_type_id = updates.get(
            "storage_type_id",
            bin_obj.storage_type_id,
        )

        if "bin_code" in updates:
            new_code = updates["bin_code"]

            if (
                new_code is not None
                and (
                    new_code != bin_obj.bin_code
                    or new_storage_type_id != bin_obj.storage_type_id
                )
            ):
                self._ensure_unique_code(
                    new_storage_type_id,
                    new_code,
                    exclude_id=bin_obj.id,
                )

                bin_obj.bin_code = new_code

        if "bin_name" in updates and updates["bin_name"] is not None:
            bin_obj.bin_name = updates["bin_name"]

        if "description" in updates:
            bin_obj.description = updates["description"]

        if "storage_type_id" in updates and updates["storage_type_id"] is not None:
            bin_obj.storage_type_id = updates["storage_type_id"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update bin because of a constraint violation."
            ) from None

        self._db.refresh(bin_obj)

        return bin_obj

    def list_bins(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        storage_type_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Bin], int]:
        filters = []

        if storage_type_id is not None:
            filters.append(
                Bin.storage_type_id == storage_type_id
            )

        if is_active is not None:
            filters.append(
                Bin.is_active.is_(is_active)
            )

        count_stmt = select(func.count()).select_from(Bin)
        list_stmt = select(Bin)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                Bin.bin_name.asc(),
                Bin.bin_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(
            self._db.scalar(count_stmt) or 0
        )

        return list(
            self._db.scalars(list_stmt).all()
        ), total

    def get_bins_by_storage_type(
        self,
        storage_type_id: uuid.UUID,
    ) -> list[Bin]:
        self._get_storage_type(storage_type_id)

        stmt = (
            select(Bin)
            .where(
                Bin.storage_type_id == storage_type_id,
                Bin.is_active.is_(True),
            )
            .order_by(
                Bin.bin_name.asc(),
                Bin.bin_code.asc(),
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )

    def activate_bin(
        self,
        bin_id: uuid.UUID,
    ) -> Bin:
        return self._set_active(
            bin_id,
            is_active=True,
        )

    def deactivate_bin(
        self,
        bin_id: uuid.UUID,
    ) -> Bin:
        return self._set_active(
            bin_id,
            is_active=False,
        )

    def _set_active(
        self,
        bin_id: uuid.UUID,
        *,
        is_active: bool,
    ) -> Bin:
        bin_obj = self.get_bin(bin_id)

        bin_obj.is_active = is_active

        self._db.commit()
        self._db.refresh(bin_obj)

        return bin_obj
    
