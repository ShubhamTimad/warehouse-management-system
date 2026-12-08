from __future__ import annotations

from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.platform.org_units.model import OrgUnit
from modules.platform.org_units.schema import OrgUnitCreate, OrgUnitUpdate
from modules.rbac_safety import assert_org_unit_not_assigned_to_any_user


class NotFoundError(Exception):
    def __init__(self, entity: str, entity_id: int) -> None:
        self.entity = entity
        self.entity_id = entity_id
        super().__init__(f"{entity} {entity_id} not found")


class DuplicateOrgUnitCodeError(Exception):
    pass


class DuplicateOrgUnitNameError(Exception):
    pass


class OrgUnitService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _check_unique_name_and_code(self, name: str, code: str, *, exclude_id: int | None = None) -> None:
        norm_name = name.strip().lower()
        norm_code = code.strip().upper()

        # Check duplicate code
        stmt_code = select(OrgUnit).where(func.upper(OrgUnit.code) == norm_code)
        if exclude_id is not None:
            stmt_code = stmt_code.where(OrgUnit.id != exclude_id)
        if self._db.scalar(stmt_code.limit(1)) is not None:
            raise DuplicateOrgUnitCodeError(f"A plant with code '{code}' already exists.")

        # Check duplicate name
        stmt_name = select(OrgUnit).where(func.lower(OrgUnit.name) == norm_name)
        if exclude_id is not None:
            stmt_name = stmt_name.where(OrgUnit.id != exclude_id)
        if self._db.scalar(stmt_name.limit(1)) is not None:
            raise DuplicateOrgUnitNameError(f"A plant with name '{name}' already exists.")

    def list_org_units(
        self,
        *,
        org_type: str | None = None,
        offset: int = 0,
        limit: int | None = None,
    ) -> list[OrgUnit]:
        stmt = select(OrgUnit).order_by(OrgUnit.created_at.desc(), OrgUnit.id.desc())
        if org_type:
            stmt = stmt.where(OrgUnit.type == org_type)
        if offset > 0:
            stmt = stmt.offset(offset)
        if limit is not None:
            stmt = stmt.limit(limit)
        return list(self._db.scalars(stmt).all())

    def get_org_unit(self, org_unit_id: int) -> OrgUnit:
        row = self._db.get(OrgUnit, org_unit_id)
        if row is None:
            raise NotFoundError("OrgUnit", org_unit_id)
        return row

    def create_org_unit(self, data: OrgUnitCreate) -> OrgUnit:
        name = data.name.strip()
        code = data.code.strip()
        self._check_unique_name_and_code(name, code)

        row = OrgUnit(
            name=name,
            code=code,
            type=data.type.strip().upper(),
            parent_id=data.parent_id,
        )
        self._db.add(row)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            # If Primary Key sequence (org_units_id_seq) was out of sync due to seeded data:
            if "org_units_pkey" in str(exc).lower() or "primary" in str(exc).lower() or "id" in str(exc).lower():
                try:
                    self._db.execute(
                        text("SELECT setval('org_units_id_seq', (SELECT COALESCE(MAX(id), 0) FROM org_units))")
                    )
                    self._db.commit()
                    retry_row = OrgUnit(
                        name=name,
                        code=code,
                        type=data.type.strip().upper(),
                        parent_id=data.parent_id,
                    )
                    self._db.add(retry_row)
                    self._db.commit()
                    self._db.refresh(retry_row)
                    return retry_row
                except Exception:
                    self._db.rollback()
            raise DuplicateOrgUnitCodeError from exc
        self._db.refresh(row)
        return row

    def update_org_unit(self, org_unit_id: int, data: OrgUnitUpdate) -> OrgUnit:
        row = self.get_org_unit(org_unit_id)
        name = data.name.strip()
        code = data.code.strip()
        self._check_unique_name_and_code(name, code, exclude_id=org_unit_id)

        row.name = name
        row.code = code
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise DuplicateOrgUnitCodeError from exc
        self._db.refresh(row)
        return row

    def delete_org_unit(self, org_unit_id: int) -> None:
        assert_org_unit_not_assigned_to_any_user(self._db, org_unit_id)
        row = self.get_org_unit(org_unit_id)
        self._db.delete(row)
        try:
            self._db.commit()
        except IntegrityError as exc:
            self._db.rollback()
            raise DuplicateOrgUnitCodeError from exc
