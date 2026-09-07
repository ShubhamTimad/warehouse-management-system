from __future__ import annotations

import csv
import io
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from modules.errors import ConflictError, NotFoundError
from modules.warehouse.model import Material, PhysicalScanLine, PhysicalScanSession
from modules.warehouse.schema import (
    PhysicalScanComparePublic,
    PhysicalScanCompareRow,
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


def _serialize_session(session: PhysicalScanSession, *, include_lines: bool = False) -> PhysicalScanSessionPublic:
    lines = list(session.lines or [])
    return PhysicalScanSessionPublic(
        id=session.id,
        session_no=session.session_no,
        warehouse_code=session.warehouse_code,
        plant_code=session.plant_code,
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

    session = PhysicalScanSession(
        id=uuid.uuid4(),
        session_no=_next_session_no(svc),
        warehouse_code=warehouse_code,
        plant_code=(str(plant_code).strip().upper() if plant_code else None),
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

    serial = payload.serial_number
    material = svc._db.scalar(
        select(Material).where(Material.material_code == payload.material_code)
    )
    if material is not None and material.is_serial_managed:
        if not serial:
            raise ConflictError(
                f"{payload.material_code} is serial-managed — scan SR No before adding"
            )
        if serial == payload.material_code:
            raise ConflictError(
                f"SR No cannot be the material code {payload.material_code}. Scan a real serial."
            )

    if serial:
        duplicate = next(
            (
                line
                for line in (session.lines or [])
                if (line.serial_number or "").upper() == serial
                and line.bin_code == payload.bin_code
                and line.material_code == payload.material_code
            ),
            None,
        )
        if duplicate:
            raise ConflictError(f"Serial {serial} is already in this session for {payload.material_code}")
    else:
        # Batch / non-serial: one row per bin + material — extra scans add to qty.
        existing = next(
            (
                line
                for line in (session.lines or [])
                if line.bin_code == payload.bin_code
                and line.material_code == payload.material_code
                and not (line.serial_number or "").strip()
            ),
            None,
        )
        if existing:
            delta = payload.quantity if payload.quantity is not None else Decimal("1")
            existing.quantity = Decimal(existing.quantity or 0) + Decimal(delta)
            existing.scanned_at = _utcnow()
            existing.scanned_by_user_id = actor_user_id
            if payload.material_name:
                existing.material_name = payload.material_name
            if payload.uom:
                existing.uom = payload.uom
            session.updated_at = _utcnow()
            svc._db.commit()
            return get_session(svc, session_id)

    line = PhysicalScanLine(
        id=uuid.uuid4(),
        session_id=session.id,
        bin_code=payload.bin_code,
        material_code=payload.material_code,
        material_name=payload.material_name,
        uom=payload.uom or "EA",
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
            "Session No",
            "Warehouse",
            "Plant",
            "Status",
            "Bin",
            "Material",
            "Material Name",
            "Serial Number",
            "Quantity",
            "UOM",
            "Scanned At",
        ]
    )
    for line in session.lines:
        writer.writerow(
            [
                session.session_no,
                session.warehouse_code,
                session.plant_code or "",
                session.status,
                line.bin_code,
                line.material_code,
                line.material_name or "",
                line.serial_number or "",
                str(line.quantity),
                line.uom,
                line.scanned_at.isoformat() if line.scanned_at else "",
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
