from __future__ import annotations

import csv
import io
import json
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from reportlab.lib import colors
from sqlalchemy import func, or_, select
from sqlalchemy.orm import aliased, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MaterialSerial,
    PhysicalScanLine,
    PhysicalScanSession,
)
from modules.reports.export import ReportDocument, build_pdf
from modules.warehouse.schema import (
    PhysicalScanComparePublic,
    PhysicalScanCompareRow,
    PhysicalScanDateComparePublic,
    PhysicalScanDateCompareRow,
    PhysicalScanDateSessionPublic,
    PhysicalScanLineCreateRequest,
    PhysicalScanLinePublic,
    PhysicalScanSessionCreateRequest,
    PhysicalScanSessionPublic,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def _normalize_session_status(status: str | None) -> str:
    raw = (status or "").strip().upper()
    # Incomplete PI scan runs are Draft (legacy rows may still be OPEN).
    if raw in ("", "OPEN", "DRAFT"):
        return "DRAFT"
    return raw


def _is_draft_status(status: str | None) -> bool:
    return _normalize_session_status(status) == "DRAFT"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _format_report_datetime(value: datetime | None) -> str:
    if value is None:
        return ""
    return value.strftime("%d/%m/%Y %H:%M")


def _line_key(bin_code: str, material_code: str, serial_number: str | None) -> str:
    return f"{(bin_code or '').strip().upper()}|{(material_code or '').strip().upper()}|{(serial_number or '').strip().upper()}"


def _serialize_line(line: PhysicalScanLine) -> PhysicalScanLinePublic:
    return PhysicalScanLinePublic(
        id=line.id,
        session_id=line.session_id,
        bin_code=line.bin_code,
        material_code=line.material_code,
        material_name=line.material_name,
        uom=line.uom,
        quantity=line.quantity,
        serial_number=line.serial_number,
        scanned_at=line.scanned_at,
        scanned_by_user_id=line.scanned_by_user_id,
    )


def _parse_assigned_bins(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(b).strip().upper() for b in parsed if str(b).strip()]
        return []
    except Exception:
        return []


def _serialize_session(session: PhysicalScanSession, *, include_lines: bool = False) -> PhysicalScanSessionPublic:
    lines = list(session.lines or [])
    return PhysicalScanSessionPublic(
        id=session.id,
        session_no=session.session_no,
        warehouse_code=session.warehouse_code,
        plant_code=session.plant_code,
        storage_location_code=getattr(session, "storage_location_code", None),
        assigned_bins=_parse_assigned_bins(getattr(session, "assigned_bins", None)),
        status=_normalize_session_status(session.status),
        remarks=session.remarks,
        started_at=session.started_at,
        completed_at=session.completed_at,
        created_by_user_id=session.created_by_user_id,
        line_count=len(lines),
        lines=[_serialize_line(line) for line in lines] if include_lines else [],
        created_at=session.created_at,
        updated_at=session.updated_at,
    )


def _next_session_no(svc: WarehouseOpsService) -> str:
    today = date.today().strftime("%Y%m%d")
    # Physical Inventory scan sessions — PI-YYYYMMDD-####
    prefix = f"PI-{today}-"
    count = svc._db.scalar(
        select(func.count(PhysicalScanSession.id)).where(PhysicalScanSession.session_no.like(f"{prefix}%"))
    ) or 0
    return f"{prefix}{int(count) + 1:04d}"


def create_session(
    svc: WarehouseOpsService,
    payload: PhysicalScanSessionCreateRequest,
    *,
    actor_user_id: int | None,
) -> PhysicalScanSessionPublic:
    warehouse_code = (payload.warehouse_code or "").strip().upper()
    if not warehouse_code:
        raise ValueError("warehouse_code is required")

    # Always create a new Draft when the user explicitly starts a count.
    # Resume is done by opening an existing draft from the operations list.
    plant_code = payload.plant_code
    if not plant_code:
        try:
            warehouse = svc._get_warehouse_by_code(warehouse_code)
            plant_code = getattr(getattr(warehouse, "plant", None), "code", None) or getattr(
                warehouse, "plant_code", None
            )
        except Exception:
            plant_code = None

    assigned_bins_json = None
    if payload.bin_codes:
        cleaned_bins = list(dict.fromkeys([str(b).strip().upper() for b in payload.bin_codes if str(b).strip()]))
        if cleaned_bins:
            assigned_bins_json = json.dumps(cleaned_bins)

    session = PhysicalScanSession(
        id=uuid.uuid4(),
        session_no=_next_session_no(svc),
        warehouse_code=warehouse_code,
        plant_code=(str(plant_code).strip().upper() if plant_code else None),
        storage_location_code=(str(payload.storage_location_code).strip().upper() if payload.storage_location_code else None),
        assigned_bins=assigned_bins_json,
        status="DRAFT",
        remarks=payload.remarks,
        started_at=_utcnow(),
        created_by_user_id=actor_user_id,
    )
    svc._db.add(session)
    svc._db.commit()
    svc._db.refresh(session)
    return _serialize_session(session, include_lines=True)


def list_sessions(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str | None = None,
    status_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: int = 200,
) -> list[PhysicalScanSessionPublic]:
    stmt = (
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .order_by(PhysicalScanSession.started_at.desc())
        .limit(limit)
    )
    if warehouse_code:
        stmt = stmt.where(PhysicalScanSession.warehouse_code == warehouse_code.strip().upper())
    if status_filter:
        wanted = status_filter.strip().upper()
        if wanted in ("DRAFT", "OPEN"):
            stmt = stmt.where(PhysicalScanSession.status.in_(("DRAFT", "OPEN")))
        else:
            stmt = stmt.where(PhysicalScanSession.status == wanted)
    if date_from is not None:
        stmt = stmt.where(func.date(PhysicalScanSession.started_at) >= date_from)
    if date_to is not None:
        stmt = stmt.where(func.date(PhysicalScanSession.started_at) <= date_to)

    rows = list(svc._db.scalars(stmt).unique().all())
    return [_serialize_session(row, include_lines=False) for row in rows]


def get_session(svc: WarehouseOpsService, session_id: uuid.UUID) -> PhysicalScanSessionPublic:
    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")
    # Force a fresh lines load (expire_on_commit=False can leave a stale collection).
    svc._db.expire(session, ["lines"])
    _ = session.lines
    return _serialize_session(session, include_lines=True)


def add_line(
    svc: WarehouseOpsService,
    session_id: uuid.UUID,
    payload: PhysicalScanLineCreateRequest,
    *,
    actor_user_id: int | None,
) -> PhysicalScanSessionPublic:
    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")
    if not _is_draft_status(session.status):
        raise ConflictError("Only Draft sessions can accept new scan lines")
    if session.status == "OPEN":
        session.status = "DRAFT"

    target_bin = (payload.bin_code or "").strip().upper()
    allowed_bins = _parse_assigned_bins(getattr(session, "assigned_bins", None))
    if allowed_bins and target_bin not in allowed_bins:
        raise ConflictError(
            f"Bin '{target_bin}' is not part of this Physical Inventory count session ({session.session_no}). "
            f"Allowed bins: {', '.join(allowed_bins)}"
        )

    mat_code = (payload.material_code or "").strip().upper()
    serial = (payload.serial_number or "").strip().upper() or None
    material = svc._db.scalar(
        select(Material).where(func.upper(Material.material_code) == mat_code)
    )
    if material is None:
        serial_match = svc._db.scalar(
            select(MaterialSerial)
            .options(joinedload(MaterialSerial.bin), joinedload(MaterialSerial.warehouse))
            .where(func.upper(MaterialSerial.serial_number) == mat_code)
        )
        if serial_match is not None:
            actual_bin = (serial_match.bin.bin_code if serial_match.bin else "") or ""
            actual_wh = (serial_match.warehouse.warehouse_code if serial_match.warehouse else "") or ""
            serial_status = (serial_match.status or "").strip().upper()
            if serial_status in ("ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED"):
                raise ConflictError(
                    f"SR No. '{mat_code}' has status '{serial_match.status}' and is not in bin '{target_bin}'."
                )
            if session.warehouse_code and actual_wh.strip().upper() != session.warehouse_code.strip().upper():
                raise ConflictError(
                    f"SR No. '{mat_code}' belongs to warehouse '{actual_wh}', not '{session.warehouse_code}'."
                )
            if actual_bin.strip().upper() != target_bin:
                raise ConflictError(
                    f"SR No. '{mat_code}' is NOT in bin '{target_bin}'"
                    + (f" (located in bin '{actual_bin}')" if actual_bin else " (not assigned to any bin)")
                )
        raise ConflictError(f"Material '{payload.material_code}' not found in Material Master.")

    canonical_mat_code = material.material_code.strip().upper()

    if material.is_serial_managed and not serial:
        raise ConflictError(
            f"{canonical_mat_code} is serial-managed — scan SR No before adding"
        )
    if serial:
        mat_serial = svc._db.scalar(
            select(MaterialSerial)
            .options(
                joinedload(MaterialSerial.bin),
                joinedload(MaterialSerial.warehouse),
                joinedload(MaterialSerial.material),
            )
            .where(func.upper(MaterialSerial.serial_number) == serial)
        )
        if mat_serial is None:
            raise ConflictError(
                f"SR No. '{serial}' does not exist in system records for bin '{target_bin}'."
            )
        if mat_serial.material_id != material.id:
            actual_mat = mat_serial.material.material_code if mat_serial.material else "another material"
            raise ConflictError(
                f"SR No. '{serial}' belongs to material '{actual_mat}', not '{canonical_mat_code}'."
            )
        actual_wh = (mat_serial.warehouse.warehouse_code if mat_serial.warehouse else "") or ""
        if session.warehouse_code and actual_wh.strip().upper() != session.warehouse_code.strip().upper():
            raise ConflictError(
                f"SR No. '{serial}' belongs to warehouse '{actual_wh}', not '{session.warehouse_code}'."
            )
        serial_status = (mat_serial.status or "").strip().upper()
        if serial_status in ("ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED"):
            raise ConflictError(
                f"SR No. '{serial}' has status '{mat_serial.status}' and is not in bin '{target_bin}'."
            )
        actual_bin = (mat_serial.bin.bin_code if mat_serial.bin else "") or ""
        if actual_bin.strip().upper() != target_bin:
            raise ConflictError(
                f"SR No. '{serial}' is NOT in bin '{target_bin}'"
                + (f" (located in bin '{actual_bin}')" if actual_bin else " (not stored in any bin)")
            )
        duplicate = next(
            (
                line
                for line in (session.lines or [])
                if (line.serial_number or "").strip().upper() == serial
            ),
            None,
        )
        if duplicate:
            raise ConflictError(f"SR No. '{serial}' is already counted in this session.")
    else:
        # Batch / non-serial: one row per bin + material — extra scans add to qty.
        existing = next(
            (
                line
                for line in (session.lines or [])
                if (line.bin_code or "").strip().upper() == target_bin
                and (line.material_code or "").strip().upper() == canonical_mat_code
                and not (line.serial_number or "").strip()
            ),
            None,
        )
        if existing:
            delta = payload.quantity if payload.quantity is not None else Decimal("1")
            existing.quantity = Decimal(existing.quantity or 0) + Decimal(delta)
            existing.scanned_at = _utcnow()
            existing.scanned_by_user_id = actor_user_id
            if payload.material_name or material.material_name:
                existing.material_name = payload.material_name or material.material_name
            if payload.uom or material.base_uom:
                existing.uom = payload.uom or material.base_uom
            session.updated_at = _utcnow()
            svc._db.commit()
            return get_session(svc, session_id)

    line = PhysicalScanLine(
        id=uuid.uuid4(),
        session_id=session.id,
        bin_code=target_bin,
        material_code=canonical_mat_code,
        material_name=payload.material_name or material.material_name,
        uom=payload.uom or material.base_uom or "EA",
        quantity=payload.quantity if payload.quantity is not None else Decimal("1"),
        serial_number=serial,
        scanned_at=_utcnow(),
        scanned_by_user_id=actor_user_id,
    )
    # Keep relationship in sync — SessionLocal uses expire_on_commit=False, so a
    # selectinload'd lines collection would otherwise omit this new row on return.
    session.lines.append(line)
    session.updated_at = _utcnow()
    svc._db.commit()
    svc._db.refresh(line)
    return get_session(svc, session_id)


def delete_line(
    svc: WarehouseOpsService,
    session_id: uuid.UUID,
    line_id: uuid.UUID,
) -> PhysicalScanSessionPublic:
    """Remove one counted line from a Draft so the user can recount. Stock unchanged."""
    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")
    if not _is_draft_status(session.status):
        raise ConflictError("Only Draft sessions allow removing counted lines")

    line = next((row for row in (session.lines or []) if row.id == line_id), None)
    if not line:
        raise NotFoundError("Counted line not found in this session")

    session.lines.remove(line)
    svc._db.delete(line)
    session.updated_at = _utcnow()
    svc._db.commit()
    return get_session(svc, session_id)


def update_line(
    svc: WarehouseOpsService,
    session_id: uuid.UUID,
    line_id: uuid.UUID,
    *,
    quantity: Decimal,
    actor_user_id: int | None,
) -> PhysicalScanSessionPublic:
    """Replace counted qty on a Draft line (e.g. type 30 then Add). Stock unchanged."""
    if quantity is None or Decimal(quantity) <= 0:
        raise ConflictError("quantity must be greater than 0")

    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")
    if not _is_draft_status(session.status):
        raise ConflictError("Only Draft sessions allow updating counted lines")

    line = next((row for row in (session.lines or []) if row.id == line_id), None)
    if not line:
        raise NotFoundError("Counted line not found in this session")

    line.quantity = Decimal(quantity)
    line.scanned_at = _utcnow()
    line.scanned_by_user_id = actor_user_id
    session.updated_at = _utcnow()
    svc._db.commit()
    return get_session(svc, session_id)


def complete_session(svc: WarehouseOpsService, session_id: uuid.UUID) -> PhysicalScanSessionPublic:
    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")
    if session.status == "COMPLETED":
        return _serialize_session(session, include_lines=True)
    if not (session.lines or []):
        raise ConflictError("Add at least one scanned line before completing the session")

    session.status = "COMPLETED"
    session.completed_at = _utcnow()
    session.updated_at = _utcnow()
    svc._db.commit()
    return get_session(svc, session_id)


def delete_session(svc: WarehouseOpsService, session_id: uuid.UUID) -> dict:
    """Delete a PI scan session and its counted lines only.

    Does NOT change warehouse stock, bins, materials, quants, or serials.
    """
    session = svc._db.scalar(
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(PhysicalScanSession.id == session_id)
    )
    if not session:
        raise NotFoundError("Physical scan session not found")

    session_no = session.session_no
    line_count = len(session.lines or [])
    # CASCADE on physical_scan_lines.session_id removes counted lines with the session.
    svc._db.delete(session)
    svc._db.commit()
    return {
        "deleted": True,
        "session_no": session_no,
        "lines_removed": line_count,
    }


def build_report_csv(svc: WarehouseOpsService, session_id: uuid.UUID) -> tuple[str, str]:
    session = get_session(svc, session_id)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Sr No",
            "Session No",
            "Warehouse",
            "Plant",
            "Status",
            "Bin",
            "Material",
            "Material Name",
            "System",
            "Counted",
            "Diff",
            "UOM",
            "Verified At",
        ]
    )
    qty_by_key, _serial_keys = _system_qty_for_scan_lines(
        svc,
        warehouse_code=session.warehouse_code,
        lines=session.lines,
    )
    serial_system_by_key = _serial_system_qty_by_bin_material(
        svc,
        warehouse_code=session.warehouse_code,
        lines=session.lines,
    )
    for index, row in enumerate(
        _aggregate_scan_report_rows(session.lines, qty_by_key, serial_system_by_key),
        start=1,
    ):
        writer.writerow(
            [
                index,
                session.session_no,
                session.warehouse_code,
                session.plant_code or "",
                session.status,
                row["bin_code"],
                row["material_code"],
                row["material_name"],
                _format_qty(row["system_qty"]),
                _format_qty(row["counted"]),
                _format_diff(row["diff"]),
                row["uom"],
                _format_report_datetime(row["verified_at"]),
            ]
        )
    filename = f"{session.session_no}-report.csv"
    return filename, buffer.getvalue()


