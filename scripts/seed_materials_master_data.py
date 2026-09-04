#!/usr/bin/env python3
"""Seed materials (serial-managed + batch-managed) from JSON.

Idempotent: matched by material_code; existing rows are updated.

JSON fields map to Material columns:
  materialCode       → material_code
  materialName       → material_name
  description        → material_description
  baseUnitOfMeasure  → base_uom
  materialGroup      → material_group
  shelfLifeDays      → shelf_life_days (0 → NULL)
  reorderValue       → reorder_level
  batchManaged       → is_batch_managed
  serialManaged      → is_serial_managed

plantCode / warehouseCode are context only (Material has no plant/WH FK).
With --require-masters, the script fails if those plant/warehouse codes are missing.

Usage (local):
  python scripts/seed_materials_master_data.py
  python scripts/seed_materials_master_data.py --dry-run

Usage (Docker / server):
  docker cp scripts/data/30_Materials_15_Serial_15_Batch.json \\
    warehouse-management-system_backend_1:/tmp/30_Materials_15_Serial_15_Batch.json
  docker exec -it warehouse-management-system_backend_1 \\
    python /app/scripts/seed_materials_master_data.py \\
    --file /tmp/30_Materials_15_Serial_15_Batch.json
"""

from __future__ import annotations

import argparse
import json
import sys
from decimal import Decimal
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select

from db.session import SessionLocal
import db.models  # noqa: F401 — register models
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import Material

DEFAULT_JSON_CANDIDATES = (
    Path(__file__).resolve().parent / "data" / "30_Materials_15_Serial_15_Batch.json",
    Path(__file__).resolve().parents[1] / "30_Materials_15_Serial_15_Batch.json",
    Path(__file__).resolve().parents[2] / "30_Materials_15_Serial_15_Batch.json",
)


def _resolve_json_path(explicit: str | None) -> Path:
    if explicit:
        path = Path(explicit).expanduser().resolve()
        if not path.is_file():
            raise FileNotFoundError(f"JSON file not found: {path}")
        return path
    for candidate in DEFAULT_JSON_CANDIDATES:
        if candidate.is_file():
            return candidate.resolve()
    raise FileNotFoundError(
        "Could not find 30_Materials_15_Serial_15_Batch.json. Pass --file <path>."
    )


def _apply_fields(instance, fields: dict) -> bool:
    changed = False
    for key, value in fields.items():
        current = getattr(instance, key)
        if isinstance(current, Decimal) and value is not None:
            if current != value:
                setattr(instance, key, value)
                changed = True
            continue
        if current != value:
            setattr(instance, key, value)
            changed = True
    return changed


def _shelf_life(value) -> int | None:
    if value is None:
        return None
    days = int(value)
    return days if days > 0 else None


def _reorder_level(value) -> Decimal | None:
    if value is None or value == "":
        return None
    return Decimal(str(value))


def seed_materials(db, payload: dict, *, require_masters: bool) -> dict[str, int]:
    materials = payload.get("materials") or []
    if not isinstance(materials, list):
        raise ValueError("JSON root must contain a 'materials' array")

    counts = {"created": 0, "updated": 0, "skipped": 0}
    missing_plants: set[str] = set()
    missing_warehouses: set[str] = set()

    plant_codes = {
        row.code
        for row in db.scalars(select(OrgUnit).where(OrgUnit.type == "PLANT")).all()
    }
    warehouse_codes = {
        row.warehouse_code for row in db.scalars(select(Warehouse)).all()
    }

    for row in materials:
        plant_code = str(row.get("plantCode") or "").strip()
        warehouse_code = str(row.get("warehouseCode") or "").strip()
        if plant_code and plant_code not in plant_codes:
            missing_plants.add(plant_code)
        if warehouse_code and warehouse_code not in warehouse_codes:
            missing_warehouses.add(warehouse_code)

        material_code = str(row["materialCode"]).strip()
        fields = {
            "material_name": str(row["materialName"]).strip(),
            "material_description": (row.get("description") or None),
            "base_uom": str(row["baseUnitOfMeasure"]).strip(),
            "material_group": (str(row["materialGroup"]).strip() if row.get("materialGroup") else None),
            "shelf_life_days": _shelf_life(row.get("shelfLifeDays")),
            "reorder_level": _reorder_level(row.get("reorderValue")),
            "is_batch_managed": bool(row.get("batchManaged")),
            "is_serial_managed": bool(row.get("serialManaged")),
            "is_active": True,
        }

        if fields["is_batch_managed"] and fields["is_serial_managed"]:
            raise ValueError(
                f"{material_code}: cannot be both batch-managed and serial-managed"
            )

        existing = db.scalar(
            select(Material).where(Material.material_code == material_code)
        )
        if existing is None:
            db.add(Material(material_code=material_code, **fields))
            counts["created"] += 1
        elif _apply_fields(existing, fields):
            counts["updated"] += 1
        else:
            counts["skipped"] += 1

    if missing_plants or missing_warehouses:
        msg_parts = []
        if missing_plants:
            msg_parts.append(f"missing plants: {sorted(missing_plants)}")
        if missing_warehouses:
            msg_parts.append(f"missing warehouses: {sorted(missing_warehouses)}")
        message = "; ".join(msg_parts)
        if require_masters:
            raise RuntimeError(
                f"Referenced master data not found ({message}). "
                "Run seed_hierarchical_master_data.py first."
            )
        print(f"WARNING: {message}")

    return counts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Seed materials master data from JSON."
    )
    parser.add_argument(
        "--file",
        "-f",
        help="Path to 30_Materials_15_Serial_15_Batch.json",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse JSON and print counts without writing to the database",
    )
    parser.add_argument(
        "--require-masters",
        action="store_true",
        help="Fail if plantCode/warehouseCode from JSON are missing in DB",
    )
    args = parser.parse_args()

    json_path = _resolve_json_path(args.file)
    print(f"Loading {json_path}")
    payload = json.loads(json_path.read_text(encoding="utf-8"))

    materials = payload.get("materials") or []
    serial_n = sum(1 for m in materials if m.get("serialManaged"))
    batch_n = sum(1 for m in materials if m.get("batchManaged"))
    print(
        f"Payload: materials={len(materials)} "
        f"serialManaged={serial_n} batchManaged={batch_n}"
    )
    if payload.get("summary"):
        print(f"Summary: {payload['summary']}")

    if args.dry_run:
        print("Dry run only — no database changes.")
        return 0

    db = SessionLocal()
    try:
        counts = seed_materials(
            db, payload, require_masters=args.require_masters
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    print(
        "Done. "
        f"created={counts['created']} "
        f"updated={counts['updated']} "
        f"skipped={counts['skipped']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
