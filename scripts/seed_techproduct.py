#!/usr/bin/env python3
"""Create TECHPRODUCT material and one open goods receipt (no label print).

Run from project root::

    .venv/bin/python scripts/seed_techproduct.py
"""

from __future__ import annotations

import sys
from datetime import date
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

_BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from db.session import SessionLocal
from modules.platform.users.model import User
from modules.warehouse.model import Material, WarehouseDocument
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptItemCreateRequest,
    MaterialCreateRequest,
)
from modules.warehouse.service import WarehouseOpsService

MATERIAL_CODE = "TECHPRODUCT"
MATERIAL_NAME = "Tech Product"
GR_DOCUMENT_NO = "WMSD-GR-TECH-0001"
PLANT_CODE = "TAKEDA"
WAREHOUSE_CODE = "WMSD-WH1"
SUPPLIER_CODE = "WMSD-SUP-001"
FROM_BIN_CODE = "WMSD-GR-01"
GR_QUANTITY = Decimal("25")


def _first_user_id(db) -> int:
    user = db.scalar(select(User).where(User.is_active.is_(True)).order_by(User.id.asc()))
    if user is None:
        raise RuntimeError("No active user found. Seed demo users first.")
    return user.id


def seed_techproduct(db) -> dict[str, object]:
    svc = WarehouseOpsService(db)
    actor_user_id = _first_user_id(db)

    existing_material = db.scalar(select(Material).where(Material.material_code == MATERIAL_CODE))
    if existing_material is None:
        svc.create_material(
            MaterialCreateRequest(
                material_code=MATERIAL_CODE,
                material_name=MATERIAL_NAME,
                material_description="Demo tech product for goods receipt testing",
                base_uom="EA",
                material_group="FG",
                is_batch_managed=False,
                is_serial_managed=False,
            )
        )
        material_created = True
    else:
        material_created = False

    existing_document = db.scalar(
        select(WarehouseDocument).where(WarehouseDocument.document_no == GR_DOCUMENT_NO)
    )
    if existing_document is not None:
        return {
            "material_code": MATERIAL_CODE,
            "material_created": material_created,
            "goods_receipt_document_no": GR_DOCUMENT_NO,
            "goods_receipt_created": False,
            "goods_receipt_status": existing_document.status,
        }

    document = svc.create_goods_receipt(
        GoodsReceiptCreateRequest(
            document_no=GR_DOCUMENT_NO,
            posting_date=date.today(),
            document_date=date.today(),
            plant_code=PLANT_CODE,
            warehouse_code=WAREHOUSE_CODE,
            supplier_code=SUPPLIER_CODE,
            po_reference_no="PO-TECHPRODUCT-0001",
            remarks="Goods receipt for TECHPRODUCT (seeded, no label print)",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code=MATERIAL_CODE,
                    from_bin_code=FROM_BIN_CODE,
                    quantity=GR_QUANTITY,
                    uom="EA",
                    movement_code="WMSD-101",
                    item_text="TECHPRODUCT receipt line",
                )
            ],
        ),
        actor_user_id=actor_user_id,
    )

    return {
        "material_code": MATERIAL_CODE,
        "material_created": material_created,
        "goods_receipt_document_no": document.document_no,
        "goods_receipt_created": True,
        "goods_receipt_status": document.status,
        "goods_receipt_id": str(document.id),
        "quantity": str(GR_QUANTITY),
        "from_bin_code": FROM_BIN_CODE,
    }


def main() -> int:
    db = SessionLocal()
    try:
        summary = seed_techproduct(db)
        print("TECHPRODUCT seed completed:")
        for key, value in summary.items():
            print(f"  {key}: {value}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