def compare_sessions(
    svc: WarehouseOpsService,
    *,
    left_id: uuid.UUID,
    right_id: uuid.UUID,
) -> PhysicalScanComparePublic:
    if left_id == right_id:
        raise ValueError("Select two different completed sessions to compare")

    left = get_session(svc, left_id)
    right = get_session(svc, right_id)
    if left.status != "COMPLETED" or right.status != "COMPLETED":
        raise ConflictError("Only COMPLETED sessions can be compared")

    left_map: dict[str, Decimal] = {}
    right_map: dict[str, Decimal] = {}
    meta: dict[str, tuple[str, str, str | None]] = {}

    for line in left.lines:
        key = _line_key(line.bin_code, line.material_code, line.serial_number)
        left_map[key] = left_map.get(key, Decimal("0")) + Decimal(line.quantity)
        meta[key] = (line.bin_code, line.material_code, line.serial_number)

    for line in right.lines:
        key = _line_key(line.bin_code, line.material_code, line.serial_number)
        right_map[key] = right_map.get(key, Decimal("0")) + Decimal(line.quantity)
        meta[key] = (line.bin_code, line.material_code, line.serial_number)

    rows: list[PhysicalScanCompareRow] = []
    for key in sorted(set(left_map) | set(right_map)):
        bin_code, material_code, serial_number = meta[key]
        left_qty = left_map.get(key)
        right_qty = right_map.get(key)
        if left_qty is not None and right_qty is not None:
            side = "BOTH"
            qty_delta = right_qty - left_qty
        elif left_qty is not None:
            side = "LEFT_ONLY"
            qty_delta = None
        else:
            side = "RIGHT_ONLY"
            qty_delta = None
        rows.append(
            PhysicalScanCompareRow(
                key=key,
                bin_code=bin_code,
                material_code=material_code,
                serial_number=serial_number,
                left_qty=left_qty,
                right_qty=right_qty,
                qty_delta=qty_delta,
                side=side,
            )
        )

    return PhysicalScanComparePublic(left_session=left, right_session=right, rows=rows)


