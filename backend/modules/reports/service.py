from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.reports.export import ReportDocument


class ReportService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def list_plants(self) -> list[dict[str, str | int]]:
        rows = self._db.execute(
            select(OrgUnit.id, OrgUnit.name, OrgUnit.code)
            .where(OrgUnit.type == "PLANT")
            .order_by(OrgUnit.name.asc())
        ).all()

        return [
            {
                "id": int(rid),
                "name": str(name),
                "code": str(code),
            }
            for rid, name, code in rows
        ]

    def build(
        self,
        report_key: str,
        *,
        plant_id: int | None = None,
        status: str | None = None,
        fy_status: str | None = None,
        fy_start_year: int | None = None,
        generated_by_user_id: int | None = None,
    ) -> ReportDocument:
        raise ValueError("Reports module disabled")


FY_STATUS_OPTIONS: list[str] = []

FY_STATUS_LABELS: dict[str, str] = {}

ORDER_STATUS_OPTIONS: list[str] = []