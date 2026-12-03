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
    QualityInspectionBatchItemRequest,
    QualityInspectionBatchSubmitRequest,
    QualityInspectionSubmitRequest,
)
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services.supplier_return_pdf import build_supplier_return_pdf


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
        assert matching_after[0].quantity == Decimal("20.000")
        print(f"✓ Verified: Accepted items are now unblocked for Label Print")

        # =========================================================================
        # TEST CASE 3: 3-Line GR consolidates all rejections into ONE Return Order
        # =========================================================================
        materials_3 = db.query(Material).limit(3).all()
        if len(materials_3) == 3:
            gr_no_3 = f"GR-3L-{uuid.uuid4().hex[:6].upper()}"
            gr_doc_3 = svc.create_goods_receipt(
                GoodsReceiptCreateRequest(
                    document_no=gr_no_3,
                    posting_date=date.today(),
                    document_date=date.today(),
                    plant_code=plant.code,
                    warehouse_code=warehouse.warehouse_code,
                    supplier_code=supplier.supplier_code,
                    po_no=f"PO-3L-{uuid.uuid4().hex[:6].upper()}",
                    reference_no="CHALLAN-3L-1",
                    items=[
                        GoodsReceiptItemCreateRequest(
                            material_code=m.material_code,
                            quantity=Decimal("10.000"),
                            uom=m.base_uom or "EA",
                            item_text=f"3-Line Consolidated Return Test {idx}",
                        )
                        for idx, m in enumerate(materials_3, start=1)
                    ],
                ),
                actor_user_id=1,
            )
            qis_3 = sorted(svc.list_quality_inspections(document_no=gr_no_3), key=lambda row: row.line_no)
            assert len(qis_3) == 3
            assert len({row.inspection_no for row in qis_3}) == 1, (
                f"Expected 1 shared inspection_no for 1 GR, got {[row.inspection_no for row in qis_3]}"
            )

            r1 = svc.submit_quality_inspection(
                qis_3[0].id,
                QualityInspectionSubmitRequest(
                    accepted_qty=Decimal("7.000"),
                    rejected_qty=Decimal("3.000"),
                    rejection_reason="Packaging Damaged",
                    auto_create_supplier_return=True,
                ),
                actor_user_id=1,
            )
            r_batch = svc.submit_quality_inspection_batch(
                QualityInspectionBatchSubmitRequest(
                    items=[
                        QualityInspectionBatchItemRequest(
                            inspection_id=qis_3[1].id,
                            accepted_qty=Decimal("5.000"),
                            rejected_qty=Decimal("5.000"),
                            rejection_reason="Surface Scratch",
                        ),
                        QualityInspectionBatchItemRequest(
                            inspection_id=qis_3[2].id,
                            accepted_qty=Decimal("0.000"),
                            rejected_qty=Decimal("10.000"),
                            rejection_reason="Spec Mismatch",
                        ),
                    ],
                    auto_create_supplier_return=True,
                ),
                actor_user_id=1,
            )
            sret_ids = {r1.supplier_return_document_id, *(r.supplier_return_document_id for r in r_batch)}
            assert len(sret_ids) == 1 and None not in sret_ids, f"Expected 1 consolidated SRET, got {sret_ids}"
            sret_id = next(iter(sret_ids))
            sret_items = svc.list_document_items(sret_id, allowed_types=("SUPPLIER_RETURN",))
            assert len(sret_items) == 3, f"Expected 3 items on Return Order, got {len(sret_items)}"
            assert [it.line_no for it in sret_items] == [10, 20, 30]
            _fname, pdf_bytes = build_supplier_return_pdf(svc, sret_id)
            assert pdf_bytes.startswith(b"%PDF-")
            print(f"✓ Verified: 3-line GR {gr_no_3} consolidated all 3 rejections into single Return Order ({len(pdf_bytes)} bytes PDF)")

            # Clean up temporary test GR/SRET rows
            db.query(QualityInspection).filter(QualityInspection.document_id == gr_doc_3.id).delete()
            sret_obj = db.get(WarehouseDocument, sret_id)
            if sret_obj is not None:
                db.delete(sret_obj)
            gr_obj = db.get(WarehouseDocument, gr_doc_3.id)
            if gr_obj is not None:
                db.delete(gr_obj)
            db.commit()

        # Revert warehouse QI flag back to original state and clean up test docs
        warehouse.is_quality_inspection_enabled = original_qi_state
        if result.supplier_return_document_id is not None:
            db.query(QualityInspection).filter(QualityInspection.document_id == gr_doc_on.id).delete()
            sret_on = db.get(WarehouseDocument, result.supplier_return_document_id)
            if sret_on is not None:
                db.delete(sret_on)
        else:
            db.query(QualityInspection).filter(QualityInspection.document_id == gr_doc_on.id).delete()
        for doc_id in (gr_doc_on.id, gr_doc_off.id):
            doc_obj = db.get(WarehouseDocument, doc_id)
            if doc_obj is not None:
                db.delete(doc_obj)
        db.commit()

        print("\n🎉 ALL WAREHOUSE-WISE QUALITY INSPECTION (ON/OFF) TESTS PASSED! 🎉\n")
    finally:
        db.close()


if __name__ == "__main__":
    run_tests()