def build_compare_csv(svc: WarehouseOpsService, *, left_id: uuid.UUID, right_id: uuid.UUID) -> tuple[str, str]:
    result = compare_sessions(svc, left_id=left_id, right_id=right_id)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Left Session",
            "Right Session",
            "Bin",
            "Material",
            "Serial Number",
            "Left Qty",
            "Right Qty",
            "Qty Delta",
            "Side",
        ]
    )
    for row in result.rows:
        writer.writerow(
            [
                result.left_session.session_no,
                result.right_session.session_no,
                row.bin_code,
                row.material_code,
                row.serial_number or "",
                "" if row.left_qty is None else str(row.left_qty),
                "" if row.right_qty is None else str(row.right_qty),
                "" if row.qty_delta is None else str(row.qty_delta),
                row.side,
            ]
        )
    filename = f"compare-{result.left_session.session_no}-vs-{result.right_session.session_no}.csv"
    return filename, buffer.getvalue()


def _completed_sessions_in_range(
    svc: WarehouseOpsService,
    *,
    date_from: date,
    date_to: date,
    warehouse_code: str | None = None,
) -> list[PhysicalScanSession]:
    if date_from > date_to:
        raise ValueError("From date cannot be later than to date")

    stmt = (
        select(PhysicalScanSession)
        .options(selectinload(PhysicalScanSession.lines))
        .where(
            PhysicalScanSession.status == "COMPLETED",
            func.date(PhysicalScanSession.started_at) >= date_from,
            func.date(PhysicalScanSession.started_at) <= date_to,
        )
        .order_by(PhysicalScanSession.started_at.asc(), PhysicalScanSession.session_no.asc())
    )
    if warehouse_code:
        stmt = stmt.where(PhysicalScanSession.warehouse_code == warehouse_code.strip().upper())
    return list(svc._db.scalars(stmt).unique().all())


