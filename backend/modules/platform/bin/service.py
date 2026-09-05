from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.bin.schema import BinCreate, BinUpdate
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.schemas import ImportResult, ImportRowError
from modules.platform.imports.validation import (
    normalize_code,
    normalize_name,
    required_field,
)
from modules.platform.rack.model import Rack
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse


class BinService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _base_query(self):
        return select(Bin).options(
            joinedload(Bin.storage_location),
            joinedload(Bin.rack),
        )

    def _get_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> StorageLocation:
        storage_location = self._db.get(StorageLocation, storage_location_id)

        if storage_location is None:
            raise NotFoundError("StorageLocation", str(storage_location_id))

        return storage_location

    def _resolve_rack_for_storage_location(
        self,
        rack_id: uuid.UUID | None,
        storage_location_id: uuid.UUID,
    ) -> uuid.UUID | None:
        """Ensure rack exists and belongs to the same storage location as the bin."""
        if rack_id is None:
            return None

        rack = self._db.get(Rack, rack_id)
        if rack is None:
            raise NotFoundError("Rack", str(rack_id))

        if rack.storage_location_id != storage_location_id:
            raise ConflictError(
                "Selected rack does not belong to the bin's storage location."
            )

        return rack.id

    def _get_storage_location_by_codes(
        self,
        warehouse_code: str,
        storage_location_code: str,
    ) -> StorageLocation:
        storage_location = self._db.scalar(
            select(StorageLocation)
            .join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .where(
                Warehouse.warehouse_code == warehouse_code,
                StorageLocation.storage_location_code == storage_location_code,
            )
        )

        if storage_location is None:
            raise NotFoundError(
                "StorageLocation",
                f"{warehouse_code}/{storage_location_code}",
            )

        return storage_location

    def _ensure_unique_code(
        self,
        storage_location_id: uuid.UUID,
        bin_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Bin.id).where(
            Bin.storage_location_id == storage_location_id,
            Bin.bin_code == bin_code,
        )

        if exclude_id is not None:
            stmt = stmt.where(Bin.id != exclude_id)

        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A bin with this code already exists in the selected storage location."
            )

    def _ensure_unique_name_in_storage_location(
        self,
        storage_location_id: uuid.UUID,
        bin_name: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        norm_name = bin_name.strip().lower()
        stmt = select(Bin.id).where(
            Bin.storage_location_id == storage_location_id,
            func.lower(Bin.bin_name) == norm_name,
        )
        if exclude_id is not None:
            stmt = stmt.where(Bin.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError(
                "A bin with this name already exists in the selected storage location."
            )

    def create_bin(self, data: BinCreate) -> Bin:
        self._get_storage_location(data.storage_location_id)
        self._ensure_unique_code(data.storage_location_id, data.bin_code)
        self._ensure_unique_name_in_storage_location(data.storage_location_id, data.bin_name)
        resolved_rack_id = self._resolve_rack_for_storage_location(
            data.rack_id,
            data.storage_location_id,
        )

        bin_obj = Bin(
            bin_code=data.bin_code,
            bin_name=data.bin_name,
            description=data.description,
            storage_location_id=data.storage_location_id,
            rack_id=resolved_rack_id,
            is_active=True,
        )
        self._db.add(bin_obj)

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("A bin with this code or name already exists in the selected storage location.") from None

        return self.get_bin(bin_obj.id)

    def get_bin(self, bin_id: uuid.UUID) -> Bin:
        bin_obj = self._db.scalar(self._base_query().where(Bin.id == bin_id))

        if bin_obj is None:
            raise NotFoundError("Bin", str(bin_id))

        return bin_obj

    def update_bin(
        self,
        bin_id: uuid.UUID,
        data: BinUpdate,
    ) -> Bin:
        bin_obj = self.get_bin(bin_id)
        updates = data.model_dump(exclude_unset=True)

        new_storage_location_id = updates.get(
            "storage_location_id",
            bin_obj.storage_location_id,
        )
        target_name = updates.get("bin_name", bin_obj.bin_name)
        target_code = updates.get("bin_code", bin_obj.bin_code)
        target_rack_id = bin_obj.rack_id

        if "storage_location_id" in updates and updates["storage_location_id"] is not None:
            self._get_storage_location(updates["storage_location_id"])

        if ("bin_code" in updates or "storage_location_id" in updates) and target_code:
            self._ensure_unique_code(
                new_storage_location_id,
                target_code,
                exclude_id=bin_obj.id,
            )

        if ("bin_name" in updates or "storage_location_id" in updates) and target_name:
            self._ensure_unique_name_in_storage_location(
                new_storage_location_id,
                target_name,
                exclude_id=bin_obj.id,
            )

        # Re-validate rack against the effective storage location whenever either changes.
        if "rack_id" in updates or "storage_location_id" in updates:
            target_rack_id = self._resolve_rack_for_storage_location(
                updates["rack_id"] if "rack_id" in updates else bin_obj.rack_id,
                new_storage_location_id,
            )

        if "bin_code" in updates:
            bin_obj.bin_code = updates["bin_code"]

        if "bin_name" in updates and updates["bin_name"] is not None:
            bin_obj.bin_name = updates["bin_name"]

        if "description" in updates:
            bin_obj.description = updates["description"]

        if "storage_location_id" in updates and updates["storage_location_id"] is not None:
            bin_obj.storage_location_id = updates["storage_location_id"]

        if "rack_id" in updates or "storage_location_id" in updates:
            bin_obj.rack_id = target_rack_id

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError(
                "Could not update bin because of a constraint violation."
            ) from None

        return self.get_bin(bin_obj.id)

    def list_bins(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        storage_location_id: uuid.UUID | None = None,
        warehouse_id: uuid.UUID | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Bin], int]:
        filters = []

        if storage_location_id is not None:
            filters.append(Bin.storage_location_id == storage_location_id)

        if warehouse_id is not None:
            filters.append(StorageLocation.warehouse_id == warehouse_id)

        if is_active is not None:
            filters.append(Bin.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Bin)
        list_stmt = self._base_query()

        if warehouse_id is not None:
            count_stmt = count_stmt.join(
                StorageLocation,
                StorageLocation.id == Bin.storage_location_id,
            )
            list_stmt = list_stmt.join(
                StorageLocation,
                StorageLocation.id == Bin.storage_location_id,
            )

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

        total = int(self._db.scalar(count_stmt) or 0)
        return list(self._db.scalars(list_stmt).unique().all()), total

    def get_bins_by_storage_location(
        self,
        storage_location_id: uuid.UUID,
    ) -> list[Bin]:
        self._get_storage_location(storage_location_id)

        stmt = (
            self._base_query()
            .where(
                Bin.storage_location_id == storage_location_id,
                Bin.is_active.is_(True),
            )
            .order_by(
                Bin.bin_name.asc(),
                Bin.bin_code.asc(),
            )
        )

        return list(self._db.scalars(stmt).all())

    def activate_bin(
        self,
        bin_id: uuid.UUID,
    ) -> Bin:
        return self._set_active(bin_id, is_active=True)

    def deactivate_bin(
        self,
        bin_id: uuid.UUID,
    ) -> Bin:
        return self._set_active(bin_id, is_active=False)

    def _set_active(
        self,
        bin_id: uuid.UUID,
        *,
        is_active: bool,
    ) -> Bin:
        bin_obj = self.get_bin(bin_id)
        bin_obj.is_active = is_active
        self._db.commit()
        return self.get_bin(bin_obj.id)

    def import_bins(
        self,
        file_path: str,
    ) -> ImportResult:
        rows = read_excel(file_path)
        errors: list[ImportRowError] = []
        success_count = 0

        for idx, row in enumerate(rows, start=2):
            try:
                bin_code = normalize_code(
                    required_field(
                        row.get("bin_code"),
                        "bin_code",
                    )
                )
                bin_name = normalize_name(
                    required_field(
                        row.get("bin_name"),
                        "bin_name",
                    )
                )
                storage_location_code = normalize_code(
                    required_field(
                        row.get("storage_location_code"),
                        "storage_location_code",
                    )
                )
                warehouse_code = normalize_code(
                    required_field(
                        row.get("warehouse_code"),
                        "warehouse_code",
                    )
                )

                storage_location = self._get_storage_location_by_codes(
                    warehouse_code,
                    storage_location_code
                )
                self._ensure_unique_code(storage_location.id, bin_code)

                bin_obj = Bin(
                    bin_code=bin_code,
                    bin_name=bin_name,
                    description=row.get("description"),
                    storage_location_id=storage_location.id,
                    is_active=True,
                )
                self._db.add(bin_obj)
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

    def export_bins(self):
        stmt = (
            self._base_query()
            .order_by(
                Bin.bin_name.asc(),
            )
        )

        return list(self._db.scalars(stmt).all())

    def delete_bin(self, bin_id: uuid.UUID) -> None:
        bin_obj = self.get_bin(bin_id)
        self._db.delete(bin_obj)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError("Could not delete bin because other records still reference it.") from exc
