#!/usr/bin/env python3
"""Clear user-created warehouse data on the server.

Removes stock, documents, transfers, issues, reservations, physical inventory,
and related scan history. Keeps users, roles, plants/warehouses/bins, materials,
movement types, and settings.

Run inside the backend container::

    docker-compose exec backend python /app/scripts/clear_user_operational_data.py --yes
"""

from __future__ import annotations

import sys
from pathlib import Path

_BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from sqlalchemy import text

import db.models  # noqa: F401
from db.session import SessionLocal

# Child tables first is unnecessary with CASCADE, but keep the list explicit.
OPERATIONAL_TABLES = [
    "physical_scan_lines",
    "physical_scan_sessions",
    "physical_inventory_items",
    "physical_inventory_documents",
    "quality_inspections",
    "warehouse_task_scans",
    "warehouse_tasks",
    "warehouse_label_events",
    "warehouse_labels",
    "material_serials",
    "warehouse_code_scan_history",
    "inventory_transactions",
    "inventory_quants",
    "warehouse_document_items",
    "warehouse_documents",
    "warehouse_order_items",
    "warehouse_orders",
    "warehouse_reservation_items",
    "warehouse_reservations",
    "warehouse_drafts",
    "material_batches",
    "storage_units",
    "task_comments",
    "task_audit_logs",
    "approval_actions",
    "approval_tasks",
    "approval_requests",
    "email_logs",
]


def main() -> None:
    if "--yes" not in sys.argv:
        print("This deletes warehouse transactions, stock, and documents.")
        print("Users, roles, bins, materials, and settings are kept.")
        print("Re-run with --yes to continue.")
        raise SystemExit(1)

    db = SessionLocal()
    try:
        existing = {
            row[0]
            for row in db.execute(
                text(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
                )
            ).all()
        }
        targets = [name for name in OPERATIONAL_TABLES if name in existing]
        if not targets:
            print("No operational tables found.")
            return

        quoted = ", ".join(f'"{name}"' for name in targets)
        db.execute(text(f"TRUNCATE TABLE {quoted} RESTART IDENTITY CASCADE"))
        db.commit()
        print(f"Cleared {len(targets)} tables:")
        for name in targets:
            print(f"  {name}")
        print("Users and master data were not deleted.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