def compare_sessions_by_date(
    svc: WarehouseOpsService,
    *,
    date_from: date,
    date_to: date,
    warehouse_code: str | None = None,
) -> PhysicalScanDateComparePublic:
    sessions = _completed_sessions_in_range(
        svc,
        date_from=date_from,
        date_to=date_to,
        warehouse_code=warehouse_code,
    )
    if not sessions:
        raise NotFoundError("No completed counts found for the selected dates")

    qty_maps: list[dict[str, Decimal]] = []
    meta: dict[str, tuple[str, str, str | None]] = {}
    for session in sessions:
        qty_map: dict[str, Decimal] = {}
        for line in session.lines:
            key = _line_key(line.bin_code, line.material_code, line.serial_number)
            qty_map[key] = qty_map.get(key, Decimal("0")) + Decimal(line.quantity)
            meta[key] = (line.bin_code, line.material_code, line.serial_number)
        qty_maps.append(qty_map)

    rows: list[PhysicalScanDateCompareRow] = []
    for key in sorted(meta):
        bin_code, material_code, serial_number = meta[key]
        rows.append(
            PhysicalScanDateCompareRow(
                key=key,
                bin_code=bin_code,
                material_code=material_code,
                serial_number=serial_number,
                quantities=[qty_map.get(key) for qty_map in qty_maps],
            )
        )

    return PhysicalScanDateComparePublic(
        date_from=date_from,
        date_to=date_to,
        warehouse_code=warehouse_code.strip().upper() if warehouse_code else None,
        sessions=[
            PhysicalScanDateSessionPublic(
                id=session.id,
                session_no=session.session_no,
                warehouse_code=session.warehouse_code,
                started_at=session.started_at,
                completed_at=session.completed_at,
                line_count=len(session.lines),
            )
            for session in sessions
        ],
        rows=rows,
    )


