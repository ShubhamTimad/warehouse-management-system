from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_type.model import StorageType
from modules.platform.storage_type.schema import (
    StorageTypeCreate,
    StorageTypeUpdate,
)
from sqlalchemy.orm import joinedload

from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportRowError, ImportResult
from modules.platform.imports.validation import (
    normalize_code,
    normalize_name,
    required_field,
)

from modules.platform.storage_location.model import StorageLocation


class StorageTypeService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> StorageLocation:
        location = self._db.get(
            StorageLocation,
            storage_location_id,
        )

        if location is None:
            raise NotFoundError(
                "StorageLocation",
                str(storage_location_id),
            )

        return location

    def _ensure_unique_code(
        self,
        storage_location_id: uuid.UUID,
        storage_type_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(StorageType.id).where(
            StorageType.storage_location_id == storage_location_id,
            StorageType.storage_type_code == storage_type_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(StorageType.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A storage type with this code already exists in the storage location."
            )

    def create_storage_type(
        self,
        data: StorageTypeCreate,
    ) -> StorageType:
        self._get_storage_location(data.storage_location_id)

        self._ensure_unique_code(
            data.storage_location_id,
            data.storage_type_code,
        )

        storage_type = StorageType(
            storage_type_code=data.storage_type_code,
            storage_type_name=data.storage_type_name,
            description=data.description,
            storage_location_id=data.storage_location_id,
            is_active=True,
        )

        self._db.add(storage_type)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "A storage type with this code already exists in the storage location."
            ) from None

        self._db.refresh(storage_type)
        return storage_type

    def get_storage_type(
        self,
        storage_type_id: uuid.UUID,
    ) -> StorageType:
        storage_type = self._db.get(
            StorageType,
            storage_type_id,
        )

        if storage_type is None:
            raise NotFoundError(
                "StorageType",
                str(storage_type_id),
            )

        return storage_type

    def update_storage_type(
        self,
        storage_type_id: uuid.UUID,
        data: StorageTypeUpdate,
    ) -> StorageType:
        storage_type = self.get_storage_type(storage_type_id)

        updates = data.model_dump(exclude_unset=True)

        location_id = updates.get(
            "storage_location_id",
            storage_type.storage_location_id,
        )

        if (
            "storage_location_id" in updates
            and updates["storage_location_id"] is not None
        ):
            self._get_storage_location(
                updates["storage_location_id"]
            )

            storage_type.storage_location_id = updates[
                "storage_location_id"
            ]

        if (
            "storage_type_code" in updates
            and updates["storage_type_code"] is not None
        ):
            self._ensure_unique_code(
                location_id,
                updates["storage_type_code"],
                exclude_id=storage_type.id,
            )

            storage_type.storage_type_code = updates[
                "storage_type_code"
            ]

        if (
            "storage_type_name" in updates
            and updates["storage_type_name"] is not None
        ):
            storage_type.storage_type_name = updates[
                "storage_type_name"
            ]

        if "description" in updates:
            storage_type.description = updates["description"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update storage type because of a constraint violation."
            ) from None

        self._db.refresh(storage_type)
        return storage_type

    def list_storage_types(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        storage_location_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[StorageType], int]:

        filters = []

        if storage_location_id is not None:
            filters.append(
                StorageType.storage_location_id == storage_location_id
            )

        if is_active is not None:
            filters.append(
                StorageType.is_active.is_(is_active)
            )

        count_stmt = select(func.count()).select_from(StorageType)
        list_stmt = select(StorageType)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                StorageType.storage_type_name.asc(),
                StorageType.storage_type_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)

        return list(
            self._db.scalars(list_stmt).all()
        ), total

    def activate_storage_type(
        self,
        storage_type_id: uuid.UUID,
    ) -> StorageType:
        return self._set_active(
            storage_type_id,
            is_active=True,
        )

    def deactivate_storage_type(
        self,
        storage_type_id: uuid.UUID,
    ) -> StorageType:
        return self._set_active(
            storage_type_id,
            is_active=False,
        )

    def _set_active(
        self,
        storage_type_id: uuid.UUID,
        *,
        is_active: bool,
    ) -> StorageType:
        storage_type = self.get_storage_type(
            storage_type_id
        )

        storage_type.is_active = is_active

        self._db.commit()
        self._db.refresh(storage_type)

        return storage_type
    
    def get_storage_types_by_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> list[StorageType]:

        self._get_storage_location(
            storage_location_id
        )

        stmt = (
            select(StorageType)
            .where(
                StorageType.storage_location_id
                == storage_location_id,
                StorageType.is_active.is_(True),
            )
            .order_by(
                StorageType.storage_type_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )


    def _get_storage_location_by_code(
        self,
        storage_location_code: str,
    ) -> StorageLocation:

        stmt = select(StorageLocation).where(
            StorageLocation.storage_location_code == storage_location_code,
        )

        storage_location = self._db.scalar(stmt)

        if storage_location is None:
            raise NotFoundError(
                "StorageLocation",
                storage_location_code,
            )

        return storage_location
    
    def import_storage_types(
        self,
        file_path: str,
    ) -> ImportResult:

        rows = read_excel(file_path)

        errors: list[ImportRowError] = []

        success_count = 0

        for idx, row in enumerate(rows, start=2):

            try:

                storage_type_code = normalize_code(
                    required_field(
                        row.get("storage_type_code"),
                        "storage_type_code",
                    )
                )

                storage_type_name = normalize_name(
                    required_field(
                        row.get("storage_type_name"),
                        "storage_type_name",
                    )
                )

                storage_location_code = normalize_code(
                    required_field(
                        row.get("storage_location_code"),
                        "storage_location_code",
                    )
                )

                storage_location = self._get_storage_location_by_code(
                    storage_location_code
                )

                self._ensure_unique_code(
                    storage_location.id,
                    storage_type_code,
                )

                storage_type = StorageType(
                    storage_type_code=storage_type_code,
                    storage_type_name=storage_type_name,
                    description=row.get("description"),
                    storage_location_id=storage_location.id,
                    is_active=True,
                )

                self._db.add(storage_type)

                success_count += 1

            except Exception as exc:

                errors.append(
                    ImportRowError(
                        row=idx,
                        field="general",
                        message=str(exc),
                    )
                )

        self._db.commit()

        return build_import_result(
            total_rows=len(rows),
            success_count=success_count,
            errors=errors,
        )

    def export_storage_types(self):

        stmt = (
            select(StorageType)
            .options(
                joinedload(
                    StorageType.storage_location
                )
            )
            .order_by(
                StorageType.storage_type_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )
