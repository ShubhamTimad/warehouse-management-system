from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.errors import ConflictError, NotFoundError
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_location.schema import (
    StorageLocationCreate,
    StorageLocationUpdate,
)
from modules.platform.warehouse.model import Warehouse
from sqlalchemy.orm import joinedload

from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportRowError, ImportResult
from modules.platform.imports.validation import (
    normalize_code,
    normalize_name,
    required_field,
)
from modules.platform.warehouse.model import Warehouse


class StorageLocationService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        warehouse = self._db.get(Warehouse, warehouse_id)
        if warehouse is None:
            raise NotFoundError("Warehouse", str(warehouse_id))
        return warehouse

    def _ensure_unique_code(
        self,
        warehouse_id: uuid.UUID,
        storage_location_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(StorageLocation.id).where(
            StorageLocation.warehouse_id == warehouse_id,
            StorageLocation.storage_location_code == storage_location_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(StorageLocation.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A storage location with this code already exists in the warehouse."
            )

    def _ensure_unique_name_in_warehouse(
        self,
        warehouse_id: uuid.UUID,
        storage_location_name: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        norm_name = storage_location_name.strip().lower()
        stmt = select(StorageLocation.id).where(
            StorageLocation.warehouse_id == warehouse_id,
            func.lower(StorageLocation.storage_location_name) == norm_name,
        )
        if exclude_id is not None:
            stmt = stmt.where(StorageLocation.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A storage location with this name already exists in the selected warehouse."
            )

    def create_storage_location(
        self,
        data: StorageLocationCreate,
    ) -> StorageLocation:
        self._get_warehouse(data.warehouse_id)

        self._ensure_unique_code(
            data.warehouse_id,
            data.storage_location_code,
        )
        self._ensure_unique_name_in_warehouse(
            data.warehouse_id,
            data.storage_location_name,
        )

        location = StorageLocation(
            storage_location_code=data.storage_location_code,
            storage_location_name=data.storage_location_name,
            description=data.description,
            warehouse_id=data.warehouse_id,
            is_active=True,
        )

        self._db.add(location)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "A storage location with this code or name already exists in the warehouse."
            ) from None

        self._db.refresh(location)
        return location

    def get_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> StorageLocation:
        location = self._db.get(StorageLocation, storage_location_id)

        if location is None:
            raise NotFoundError(
                "StorageLocation",
                str(storage_location_id),
            )

        return location

    def update_storage_location(
        self,
        storage_location_id: uuid.UUID,
        data: StorageLocationUpdate,
    ) -> StorageLocation:
        location = self.get_storage_location(storage_location_id)

        updates = data.model_dump(exclude_unset=True)

        warehouse_id = updates.get(
            "warehouse_id",
            location.warehouse_id,
        )
        target_name = updates.get("storage_location_name", location.storage_location_name)

        if "warehouse_id" in updates and updates["warehouse_id"] is not None:
            self._get_warehouse(updates["warehouse_id"])
            location.warehouse_id = updates["warehouse_id"]

        if (
            "storage_location_code" in updates
            and updates["storage_location_code"] is not None
        ):
            self._ensure_unique_code(
                warehouse_id,
                updates["storage_location_code"],
                exclude_id=location.id,
            )

            location.storage_location_code = updates["storage_location_code"]

        if ("storage_location_name" in updates or "warehouse_id" in updates) and target_name:
            self._ensure_unique_name_in_warehouse(
                warehouse_id,
                target_name,
                exclude_id=location.id,
            )

        if (
            "storage_location_name" in updates
            and updates["storage_location_name"] is not None
        ):
            location.storage_location_name = updates["storage_location_name"]

        if "description" in updates:
            location.description = updates["description"]

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update storage location because of a constraint violation."
            ) from None

        self._db.refresh(location)
        return location

    def list_storage_locations(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        warehouse_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[StorageLocation], int]:

        filters = []

        if warehouse_id is not None:
            filters.append(StorageLocation.warehouse_id == warehouse_id)

        if is_active is not None:
            filters.append(StorageLocation.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(StorageLocation)
        list_stmt = select(StorageLocation)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        list_stmt = (
            list_stmt.order_by(
                StorageLocation.storage_location_name.asc(),
                StorageLocation.storage_location_code.asc(),
            )
            .offset(skip)
            .limit(limit)
        )

        total = int(self._db.scalar(count_stmt) or 0)

        return list(self._db.scalars(list_stmt).all()), total

    def activate_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> StorageLocation:
        return self._set_active(
            storage_location_id,
            is_active=True,
        )

    def deactivate_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> StorageLocation:
        return self._set_active(
            storage_location_id,
            is_active=False,
        )

    def _set_active(
        self,
        storage_location_id: uuid.UUID,
        *,
        is_active: bool,
    ) -> StorageLocation:
        location = self.get_storage_location(storage_location_id)

        location.is_active = is_active

        self._db.commit()
        self._db.refresh(location)

        return location
    
    def get_storage_locations_by_warehouse(
        self,
        warehouse_id: uuid.UUID,
    ) -> list[StorageLocation]:

        self._get_warehouse(warehouse_id)

        stmt = (
            select(StorageLocation)
            .where(
                StorageLocation.warehouse_id == warehouse_id,
                StorageLocation.is_active.is_(True),
            )
            .order_by(
                StorageLocation.storage_location_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )

    def _get_warehouse_by_code(
        self,
        warehouse_code: str,
    ) -> Warehouse:

        stmt = select(Warehouse).where(
            Warehouse.warehouse_code == warehouse_code,
        )

        warehouse = self._db.scalar(stmt)

        if warehouse is None:
            raise NotFoundError(
                "Warehouse",
                warehouse_code,
            )

        return warehouse

    def import_storage_locations(
        self,
        file_path: str,
    ) -> ImportResult:

        rows = read_excel(file_path)

        errors: list[ImportRowError] = []

        success_count = 0

        for idx, row in enumerate(rows, start=2):

            try:

                storage_location_code = normalize_code(
                    required_field(
                        row.get("storage_location_code"),
                        "storage_location_code",
                    )
                )

                storage_location_name = normalize_name(
                    required_field(
                        row.get("storage_location_name"),
                        "storage_location_name",
                    )
                )

                warehouse_code = normalize_code(
                    required_field(
                        row.get("warehouse_code"),
                        "warehouse_code",
                    )
                )

                warehouse = self._get_warehouse_by_code(
                    warehouse_code
                )

                self._ensure_unique_code(
                    warehouse.id,
                    storage_location_code,
                )

                storage_location = StorageLocation(
                    storage_location_code=storage_location_code,
                    storage_location_name=storage_location_name,
                    description=row.get("description"),
                    warehouse_id=warehouse.id,
                    is_active=True,
                )

                self._db.add(storage_location)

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
    
    def export_storage_locations(self):

        stmt = (
            select(StorageLocation)
            .options(
                joinedload(
                    StorageLocation.warehouse
                )
            )
            .order_by(
                StorageLocation.storage_location_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )

    def delete_storage_location(self, storage_location_id: uuid.UUID) -> None:
        location = self.get_storage_location(storage_location_id)
        self._db.delete(location)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError("Could not delete storage location because other records still reference it.") from exc
    
