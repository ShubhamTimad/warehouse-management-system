import sys
import uuid
from decimal import Decimal
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from db.session import SessionLocal
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
)
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.schema import (
    PhysicalInventoryApproveRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryItemCountEntry,
    PhysicalInventoryRecountCompleteBinRequest,
    PhysicalInventoryRecountSaveRequest,
    PhysicalInventoryRejectRequest,
    PhysicalInventorySaveCountsRequest,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService


def run_acceptance_test():
    db = SessionLocal()
    try:
        ensure_default_movement_types(db)
        svc = WarehouseOpsService(db)

        # 1. Setup Plant, Warehouse, Storage Location, Bin, User, and Materials
        user = db.query(User).filter_by(is_superuser=True).first()
        if not user:
            user = db.query(User).first()
        assert user is not None, "A user must exist in DB for testing"
        actor_id = user.id

        plant = db.query(OrgUnit).filter_by(type="PLANT").first()
        if not plant:
            plant = OrgUnit(code="PL01", name="Main Plant", type="PLANT")
            db.add(plant)
            db.flush()

        wh = db.query(Warehouse).filter_by(plant_id=plant.id).first()
        if not wh:
            wh = Warehouse(warehouse_code="WH-01", warehouse_name="Central Warehouse", plant_id=plant.id, is_active=True)
            db.add(wh)
            db.flush()

        sloc = db.query(StorageLocation).filter_by(warehouse_id=wh.id).first()
        if not sloc:
            sloc = StorageLocation(code="SL01", name="Default Storage", warehouse_id=wh.id, plant_id=plant.id, is_active=True)
            db.add(sloc)
            db.flush()

        bin_code = f"BIN-A-01-02-{uuid.uuid4().hex[:4].upper()}"
        bin_row = Bin(
            bin_code=bin_code,
            bin_name=bin_code,
            storage_location_id=sloc.id,
            is_active=True,
        )
        db.add(bin_row)
        db.flush()

        # Create Materials: MAT-001, MAT-002, MAT-003
        mat1_code = f"MAT-001-{uuid.uuid4().hex[:4].upper()}"
        mat2_code = f"MAT-002-{uuid.uuid4().hex[:4].upper()}"
        mat3_code = f"MAT-003-{uuid.uuid4().hex[:4].upper()}"

        mat1 = Material(material_code=mat1_code, material_name="Component Alpha", base_uom="EA", is_active=True)
        mat2 = Material(material_code=mat2_code, material_name="Component Beta", base_uom="EA", is_active=True)
        mat3 = Material(material_code=mat3_code, material_name="Component Gamma", base_uom="EA", is_active=True)
        db.add_all([mat1, mat2, mat3])
        db.flush()

        # Seed initial system stock: MAT-001 = 100, MAT-002 = 50, MAT-003 = 75 in the bin
        q1 = InventoryQuant(plant_id=plant.id, warehouse_id=wh.id, storage_location_id=sloc.id, bin_id=bin_row.id, material_id=mat1.id, available_qty=Decimal("100"), uom="EA")
        q2 = InventoryQuant(plant_id=plant.id, warehouse_id=wh.id, storage_location_id=sloc.id, bin_id=bin_row.id, material_id=mat2.id, available_qty=Decimal("50"), uom="EA")
        q3 = InventoryQuant(plant_id=plant.id, warehouse_id=wh.id, storage_location_id=sloc.id, bin_id=bin_row.id, material_id=mat3.id, available_qty=Decimal("75"), uom="EA")
        db.add_all([q1, q2, q3])
        db.commit()

        print(f"✓ Initial setup complete: 3 materials seeded in bin {bin_code}")

        # 2. Create Physical Inventory Document with bin filter
        create_req = PhysicalInventoryDocumentCreateRequest(
            plant_id=plant.id,
            warehouse_id=wh.id,
            bin_ids=[bin_row.id],
            remarks="Physical inventory acceptance test",
        )
        doc = svc.create_physical_inventory_document(create_req, actor_user_id=actor_id)
        assert doc.status == "DRAFT", f"Expected DRAFT status, got {doc.status}"
        assert doc.item_count == 3, f"Expected 3 items, got {doc.item_count}"
        print(f"✓ Created Physical Inventory doc {doc.pi_no} in status DRAFT with 3 items")

        # 3. Start Counting
        doc = svc.start_counting_physical_inventory(doc.id, actor_user_id=actor_id)
        assert doc.status == "COUNTING", f"Expected COUNTING status, got {doc.status}"
        print(f"✓ Started counting, status transitioned to COUNTING")

        # Verify items snapshot
        items = svc.list_physical_inventory_document_items(doc.id)
        item_by_code = {item.material_code: item for item in items}
        assert item_by_code[mat1_code].system_quantity == Decimal("100")
        assert item_by_code[mat2_code].system_quantity == Decimal("50")
        assert item_by_code[mat3_code].system_quantity == Decimal("75")
        print("✓ Verified snapshot system quantities: MAT-001=100, MAT-002=50, MAT-003=75")

        # 4. Save First Physical Counts:
        # MAT-001 = 98 (Diff -2)
        # MAT-002 = 50 (Diff 0)
        # MAT-003 = 80 (Diff +5)
        counts_payload = PhysicalInventorySaveCountsRequest(
            items=[
                PhysicalInventoryItemCountEntry(item_id=item_by_code[mat1_code].id, first_physical_quantity=Decimal("98")),
                PhysicalInventoryItemCountEntry(item_id=item_by_code[mat2_code].id, first_physical_quantity=Decimal("50")),
                PhysicalInventoryItemCountEntry(item_id=item_by_code[mat3_code].id, first_physical_quantity=Decimal("80")),
            ]
        )
        doc = svc.save_physical_inventory_counts(doc.id, counts_payload, actor_user_id=actor_id)
        assert doc.status == "RECOUNT_REQUIRED", f"Expected RECOUNT_REQUIRED, got {doc.status}"
        assert doc.difference_item_count == 2, f"Expected 2 differences, got {doc.difference_item_count}"
        assert doc.recount_required_item_count == 2, f"Expected 2 recount required, got {doc.recount_required_item_count}"
        print(f"✓ First counts saved: differences detected (-2 on MAT-001, +5 on MAT-003), status is RECOUNT_REQUIRED")

        # 5. Bin-First Recount Workflow
        # Operator scans bin
        bin_scan_resp = svc.recount_scan_bin(doc.id, bin_code)
        assert bin_scan_resp.bin_code == bin_code
        assert bin_scan_resp.total_recount_items == 2
        print(f"✓ Bin scan {bin_code} returned 2 materials requiring recount")

        # Try to complete bin before recount -> MUST FAIL
        try:
            svc.complete_physical_inventory_bin_recount(doc.id, PhysicalInventoryRecountCompleteBinRequest(bin_id=bin_row.id))
            assert False, "Should not allow completing bin recount before materials are recounted"
        except InvalidWarehouseOperationError as exc:
            print(f"✓ Successfully blocked premature bin completion: {exc}")

        # Scan Material 1 inside bin
        mat1_scan = svc.recount_scan_material(doc.id, bin_id=bin_row.id, material_code_or_barcode=mat1_code)
        assert mat1_scan.material_code == mat1_code

        # Enter recount for MAT-001: 99
        mat1_recount = svc.save_physical_inventory_recount(
            doc.id,
            PhysicalInventoryRecountSaveRequest(item_id=mat1_scan.id, recount_quantity=Decimal("99"), remarks="Double checked Alpha shelf"),
            actor_user_id=actor_id,
        )
        assert mat1_recount.final_physical_quantity == Decimal("99")
        assert mat1_recount.difference == Decimal("-1")
        assert mat1_recount.recount_status == "COMPLETED"
        print(f"✓ Recount saved for MAT-001: 99 (Final diff: -1)")

        # Scan Material 3 inside bin & enter recount: 80
        mat3_scan = svc.recount_scan_material(doc.id, bin_id=bin_row.id, material_code_or_barcode=mat3_code)
        mat3_recount = svc.save_physical_inventory_recount(
            doc.id,
            PhysicalInventoryRecountSaveRequest(item_id=mat3_scan.id, recount_quantity=Decimal("80"), remarks="Confirmed extra items found"),
            actor_user_id=actor_id,
        )
        assert mat3_recount.final_physical_quantity == Decimal("80")
        assert mat3_recount.difference == Decimal("5")
        assert mat3_recount.recount_status == "COMPLETED"
        print(f"✓ Recount saved for MAT-003: 80 (Final diff: +5)")

        # Now complete bin recount
        doc = svc.complete_physical_inventory_bin_recount(doc.id, PhysicalInventoryRecountCompleteBinRequest(bin_id=bin_row.id))
        assert doc.status == "PENDING_APPROVAL", f"Expected PENDING_APPROVAL, got {doc.status}"
        print(f"✓ Completed bin recount. Document transitioned to PENDING_APPROVAL")

        # 6. Test Supervisor Rejection (requires reason)
        try:
            svc.reject_physical_inventory(doc.id, PhysicalInventoryRejectRequest(rejection_reason=""), actor_user_id=actor_id)
            assert False, "Should reject empty rejection reason"
        except Exception:
            print("✓ Empty rejection reason successfully blocked")

        # 7. Supervisor Approval
        doc = svc.approve_physical_inventory(doc.id, PhysicalInventoryApproveRequest(remarks="Approved after recount inspection"), actor_user_id=actor_id)
        assert doc.status == "APPROVED"
        assert doc.approved_by_user_id == actor_id
        print("✓ Supervisor approved physical inventory")

        # 8. Simulate an intermediate live stock movement before posting to verify DELTA ADJUSTMENT rule:
        # Suppose 10 units of MAT-001 were issued in the meantime (live available drops to 90 from 100)
        live_q1 = db.query(InventoryQuant).filter_by(id=q1.id).first()
        live_q1.available_qty = Decimal("90")
        db.commit()

        # 9. Post Stock Adjustment
        doc = svc.post_physical_inventory_stock_adjustment(doc.id, actor_user_id=actor_id)
        assert doc.status == "COMPLETED"
        assert doc.posted_by_user_id == actor_id
        print("✓ Stock adjustments posted, document status is COMPLETED")

        # 10. Verify Live Inventory & Inventory Transactions
        db.refresh(live_q1)
        live_q2 = db.query(InventoryQuant).filter_by(id=q2.id).first()
        live_q3 = db.query(InventoryQuant).filter_by(id=q3.id).first()

        # MAT-001 had difference -1: live available should be 90 + (-1) = 89 (NOT blindly set to 99!)
        assert live_q1.available_qty == Decimal("89"), f"Expected MAT-001 live qty 89, got {live_q1.available_qty}"
        # MAT-002 had difference 0: live available unchanged at 50
        assert live_q2.available_qty == Decimal("50"), f"Expected MAT-002 live qty 50, got {live_q2.available_qty}"
        # MAT-003 had difference +5: live available should be 75 + 5 = 80
        assert live_q3.available_qty == Decimal("80"), f"Expected MAT-003 live qty 80, got {live_q3.available_qty}"

        print(f"✓ DELTA ADJUSTMENT verified on live stock: MAT-001=89 (from 90 - 1), MAT-002=50, MAT-003=80")

        # Verify Inventory Transactions created
        txs = db.query(InventoryTransaction).filter_by(reference_document_no=doc.pi_no).all()
        assert len(txs) == 2, f"Expected 2 adjustment transactions (+5 and -1), got {len(txs)}"
        tx_mat_ids = {t.material_id: t for t in txs}
        assert tx_mat_ids[mat1.id].quantity == Decimal("1")
        assert tx_mat_ids[mat1.id].from_bin_id == bin_row.id
        assert tx_mat_ids[mat3.id].quantity == Decimal("5")
        assert tx_mat_ids[mat3.id].to_bin_id == bin_row.id
        print(f"✓ Verified 2 InventoryTransaction records for +5 gain and -1 loss")

        print("\n🎉 ALL ACCEPTANCE TESTS PASSED SUCCESSFULLY! 🎉")

    finally:
        # Clean up test created entities so DB is not polluted
        try:
            if 'doc' in locals() and doc:
                db.query(PhysicalInventoryItem).filter_by(document_id=doc.id).delete(synchronize_session=False)
                db.query(InventoryTransaction).filter_by(reference_document_no=doc.pi_no).delete(synchronize_session=False)
                db.query(PhysicalInventoryDocument).filter_by(id=doc.id).delete(synchronize_session=False)
            if 'bin_row' in locals() and bin_row:
                db.query(InventoryQuant).filter_by(bin_id=bin_row.id).delete(synchronize_session=False)
                db.query(Bin).filter_by(id=bin_row.id).delete(synchronize_session=False)
            for m in [locals().get('mat1'), locals().get('mat2'), locals().get('mat3')]:
                if m:
                    db.query(Material).filter_by(id=m.id).delete(synchronize_session=False)
            db.commit()
        except Exception:
            db.rollback()
        finally:
            db.close()


if __name__ == "__main__":
    run_acceptance_test()
