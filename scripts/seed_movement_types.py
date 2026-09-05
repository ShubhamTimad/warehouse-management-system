#!/usr/bin/env python3
"""Ensure default WMS movement types exist (idempotent).

Usage (local):
  python scripts/seed_movement_types.py

Usage (Docker / server):
  docker exec -it warehouse-management-system_backend_1 \\
    python /app/scripts/seed_movement_types.py
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select

from db.session import SessionLocal
import db.models  # noqa: F401
from modules.warehouse.model import MovementType
from modules.warehouse.reference_data import (
    DEFAULT_MOVEMENT_TYPES,
    ensure_default_movement_types,
)


def main() -> int:
    db = SessionLocal()
    try:
        created = ensure_default_movement_types(db)
        rows = db.scalars(
            select(MovementType).order_by(MovementType.movement_code.asc())
        ).all()
        print(f"Created {created} missing movement type(s).")
        print(f"Total movement types: {len(rows)}")
        for row in rows:
            print(
                f"  {row.movement_code}  {row.movement_name}  "
                f"dir={row.direction}  ref={row.reference_type}"
            )
        expected = {code for code, *_ in DEFAULT_MOVEMENT_TYPES}
        present = {row.movement_code for row in rows}
        missing = sorted(expected - present)
        if missing:
            print(f"ERROR: still missing: {missing}")
            return 1
        print("OK — GR default WMSD-101 is available.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
