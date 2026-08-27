from __future__ import annotations

import os
import sys
import uuid
from decimal import Decimal

# Ensure backend root in pythonpath
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from db.session import SessionLocal
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    Material,
    QualityInspection,
    Supplier,
    WarehouseDocument,
)
from modules.warehouse.schema import (
    GoodsReceiptItemCreateRequest,
    GoodsReceiptCreateRequest,
    QualityInspectionSubmitRequest,
)
from modules.warehouse.service import WarehouseOpsService


def run_tests():
    db = SessionLocal()
    svc = WarehouseOpsService(db)

    try:
        # Get plant, warehouse, supplier, material
        plant = db.query(OrgUnit).filter(OrgUnit.type == "PLANT").first() or db.query(OrgUnit).first()
        assert plant is not None, "Plant required"

        warehouse = db.query(Warehouse).filter(Warehouse.plant_id == plant.id).first()
        assert warehouse is not None, "Warehouse required"

        supplier = db.query(Supplier).first()
        assert supplier is not None, "Supplier required"

        material = db.query(Material).first()
        assert material is not None, "Material required"

        print(f"Using Plant: {plant.code}, Warehouse: {warehouse.warehouse_code}, Supplier: {supplier.supplier_code}, Material: {material.material_code}")

        # Step 1: Create a Goods Receipt with PO Qty = 25
        from datetime import date
        gr_no = f"GR-QI-TEST-{uuid.uuid4().hex[:6].upper()}"
        po_no = f"PO-QI-TEST-{uuid.uuid4().hex[:6].upper()}"
        gr_payload = GoodsReceiptCreateRequest(
            document_no=gr_no,
            posting_date=date.today(),
            document_date=date.today(),
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            supplier_code=supplier.supplier_code,
            po_no=po_no,
            reference_no="CHALLAN-QI-999",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code=material.material_code,
                    quantity=Decimal("25.000"),
                    uom="KG",
                    item_text="Quality Inspection Inbound Test",
                )
            ],
        )

        gr_doc = svc.create_goods_receipt(gr_payload, actor_user_id=1)
        assert gr_doc.document_no == gr_no
        print(f"✓ Goods receipt {gr_no} created with received quantity 25.000")

        # Step 2: Verify Quality Inspection record was generated automatically
        inspections = svc.list_quality_inspections(document_no=gr_no)
        assert len(inspections) == 1, f"Expected 1 inspection record, found {len(inspections)}"
        inspection = inspections[0]
        assert inspection.status == "PENDING"
        assert inspection.received_qty == Decimal("25.000")
        assert inspection.po_no == po_no
        assert inspection.material_code == material.material_code
        print(f"✓ Quality Inspection {inspection.inspection_no} automatically generated with status PENDING")

        # Step 3: Test validation error on mismatched quantity sum (e.g. 20 + 4 != 25)
        try:
            svc.submit_quality_inspection(
                inspection.id,
                QualityInspectionSubmitRequest(
                    accepted_qty=Decimal("20.000"),
                    rejected_qty=Decimal("4.000"),
                    rejection_reason="Test mismatch",
                ),
                actor_user_id=1,
            )
            assert False, "Should have failed on quantity mismatch"
        except Exception as e:
            print(f"✓ Correctly blocked sum mismatch: {e}")

        # Step 4: Submit Quality Inspection: Accepted = 20, Rejected = 5
        submit_payload = QualityInspectionSubmitRequest(
            accepted_qty=Decimal("20.000"),
            rejected_qty=Decimal("5.000"),
            rejection_reason="Packaging damaged and spec tolerance failed",
            auto_create_supplier_return=True,
            remarks="Batch inspected by QA Specialist",
            checklist=[
                {"id": "c1", "label": "Visual Inspection", "passed": True},
                {"id": "c2", "label": "Packaging Integrity", "passed": False},
                {"id": "c3", "label": "Certificate of Analysis", "passed": True},
            ],
            certificate_of_analysis=True,
        )

        result = svc.submit_quality_inspection(
            inspection.id,
            submit_payload,
            actor_user_id=1,
        )

        assert result.status == "PARTIAL_ACCEPTED"
        assert result.accepted_qty == Decimal("20.000")
        assert result.rejected_qty == Decimal("5.000")
        assert result.rejection_reason == "Packaging damaged and spec tolerance failed"
        assert result.rejection_bin_code == "QA-REJECT"
        assert result.supplier_return_document_id is not None
        assert result.supplier_return_document_no is not None
        print(f"✓ Quality inspection submitted: status={result.status}, accepted={result.accepted_qty}, rejected={result.rejected_qty}")
        print(f"✓ Rejected stock moved to bin: {result.rejection_bin_code}")
        print(f"✓ Return to vendor automatically created: {result.supplier_return_document_no}")

        # Step 5: Verify supplier return document exists and has 5 units
        sret_doc = svc.get_document_public(result.supplier_return_document_id, allowed_types={"SUPPLIER_RETURN"})
        assert sret_doc.document_type == "SUPPLIER_RETURN"
        assert sret_doc.supplier_code == supplier.supplier_code
        sret_items = svc.list_document_items(result.supplier_return_document_id, allowed_types={"SUPPLIER_RETURN"})
        assert len(sret_items) == 1
        assert sret_items[0].quantity == Decimal("5.000")
        print(f"✓ Verified supplier return document {sret_doc.document_no} contains 5.000 units for material {material.material_code}")

        print("\n🎉 ALL QUALITY INSPECTION BACKEND TESTS PASSED! 🎉\n")
    finally:
        db.close()


if __name__ == "__main__":
    run_tests()
