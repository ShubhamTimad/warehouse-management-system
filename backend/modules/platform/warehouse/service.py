from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm import joinedload

from fastapi import Depends
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.platform.warehouse.schema import (
    DEFAULT_SCAN_MODE,
    WarehouseCreate,
    WarehouseUpdate,
    rfid_enabled_from_scan_modes,
    scan_modes_from_rfid,
)
from pathlib import Path

from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.error_report import build_import_result
from modules.platform.imports.schemas import ImportRowError, ImportResult
from modules.platform.imports.validation import (
    normalize_code,
    normalize_name,
    required_field,
)




class InvalidWarehousePlantError(Exception):
    pass


class WarehouseService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_plant(self, plant_id: int) -> OrgUnit:
        plant = self._db.get(OrgUnit, plant_id)
        if plant is None:
            raise NotFoundError("OrgUnit", plant_id)
        if plant.type.strip().upper() != "PLANT":
            raise InvalidWarehousePlantError("Only org units of type PLANT can be linked.")
        return plant

    def _ensure_unique_code(
        self,
        warehouse_code: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        stmt = select(Warehouse.id).where(Warehouse.warehouse_code == warehouse_code)
        if exclude_id is not None:
            stmt = stmt.where(Warehouse.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError("A warehouse with this code already exists.")

    def _ensure_unique_name_in_plant(
        self,
        plant_id: int,
        warehouse_name: str,
        *,
        exclude_id: uuid.UUID | None = None,
    ) -> None:
        norm_name = warehouse_name.strip().lower()
        stmt = select(Warehouse.id).where(
            Warehouse.plant_id == plant_id,
            func.lower(Warehouse.warehouse_name) == norm_name,
        )
        if exclude_id is not None:
            stmt = stmt.where(Warehouse.id != exclude_id)
        if self._db.scalar(stmt) is not None:
            raise ConflictError("A warehouse with this name already exists in the selected plant.")

    def create_warehouse(self, data: WarehouseCreate) -> Warehouse:
        self._get_plant(data.plant_id)
        self._ensure_unique_code(data.warehouse_code)
        self._ensure_unique_name_in_plant(data.plant_id, data.warehouse_name)
        warehouse = Warehouse(
            warehouse_code=data.warehouse_code,
            warehouse_name=data.warehouse_name,
            description=data.description,
            plant_id=data.plant_id,
            is_active=True,
            is_quality_inspection_enabled=bool(data.is_quality_inspection_enabled),
            material_scan_mode=data.material_scan_mode or DEFAULT_SCAN_MODE,
            bin_scan_mode=data.bin_scan_mode or DEFAULT_SCAN_MODE,
            is_rfid_enabled=bool(data.is_rfid_enabled),
        )
        self._db.add(warehouse)
        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("A warehouse with this code or name already exists in the selected plant.") from None
        self._db.refresh(warehouse)
        return warehouse

    def update_warehouse(
        self,
        warehouse_id: uuid.UUID,
        data: WarehouseUpdate,
    ) -> Warehouse:
        warehouse = self.get_warehouse(warehouse_id)
        updates = data.model_dump(exclude_unset=True)

        target_plant_id = updates.get("plant_id", warehouse.plant_id)
        target_name = updates.get("warehouse_name", warehouse.warehouse_name)
        target_code = updates.get("warehouse_code", warehouse.warehouse_code)

        if "plant_id" in updates and updates["plant_id"] is not None:
            self._get_plant(updates["plant_id"])

        if "warehouse_code" in updates and target_code != warehouse.warehouse_code:
            self._ensure_unique_code(target_code, exclude_id=warehouse.id)

        if ("warehouse_name" in updates or "plant_id" in updates) and target_name:
            self._ensure_unique_name_in_plant(target_plant_id, target_name, exclude_id=warehouse.id)

        if "warehouse_code" in updates:
            warehouse.warehouse_code = updates["warehouse_code"]
        if "warehouse_name" in updates and updates["warehouse_name"] is not None:
            warehouse.warehouse_name = updates["warehouse_name"]
        if "description" in updates:
            warehouse.description = updates["description"]
        if "plant_id" in updates and updates["plant_id"] is not None:
            warehouse.plant_id = updates["plant_id"]
        if "is_active" in updates and updates["is_active"] is not None:
            warehouse.is_active = bool(updates["is_active"])
        if "is_quality_inspection_enabled" in updates and updates["is_quality_inspection_enabled"] is not None:
            warehouse.is_quality_inspection_enabled = bool(updates["is_quality_inspection_enabled"])
        scan_mode_updated = False
        if "material_scan_mode" in updates and updates["material_scan_mode"] is not None:
            warehouse.material_scan_mode = updates["material_scan_mode"]
            scan_mode_updated = True
        if "bin_scan_mode" in updates and updates["bin_scan_mode"] is not None:
            warehouse.bin_scan_mode = updates["bin_scan_mode"]
            scan_mode_updated = True
        if scan_mode_updated:
            warehouse.is_rfid_enabled = rfid_enabled_from_scan_modes(
                warehouse.material_scan_mode,
                warehouse.bin_scan_mode,
            )
        elif "is_rfid_enabled" in updates and updates["is_rfid_enabled"] is not None:
            warehouse.is_rfid_enabled = bool(updates["is_rfid_enabled"])
            material_scan_mode, bin_scan_mode = scan_modes_from_rfid(warehouse.is_rfid_enabled)
            warehouse.material_scan_mode = material_scan_mode
            warehouse.bin_scan_mode = bin_scan_mode

        try:
            self._db.commit()
        except IntegrityError:
            self._db.rollback()
            raise ConflictError("Could not update warehouse because of a constraint violation.") from None
        self._db.refresh(warehouse)
        return warehouse

    def get_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        warehouse = self._db.get(Warehouse, warehouse_id)
        if warehouse is None:
            raise NotFoundError("Warehouse", str(warehouse_id))
        return warehouse

    def list_warehouses(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        plant_id: int | None = None,
        is_active: bool | None = None,
    ) -> tuple[list[Warehouse], int]:
        filters = []
        if plant_id is not None:
            filters.append(Warehouse.plant_id == plant_id)
        if is_active is not None:
            filters.append(Warehouse.is_active.is_(is_active))

        count_stmt = select(func.count()).select_from(Warehouse)
        list_stmt = select(Warehouse)
        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)
        list_stmt = (
            list_stmt.order_by(Warehouse.created_at.desc(), Warehouse.warehouse_name.asc())
            .offset(skip)
            .limit(limit)
        )
        total = int(self._db.scalar(count_stmt) or 0)
        return list(self._db.scalars(list_stmt).all()), total

    def activate_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        return self._set_active(warehouse_id, is_active=True)

    def deactivate_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        return self._set_active(warehouse_id, is_active=False)

    def _set_active(self, warehouse_id: uuid.UUID, *, is_active: bool) -> Warehouse:
        warehouse = self.get_warehouse(warehouse_id)
        warehouse.is_active = is_active
        self._db.commit()
        self._db.refresh(warehouse)
        return warehouse


    def get_warehouses_by_plant(
        self,
        plant_id: int,
    ) -> list[Warehouse]:

        self._get_plant(plant_id)

        stmt = (
            select(Warehouse)
            .where(
                Warehouse.plant_id == plant_id,
                Warehouse.is_active.is_(True),
            )
            .order_by(
                Warehouse.warehouse_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )


    def _get_plant_by_code(
        self,
        plant_code: str,
    ) -> OrgUnit:

        stmt = select(OrgUnit).where(
            OrgUnit.code == plant_code,
            OrgUnit.type == "PLANT",
        )

        plant = self._db.scalar(stmt)

        if plant is None:
            raise NotFoundError(
                "Plant",
                plant_code,
            )

        return plant
    
    def import_warehouses(
        self,
        file_path: str,
    ) -> ImportResult:

        rows = read_excel(file_path)

        errors: list[ImportRowError] = []

        success_count = 0

        for idx, row in enumerate(rows, start=2):

            try:

                warehouse_code = normalize_code(
                    required_field(
                        row.get("warehouse_code"),
                        "warehouse_code",
                    )
                )

                warehouse_name = normalize_name(
                    required_field(
                        row.get("warehouse_name"),
                        "warehouse_name",
                    )
                )

                plant_code = normalize_code(
                    required_field(
                        row.get("plant_code"),
                        "plant_code",
                    )
                )

                plant = self._get_plant_by_code(
                    plant_code
                )

                self._ensure_unique_code(
                    warehouse_code
                )

                warehouse = Warehouse(
                    warehouse_code=warehouse_code,
                    warehouse_name=warehouse_name,
                    description=row.get("description"),
                    plant_id=plant.id,
                    is_active=True,
                )

                self._db.add(
                    warehouse
                )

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
    
    def export_warehouses(self):

        stmt = (
            select(Warehouse)
            .options(
                joinedload(Warehouse.plant)
            )
            .order_by(
                Warehouse.warehouse_name.asc()
            )
        )

        return list(
            self._db.scalars(stmt).all()
        )

    def delete_warehouse(self, warehouse_id: uuid.UUID) -> None:
        warehouse = self.get_warehouse(warehouse_id)
        self._db.delete(warehouse)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise ConflictError("Could not delete warehouse because other records still reference it.") from exc


def get_warehouse_service(db: Session = Depends(get_db)) -> WarehouseService:
    return WarehouseService(db)