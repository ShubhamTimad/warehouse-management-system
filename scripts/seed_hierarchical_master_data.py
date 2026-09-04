#!/usr/bin/env python3
"""Seed plant → warehouse → storage location → rack → bin from hierarchical JSON.

Idempotent: existing rows are matched by code and updated; missing rows are created.

Usage (local):
  cd warehouse-management-system
  python scripts/seed_hierarchical_master_data.py

Usage (Docker / server):
  docker cp scripts/data/WMS_Hierarchical_Master_Data.json \\
    warehouse-management-system_backend_1:/tmp/WMS_Hierarchical_Master_Data.json
  docker exec -it warehouse-management-system_backend_1 \\
    python /app/scripts/seed_hierarchical_master_data.py \\
    --file /tmp/WMS_Hierarchical_Master_Data.json

  # After image rebuild (JSON ships in scripts/data):
  docker exec -it warehouse-management-system_backend_1 \\
    python /app/scripts/seed_hierarchical_master_data.py
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select

from db.session import SessionLocal
import db.models  # noqa: F401 — register models
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.rack.model import Rack
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse

DEFAULT_JSON_CANDIDATES = (
    Path(__file__).resolve().parent / "data" / "WMS_Hierarchical_Master_Data.json",
    Path(__file__).resolve().parents[1] / "WMS_Hierarchical_Master_Data.json",
    Path(__file__).resolve().parents[2] / "WMS_Hierarchical_Master_Data.json",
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
        "Could not find WMS_Hierarchical_Master_Data.json. Pass --file <path>."
    )


def _apply_fields(instance, fields: dict) -> bool:
    changed = False
    for key, value in fields.items():
        if getattr(instance, key) != value:
            setattr(instance, key, value)
            changed = True
    return changed


def get_or_upsert(db, model, lookup: dict, fields: dict):
    instance = db.scalar(select(model).filter_by(**lookup))
    if instance is None:
        instance = model(**lookup, **fields)
        db.add(instance)
        db.flush()
        return instance, "created"
    if _apply_fields(instance, fields):
        return instance, "updated"
    return instance, "skipped"


def seed_hierarchy(db, payload: dict) -> dict[str, dict[str, int]]:
    counts = {
        "plants": {"created": 0, "updated": 0, "skipped": 0},
        "warehouses": {"created": 0, "updated": 0, "skipped": 0},
        "storage_locations": {"created": 0, "updated": 0, "skipped": 0},
        "racks": {"created": 0, "updated": 0, "skipped": 0},
        "bins": {"created": 0, "updated": 0, "skipped": 0},
    }

    plants = payload.get("plants") or []
    if not isinstance(plants, list):
        raise ValueError("JSON root must contain a 'plants' array")

    for plant_data in plants:
        plant_code = str(plant_data["plantCode"]).strip()
        plant_name = str(plant_data["plantName"]).strip()
        plant, status = get_or_upsert(
            db,
            OrgUnit,
            lookup={"code": plant_code},
            fields={"name": plant_name, "type": "PLANT"},
        )
        counts["plants"][status] += 1

        for wh_data in plant_data.get("warehouses") or []:
            warehouse, status = get_or_upsert(
                db,
                Warehouse,
                lookup={"warehouse_code": str(wh_data["warehouseCode"]).strip()},
                fields={
                    "warehouse_name": str(wh_data["warehouseName"]).strip(),
                    "description": (wh_data.get("description") or None),
                    "plant_id": plant.id,
                    "is_active": True,
                },
            )
            counts["warehouses"][status] += 1

            for sl_data in wh_data.get("storageLocations") or []:
                storage_location, status = get_or_upsert(
                    db,
                    StorageLocation,
                    lookup={
                        "warehouse_id": warehouse.id,
                        "storage_location_code": str(
                            sl_data["storageLocationCode"]
                        ).strip(),
                    },
                    fields={
                        "storage_location_name": str(
                            sl_data["storageLocationName"]
                        ).strip(),
                        "description": (sl_data.get("description") or None),
                        "is_active": True,
                    },
                )
                counts["storage_locations"][status] += 1

                for rack_data in sl_data.get("racks") or []:
                    rack, status = get_or_upsert(
                        db,
                        Rack,
                        lookup={
                            "storage_location_id": storage_location.id,
                            "rack_code": str(rack_data["rackCode"]).strip(),
                        },
                        fields={
                            "rack_name": str(rack_data["rackName"]).strip(),
                            "description": (rack_data.get("description") or None),
                            "is_active": True,
                        },
                    )
                    counts["racks"][status] += 1

                    for bin_data in rack_data.get("bins") or []:
                        bin_code = str(bin_data["binCode"]).strip()
                        existing = db.scalar(
                            select(Bin).where(Bin.bin_code == bin_code)
                        )
                        bin_fields = {
                            "bin_name": str(bin_data["binName"]).strip(),
                            "description": (bin_data.get("description") or None),
                            "storage_location_id": storage_location.id,
                            "rack_id": rack.id,
                            "is_active": True,
                        }
                        if existing is None:
                            db.add(Bin(bin_code=bin_code, **bin_fields))
                            counts["bins"]["created"] += 1
                        else:
                            status = (
                                "updated"
                                if _apply_fields(existing, bin_fields)
                                else "skipped"
                            )
                            counts["bins"][status] += 1

        db.flush()

    return counts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Seed hierarchical WMS master data from JSON."
    )
    parser.add_argument(
        "--file",
        "-f",
        help="Path to WMS_Hierarchical_Master_Data.json",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse JSON and print counts without writing to the database",
    )
    args = parser.parse_args()

    json_path = _resolve_json_path(args.file)
    print(f"Loading {json_path}")
    payload = json.loads(json_path.read_text(encoding="utf-8"))

    plants = payload.get("plants") or []
    preview = {"plants": 0, "warehouses": 0, "storage_locations": 0, "racks": 0, "bins": 0}
    for plant in plants:
        preview["plants"] += 1
        for wh in plant.get("warehouses") or []:
            preview["warehouses"] += 1
            for sl in wh.get("storageLocations") or []:
                preview["storage_locations"] += 1
                for rack in sl.get("racks") or []:
                    preview["racks"] += 1
                    preview["bins"] += len(rack.get("bins") or [])

    print(
        "Payload:"
        f" plants={preview['plants']}"
        f" warehouses={preview['warehouses']}"
        f" storage_locations={preview['storage_locations']}"
        f" racks={preview['racks']}"
        f" bins={preview['bins']}"
    )

    if args.dry_run:
        print("Dry run only — no database changes.")
        return 0

    db = SessionLocal()
    try:
        counts = seed_hierarchy(db, payload)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    print("Done.")
    for entity, status_counts in counts.items():
        print(
            f"  {entity}: "
            f"created={status_counts['created']} "
            f"updated={status_counts['updated']} "
            f"skipped={status_counts['skipped']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
