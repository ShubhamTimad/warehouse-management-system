"""Measure workspace projections without changing operational data.

Run from the repository root: python3 scripts/profile_workspace_loading.py
Uses DATABASE_URL from the existing backend configuration. Never prints credentials.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from time import perf_counter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from fastapi.encoders import jsonable_encoder
from sqlalchemy import event, func, select, text
from sqlalchemy.orm import Session

from db.session import engine
from modules.platform.dashboard.overview import attention, overview
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import WarehouseTask
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services.putaway_queue import queue


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--warehouse-code")
    args = parser.parse_args()
    with Session(engine, autoflush=False) as db:
        # PostgreSQL enforces this even if a called helper accidentally writes.
        db.execute(text("SET TRANSACTION READ ONLY"))
        if args.warehouse_code:
            wid = db.scalar(select(Warehouse.id).where(Warehouse.warehouse_code == args.warehouse_code.strip().upper()))
            if wid is None:
                raise SystemExit("Warehouse not found")
        else:
            wid = db.scalar(select(WarehouseTask.warehouse_id).where(WarehouseTask.task_type == "PUTAWAY")
                            .group_by(WarehouseTask.warehouse_id).order_by(func.count().desc()).limit(1))
        ids = [wid] if wid else []
        for name, run in (
            ("overview", lambda: overview(db, ids, lambda _: True)),
            ("badges", lambda: overview(db, ids, lambda _: True, include_charts=False)),
            ("attention", lambda: attention(db, ids)),
            ("queue", lambda: queue(WarehouseOpsService(db), ids)),
        ):
            queries = []

            def record(conn, cursor, statement, parameters, context, many):
                queries.append(1)

            event.listen(engine, "before_cursor_execute", record)
            try:
                started = perf_counter()
                result = run()
                elapsed = (perf_counter() - started) * 1000
            finally:
                event.remove(engine, "before_cursor_execute", record)
            print(json.dumps(dict(name=name, sql_queries=len(queries), ms=round(elapsed, 1),
                                  bytes=len(json.dumps(jsonable_encoder(result))), task_lines=len(result.get("tasks", [])))))
        db.rollback()


if __name__ == "__main__":
    main()
