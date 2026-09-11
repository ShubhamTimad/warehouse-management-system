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

        original_qi_state = warehouse.is_quality_inspection_enabled

        print(f"Using Plant: {plant.code}, Warehouse: {warehouse.warehouse_code}, Supplier: {supplier.supplier_code}, Material: {material.material_code}")

        # =========================================================================
        # TEST CASE 1: QI is OFF for Warehouse
        # =========================================================================
        warehouse.is_quality_inspection_enabled = False
        db.commit()
        print("\n--- Testing Warehouse with QI OFF ---")

        from datetime import date
        gr_no_off = f"GR-OFF-{uuid.uuid4().hex[:6].upper()}"
        gr_payload_off = GoodsReceiptCreateRequest(
            document_no=gr_no_off,
            posting_date=date.today(),
            document_date=date.today(),
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            supplier_code=supplier.supplier_code,
            po_no=f"PO-OFF-{uuid.uuid4().hex[:6].upper()}",
            reference_no="CHALLAN-OFF-1",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code=material.material_code,
                    quantity=Decimal("15.000"),
                    uom="KG",
                    item_text="QI Disabled Direct Inbound Test",
                )
            ],
        )
        gr_doc_off = svc.create_goods_receipt(gr_payload_off, actor_user_id=1)
        assert gr_doc_off.document_no == gr_no_off

        # Verify NO QI record was generated
        inspections_off = svc.list_quality_inspections(document_no=gr_no_off)
        assert len(inspections_off) == 0, f"Expected 0 inspections when QI is OFF, got {len(inspections_off)}"
        print(f"✓ Verified: Goods receipt {gr_no_off} skips Quality Inspection completely when QI is OFF")

        # Verify item immediately appears in pending label print items
        pending_items_off = svc.list_pending_print_items()
        matching_off = [p for p in pending_items_off if p.document_no == gr_no_off]
        assert len(matching_off) == 1, "Item should immediately appear in pending print items when QI is OFF"
        print(f"✓ Verified: Item for GR {gr_no_off} is immediately available for Label Print")

        # =========================================================================
        # TEST CASE 2: QI is ON for Warehouse
        # =========================================================================
        warehouse.is_quality_inspection_enabled = True
        db.commit()
        print("\n--- Testing Warehouse with QI ON ---")

        gr_no_on = f"GR-ON-{uuid.uuid4().hex[:6].upper()}"
        po_no_on = f"PO-ON-{uuid.uuid4().hex[:6].upper()}"
        gr_payload_on = GoodsReceiptCreateRequest(
            document_no=gr_no_on,
            posting_date=date.today(),
            document_date=date.today(),
            plant_code=plant.code,
            warehouse_code=warehouse.warehouse_code,
            supplier_code=supplier.supplier_code,
            po_no=po_no_on,
            reference_no="CHALLAN-ON-1",
            items=[
                GoodsReceiptItemCreateRequest(
                    material_code=material.material_code,
                    quantity=Decimal("25.000"),
                    uom="KG",
                    item_text="QI Enabled Inbound Test",
                )
            ],
        )
        gr_doc_on = svc.create_goods_receipt(gr_payload_on, actor_user_id=1)
        assert gr_doc_on.document_no == gr_no_on
        print(f"✓ Goods receipt {gr_no_on} created with received quantity 25.000")

        # Verify Quality Inspection record was generated automatically
        inspections_on = svc.list_quality_inspections(document_no=gr_no_on)
        assert len(inspections_on) == 1, f"Expected 1 inspection record, found {len(inspections_on)}"
        inspection = inspections_on[0]
        assert inspection.status == "PENDING"
        assert inspection.received_qty == Decimal("25.000")
        assert inspection.po_no == po_no_on
        assert inspection.material_code == material.material_code
        print(f"✓ Quality Inspection {inspection.inspection_no} automatically generated with status PENDING")

        # Verify item is BLOCKED from pending label print items while PENDING
        pending_items_on = svc.list_pending_print_items()
        matching_on = [p for p in pending_items_on if p.document_no == gr_no_on]
        assert len(matching_on) == 0, "Pending QI item must NOT appear in pending print items"
        print(f"✓ Verified: Item is blocked from Label Print while Quality Inspection is PENDING")

        # Submit Quality Inspection: Accepted = 20, Rejected = 5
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
        print(f"✓ Quality inspection submitted: status={result.status}, accepted={result.accepted_qty}, rejected={result.rejected_qty}")

        # Verify accepted item is now unblocked in pending print items
        pending_after_qi = svc.list_pending_print_items()
        matching_after = [p for p in pending_after_qi if p.document_no == gr_no_on]
        assert len(matching_after) == 1, "Accepted item must now appear in pending print items"
        assert matching_after[0].quantity == Decimal("25.000")
        print(f"✓ Verified: Accepted items are now unblocked for Label Print")

        # Revert warehouse QI flag back to original state
        warehouse.is_quality_inspection_enabled = original_qi_state
        db.commit()

        print("\n🎉 ALL WAREHOUSE-WISE QUALITY INSPECTION (ON/OFF) TESTS PASSED! 🎉\n")
    finally:
        db.close()


if __name__ == "__main__":
    run_tests()