def build_date_compare_csv(
    svc: WarehouseOpsService,
    *,
    date_from: date,
    date_to: date,
    warehouse_code: str | None = None,
) -> tuple[str, str]:
    result = compare_sessions_by_date(
        svc,
        date_from=date_from,
        date_to=date_to,
        warehouse_code=warehouse_code,
    )
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        ["Bin", "Material", "Serial Number", *[_session_date_label_from_public(session) for session in result.sessions]]
    )
    for row in result.rows:
        writer.writerow(
            [
                row.bin_code,
                row.material_code,
                row.serial_number or "",
                *["" if qty is None else str(qty) for qty in row.quantities],
            ]
        )
    filename = f"pi-compare-{result.date_from.isoformat()}-to-{result.date_to.isoformat()}.csv"
    return filename, buffer.getvalue()


def _session_date_label_from_public(session: PhysicalScanDateSessionPublic) -> str:
    stamp = session.completed_at or session.started_at
    day = stamp.date().isoformat() if stamp else ""
    return f"{session.session_no} ({day})"


def _pdf_bytes(document: ReportDocument) -> bytes:
    return build_pdf(document)


def _batch_codes_for_scan_lines(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    lines: list[PhysicalScanLinePublic],
) -> dict[tuple[str, str], str]:
    """Batch code of stock actually in that bin, not every batch for the material."""
    batch_lines = [line for line in lines if not line.serial_number]
    material_codes = {str(line.material_code or "").strip().upper() for line in batch_lines if line.material_code}
    bin_codes = {str(line.bin_code or "").strip().upper() for line in batch_lines if line.bin_code}
    if not material_codes or not bin_codes:
        return {}

    warehouse = str(warehouse_code or "").strip().upper()
    qty_in_bin = InventoryQuant.available_qty + InventoryQuant.allocated_qty + InventoryQuant.blocked_qty
    stmt = (
        select(Bin.bin_code, Material.material_code, MaterialBatch.batch_code)
        .select_from(InventoryQuant)
        .join(Material, InventoryQuant.material_id == Material.id)
        .join(MaterialBatch, InventoryQuant.batch_id == MaterialBatch.id)
        .join(Bin, InventoryQuant.bin_id == Bin.id)
        .join(Warehouse, InventoryQuant.warehouse_id == Warehouse.id)
        .where(
            func.upper(Material.material_code).in_(material_codes),
            func.upper(Bin.bin_code).in_(bin_codes),
            MaterialBatch.batch_code.is_not(None),
            qty_in_bin > 0,
        )
    )
    if warehouse:
        stmt = stmt.where(func.upper(Warehouse.warehouse_code) == warehouse)

    resolved: dict[tuple[str, str], str] = {}
    for bin_code, material_code, batch_code in svc._db.execute(stmt).all():
        batch = str(batch_code or "").strip()
        material = str(material_code or "").strip().upper()
        bin_key = str(bin_code or "").strip().upper()
        if not batch or not material or not bin_key:
            continue
        key = (bin_key, material)
        current = resolved.get(key)
        if current:
            parts = current.split(", ")
            if batch not in parts:
                resolved[key] = f"{current}, {batch}"
        else:
            resolved[key] = batch

    # Fallback 1: check any InventoryQuant in the same bin (e.g. stock zeroed/moved after count)
    requested_keys = {
        (
            str(line.bin_code or "").strip().upper(),
            str(line.material_code or "").strip().upper(),
        )
        for line in batch_lines
        if line.bin_code and line.material_code
    }
    missing_keys = requested_keys - set(resolved.keys())
    if missing_keys:
        missing_bins = {b for b, _ in missing_keys}
        missing_mats = {m for _, m in missing_keys}
        any_quant_stmt = (
            select(Bin.bin_code, Material.material_code, MaterialBatch.batch_code)
            .select_from(InventoryQuant)
            .join(Material, InventoryQuant.material_id == Material.id)
            .join(MaterialBatch, InventoryQuant.batch_id == MaterialBatch.id)
            .join(Bin, InventoryQuant.bin_id == Bin.id)
            .join(Warehouse, InventoryQuant.warehouse_id == Warehouse.id)
            .where(
                func.upper(Material.material_code).in_(missing_mats),
                func.upper(Bin.bin_code).in_(missing_bins),
                MaterialBatch.batch_code.is_not(None),
            )
            .order_by(InventoryQuant.updated_at.desc())
        )
        if warehouse:
            any_quant_stmt = any_quant_stmt.where(func.upper(Warehouse.warehouse_code) == warehouse)
        for bin_code, material_code, batch_code in svc._db.execute(any_quant_stmt).all():
            batch = str(batch_code or "").strip()
            key = (str(bin_code or "").strip().upper(), str(material_code or "").strip().upper())
            if batch and key in missing_keys and key not in resolved:
                resolved[key] = batch

    # Fallback 2: check latest InventoryTransaction involving that bin and material
    still_missing = requested_keys - set(resolved.keys())
    if still_missing:
        missing_bins = {b for b, _ in still_missing}
        missing_mats = {m for _, m in still_missing}
        to_bin = aliased(Bin)
        from_bin = aliased(Bin)
        txn_stmt = (
            select(
                to_bin.bin_code,
                from_bin.bin_code,
                Material.material_code,
                MaterialBatch.batch_code,
            )
            .select_from(InventoryTransaction)
            .join(Material, InventoryTransaction.material_id == Material.id)
            .join(MaterialBatch, InventoryTransaction.batch_id == MaterialBatch.id)
            .join(Warehouse, InventoryTransaction.warehouse_id == Warehouse.id)
            .outerjoin(to_bin, InventoryTransaction.to_bin_id == to_bin.id)
            .outerjoin(from_bin, InventoryTransaction.from_bin_id == from_bin.id)
            .where(
                func.upper(Material.material_code).in_(missing_mats),
                MaterialBatch.batch_code.is_not(None),
                or_(
                    func.upper(to_bin.bin_code).in_(missing_bins),
                    func.upper(from_bin.bin_code).in_(missing_bins),
                ),
            )
            .order_by(InventoryTransaction.posting_date.desc(), InventoryTransaction.created_at.desc())
        )
        if warehouse:
            txn_stmt = txn_stmt.where(func.upper(Warehouse.warehouse_code) == warehouse)
        for to_code, from_code, material_code, batch_code in svc._db.execute(txn_stmt).all():
            batch = str(batch_code or "").strip()
            mat_key = str(material_code or "").strip().upper()
            if not batch or not mat_key:
                continue
            for cand_bin in (to_code, from_code):
                bin_key = str(cand_bin or "").strip().upper()
                key = (bin_key, mat_key)
                if bin_key and key in still_missing and key not in resolved:
                    resolved[key] = batch

    return resolved


