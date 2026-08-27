import sys
import uuid
from datetime import date, timedelta
from pathlib import Path
import pytest
from pydantic import ValidationError

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from db.session import SessionLocal
from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import Supplier
from modules.warehouse.schema import (
    GoodsReceiptCreateRequest,
    GoodsReceiptItemCreateRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService


def test_goods_receipt_schema_future_posting_date():
    tomorrow = date.today() + timedelta(days=1)
    with pytest.raises(ValidationError) as exc_info:
        GoodsReceiptCreateRequest(
            posting_date=tomorrow,
            plant_code="PLANT-1",
            warehouse_code="WH-1",
            supplier_code="SUP-1",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code="MAT-001",
                    quantity=10,
                    uom="UNIT",
                )
            ],
        )
    assert "Posting date cannot be later than the current date." in str(exc_info.value)


def test_goods_receipt_schema_future_document_date():
    tomorrow = date.today() + timedelta(days=1)
    with pytest.raises(ValidationError) as exc_info:
        GoodsReceiptCreateRequest(
            posting_date=date.today(),
            document_date=tomorrow,
            plant_code="PLANT-1",
            warehouse_code="WH-1",
            supplier_code="SUP-1",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code="MAT-001",
                    quantity=10,
                    uom="UNIT",
                )
            ],
        )
    assert "Document date cannot be later than the current date." in str(exc_info.value)


def test_goods_receipt_schema_document_date_after_posting_date():
    yesterday = date.today() - timedelta(days=2)
    today = date.today()
    with pytest.raises(ValidationError) as exc_info:
        GoodsReceiptCreateRequest(
            posting_date=yesterday,
            document_date=today,
            plant_code="PLANT-1",
            warehouse_code="WH-1",
            supplier_code="SUP-1",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code="MAT-001",
                    quantity=10,
                    uom="UNIT",
                )
            ],
        )
    assert "Document date cannot be later than the posting date." in str(exc_info.value)


def test_goods_receipt_schema_valid_dates():
    past_date = date.today() - timedelta(days=5)
    today = date.today()
    req = GoodsReceiptCreateRequest(
        posting_date=today,
        document_date=past_date,
        plant_code="PLANT-1",
        warehouse_code="WH-1",
        supplier_code="SUP-1",
        items=[
            GoodsReceiptItemCreateRequest(
                material_code="MAT-001",
                quantity=10,
                uom="UNIT",
            )
        ],
    )
    assert req.posting_date == today
    assert req.document_date == past_date


def run_acceptance_test():
    db = SessionLocal()
    try:
        svc = WarehouseOpsService(db)
        user = db.query(User).filter_by(is_superuser=True).first() or db.query(User).first()
        assert user is not None, "A user must exist in DB"

        plant = db.query(OrgUnit).filter_by(type="PLANT").first()
        assert plant is not None, "A plant must exist"

        warehouse = db.query(Warehouse).filter_by(plant_id=plant.id).first()
        if not warehouse:
            warehouse = db.query(Warehouse).first()
        assert warehouse is not None, "A warehouse must exist"

        supplier = db.query(Supplier).first()
        if not supplier:
            supplier = Supplier(
                supplier_code="SUP-TEST-GR",
                supplier_name="Test Supplier",
                is_active=True,
            )
            db.add(supplier)
            db.flush()

        # 1. Schema validations
        test_goods_receipt_schema_future_posting_date()
        print("✓ Pydantic schema blocked future posting date")

        test_goods_receipt_schema_future_document_date()
        print("✓ Pydantic schema blocked future document date")

        test_goods_receipt_schema_document_date_after_posting_date()
        print("✓ Pydantic schema blocked document date > posting date")

        test_goods_receipt_schema_valid_dates()
        print("✓ Pydantic schema passed with valid past/current dates")

        # 2. Service level checks for valid dates
        valid_past = date.today() - timedelta(days=1)

        # Create valid GR
        valid_req = GoodsReceiptCreateRequest(
            posting_date=date.today(),
            document_date=valid_past,
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            supplier_code=supplier.supplier_code,
            po_no="PO-TEST-12345",
            reference_no="REF-CHALLAN-987",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code="MAT-GR-DATE-TEST",
                    material_name="Date Test Material",
                    quantity=10,
                    uom="UNIT",
                )
            ],
        )
        created_doc = svc.create_goods_receipt(valid_req, actor_user_id=user.id)
        assert created_doc is not None
        assert created_doc.po_no == "PO-TEST-12345"
        assert created_doc.reference_no == "REF-CHALLAN-987"
        print(f"✓ Successfully created GR {created_doc.document_no} with PO No. {created_doc.po_no} and Reference No. {created_doc.reference_no}")

        # 3. Import rows with future dates should be flagged with error
        future_import_rows = [
            {
                "document_no": "GR-IMP-FUTURE",
                "posting_date": (date.today() + timedelta(days=2)).isoformat(),
                "document_date": date.today().isoformat(),
                "plant_code": plant.code,
                "warehouse_code": warehouse.warehouse_code,
                "supplier_code": supplier.supplier_code,
                "material_code": "MAT-GR-DATE-TEST",
                "quantity": 5,
                "uom": "UNIT",
                "line_no": 10,
            }
        ]
        import_res = svc.import_goods_receipts(future_import_rows, actor_user_id=user.id)
        assert import_res.summary.failed_count == 1
        assert "Posting date cannot be later than the current date." in import_res.errors[0].message
        print("✓ Import with future posting date properly returned failure error")

        print("\n🎉 ALL GOODS RECEIPT DATE RESTRICTION TESTS PASSED! 🎉")

    finally:
        db.rollback()
        db.close()


if __name__ == "__main__":
    run_acceptance_test()