def _format_qty(value: Decimal | int | float | None) -> str:
    if value is None:
        return "—"
    number = Decimal(str(value))
    text = format(number.normalize(), "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"


def _format_diff(value: Decimal | None) -> str:
    if value is None:
        return "—"
    number = Decimal(str(value))
    text = _format_qty(number)
    if number > 0:
        return f"+{text}"
    return text


def _system_qty_for_scan_lines(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    lines: list,
) -> tuple[dict[tuple[str, str], Decimal], set[tuple[str, str]]]:
    """System stock by (bin, material) and serials present in that bin."""
    material_codes = {str(line.material_code or "").strip().upper() for line in lines if line.material_code}
    bin_codes = {str(line.bin_code or "").strip().upper() for line in lines if line.bin_code}
    if not material_codes or not bin_codes:
        return {}, set()

    warehouse = str(warehouse_code or "").strip().upper()
    qty_in_bin = InventoryQuant.available_qty + InventoryQuant.allocated_qty + InventoryQuant.blocked_qty
    stmt = (
        select(Bin.bin_code, Material.material_code, func.coalesce(func.sum(qty_in_bin), 0))
        .select_from(InventoryQuant)
        .join(Material, InventoryQuant.material_id == Material.id)
        .join(Bin, InventoryQuant.bin_id == Bin.id)
        .join(Warehouse, InventoryQuant.warehouse_id == Warehouse.id)
        .where(
            func.upper(Material.material_code).in_(material_codes),
            func.upper(Bin.bin_code).in_(bin_codes),
            qty_in_bin > 0,
        )
        .group_by(Bin.bin_code, Material.material_code)
    )
    if warehouse:
        stmt = stmt.where(func.upper(Warehouse.warehouse_code) == warehouse)

    qty_by_key: dict[tuple[str, str], Decimal] = {}
    for bin_code, material_code, qty in svc._db.execute(stmt).all():
        qty_by_key[(str(bin_code or "").strip().upper(), str(material_code or "").strip().upper())] = Decimal(str(qty or 0))

    serials = {str(line.serial_number or "").strip().upper() for line in lines if line.serial_number}
    serial_keys: set[tuple[str, str]] = set()
    if serials:
        serial_stmt = (
            select(Bin.bin_code, MaterialSerial.serial_number)
            .select_from(MaterialSerial)
            .join(Bin, MaterialSerial.bin_id == Bin.id)
            .join(Material, MaterialSerial.material_id == Material.id)
            .where(
                func.upper(MaterialSerial.serial_number).in_(serials),
                func.upper(Material.material_code).in_(material_codes),
                func.upper(Bin.bin_code).in_(bin_codes),
                func.coalesce(func.upper(MaterialSerial.status), "STORED").notin_(
                    ("ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED")
                ),
            )
        )
        if warehouse:
            serial_stmt = serial_stmt.join(Warehouse, MaterialSerial.warehouse_id == Warehouse.id).where(
                func.upper(Warehouse.warehouse_code) == warehouse
            )
        for bin_code, serial_number in svc._db.execute(serial_stmt).all():
            serial_keys.add((str(bin_code or "").strip().upper(), str(serial_number or "").strip().upper()))
    return qty_by_key, serial_keys


def _serial_system_qty_by_bin_material(
    svc: WarehouseOpsService,
    *,
    warehouse_code: str,
    lines: list,
) -> dict[tuple[str, str], Decimal]:
    """System serial count by (bin, material). Each serial is one unit of material qty."""
    material_codes = {str(line.material_code or "").strip().upper() for line in lines if line.serial_number}
    bin_codes = {str(line.bin_code or "").strip().upper() for line in lines if line.serial_number}
    if not material_codes or not bin_codes:
        return {}

    warehouse = str(warehouse_code or "").strip().upper()
    stmt = (
        select(Bin.bin_code, Material.material_code, func.count(MaterialSerial.id))
        .select_from(MaterialSerial)
        .join(Bin, MaterialSerial.bin_id == Bin.id)
        .join(Material, MaterialSerial.material_id == Material.id)
        .where(
            func.upper(Material.material_code).in_(material_codes),
            func.upper(Bin.bin_code).in_(bin_codes),
            func.coalesce(func.upper(MaterialSerial.status), "STORED").notin_(
                ("ISSUED", "CONSUMED", "CANCELLED", "SCRAPPED")
            ),
        )
        .group_by(Bin.bin_code, Material.material_code)
    )
    if warehouse:
        stmt = stmt.join(Warehouse, MaterialSerial.warehouse_id == Warehouse.id).where(
            func.upper(Warehouse.warehouse_code) == warehouse
        )
    counts: dict[tuple[str, str], Decimal] = {}
    for bin_code, material_code, qty in svc._db.execute(stmt).all():
        counts[(str(bin_code or "").strip().upper(), str(material_code or "").strip().upper())] = Decimal(str(qty or 0))
    return counts


def _aggregate_scan_report_rows(
    lines: list,
    qty_by_key: dict[tuple[str, str], Decimal],
    serial_system_by_key: dict[tuple[str, str], Decimal],
) -> list[dict]:
    """One row per bin and material. Each scanned serial increases the material count."""
    grouped: dict[tuple[str, str], dict] = {}
    for line in lines:
        bin_code = str(line.bin_code or "").strip()
        material_code = str(line.material_code or "").strip()
        key = (bin_code.upper(), material_code.upper())
        row = grouped.get(key)
        if row is None:
            row = {
                "bin_code": bin_code,
                "material_code": material_code,
                "material_name": line.material_name or "",
                "uom": line.uom or "",
                "counted": Decimal("0"),
                "has_serial": False,
                "verified_at": line.scanned_at,
            }
            grouped[key] = row
        row["counted"] += Decimal(str(line.quantity or 0))
        if str(line.serial_number or "").strip():
            row["has_serial"] = True
        if not row["material_name"] and line.material_name:
            row["material_name"] = line.material_name
        if line.scanned_at and (row["verified_at"] is None or line.scanned_at > row["verified_at"]):
            row["verified_at"] = line.scanned_at

    rows: list[dict] = []
    for key, row in grouped.items():
        if row["has_serial"]:
            system_qty = serial_system_by_key.get(key, Decimal("0"))
        else:
            system_qty = qty_by_key.get(key, Decimal("0"))
        row["system_qty"] = system_qty
        row["diff"] = row["counted"] - system_qty
        rows.append(row)
    rows.sort(key=lambda item: (item["bin_code"], item["material_code"]))
    return rows


def _line_system_and_diff(line, qty_by_key: dict[tuple[str, str], Decimal], serial_keys: set[tuple[str, str]]) -> tuple[Decimal, Decimal]:
    bin_key = str(line.bin_code or "").strip().upper()
    material_key = str(line.material_code or "").strip().upper()
    counted = Decimal(str(line.quantity or 0))
    serial = str(line.serial_number or "").strip().upper()
    if serial:
        system = Decimal("1") if (bin_key, serial) in serial_keys else Decimal("0")
    else:
        system = qty_by_key.get((bin_key, material_key), Decimal("0"))
    return system, counted - system


def build_report_pdf(svc: WarehouseOpsService, session_id: uuid.UUID) -> tuple[str, bytes]:
    session = get_session(svc, session_id)
    qty_by_key, _serial_keys = _system_qty_for_scan_lines(
        svc,
        warehouse_code=session.warehouse_code,
        lines=session.lines,
    )
    serial_system_by_key = _serial_system_qty_by_bin_material(
        svc,
        warehouse_code=session.warehouse_code,
        lines=session.lines,
    )
    headers = [
        "Sr No",
        "Bin",
        "Material",
        "Material Name",
        "System",
        "Counted",
        "Diff",
        "UOM",
        "Verified At",
    ]
    rows = []
    for index, row in enumerate(
        _aggregate_scan_report_rows(session.lines, qty_by_key, serial_system_by_key),
        start=1,
    ):
        rows.append(
            [
                str(index),
                row["bin_code"],
                row["material_code"],
                row["material_name"],
                _format_qty(row["system_qty"]),
                _format_qty(row["counted"]),
                _format_diff(row["diff"]),
                row["uom"],
                _format_report_datetime(row["verified_at"]),
            ]
        )
    document = ReportDocument(
        title="Physical Inventory Report",
        subtitle="",
        title_line=session.session_no,
        title_size=12,
        headers=headers,
        rows=rows,
        summary=(
            ("Session", session.session_no),
            ("Warehouse", session.warehouse_code),
            ("Status", session.status),
        ),
        header_fill=colors.HexColor("#1E3A8A"),
        header_text=colors.white,
        center_title=True,
    )
    return f"{session.session_no}-report.pdf", _pdf_bytes(document)


def build_date_compare_pdf(
    svc: WarehouseOpsService,
    *,
    date_from: date,
    date_to: date,
    warehouse_code: str | None = None,
) -> tuple[str, bytes]:
    result = compare_sessions_by_date(
        svc,
        date_from=date_from,
        date_to=date_to,
        warehouse_code=warehouse_code,
    )
    headers = ["Bin", "Material", "Serial Number", *[_session_date_label_from_public(session) for session in result.sessions]]
    rows = [
        [
            row.bin_code,
            row.material_code,
            row.serial_number or "",
            *["" if qty is None else str(qty) for qty in row.quantities],
        ]
        for row in result.rows
    ]
    warehouse_label = result.warehouse_code or "All warehouses"
    document = ReportDocument(
        title="Physical Inventory Report",
        subtitle=f"{result.date_from.isoformat()} to {result.date_to.isoformat()} · {warehouse_label}",
        headers=headers,
        rows=rows,
        summary=(
            ("From", result.date_from.isoformat()),
            ("To", result.date_to.isoformat()),
            ("Counts", str(len(result.sessions))),
        ),
        header_fill=colors.HexColor("#1E3A8A"),
        header_text=colors.white,
        center_title=True,
    )
    filename = f"pi-compare-{result.date_from.isoformat()}-to-{result.date_to.isoformat()}.pdf"
    return filename, _pdf_bytes(document)
