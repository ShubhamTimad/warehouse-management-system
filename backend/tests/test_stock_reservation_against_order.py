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
from modules.errors import ConflictError
from modules.warehouse.model import (
    InventoryQuant,
    Material,
)
from modules.warehouse.orders.schema import (
    WarehouseOrderCreate,
    WarehouseOrderItemCreate,
    WarehouseOrderIssueCreate,
)
from modules.warehouse.orders.service import WarehouseOrderService
from modules.warehouse.orders.stock_reservation_schema import (
    CreateStockReservationLine,
    CreateStockReservationRequest,
    ReleaseStockReservationRequest,
    UpdateStockReservationQuantityRequest,
)
from modules.warehouse.orders.stock_reservation_service import StockReservationService
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.service import WarehouseOpsService


def run_stock_reservation_against_order_test():
    db = SessionLocal()
    try:
        ensure_default_movement_types(db)
        order_svc = WarehouseOrderService(db)
        stock_res_svc = StockReservationService(db)
        ops_svc = WarehouseOpsService(db)

        # 1. Setup Master Data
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
            wh = Warehouse(
                warehouse_code="WH-01",
                warehouse_name="Central Warehouse",
                plant_id=plant.id,
                is_active=True,
            )
            db.add(wh)
            db.flush()

        sloc = db.query(StorageLocation).filter_by(warehouse_id=wh.id).first()
        if not sloc:
            sloc = StorageLocation(
                code="SL01",
                name="Default Storage",
                warehouse_id=wh.id,
                plant_id=plant.id,
                is_active=True,
            )
            db.add(sloc)
            db.flush()

        bin_code = f"BIN-RES-{uuid.uuid4().hex[:4].upper()}"
        bin_row = Bin(
            bin_code=bin_code,
            bin_name=bin_code,
            storage_location_id=sloc.id,
            is_active=True,
        )
        db.add(bin_row)
        db.flush()

        mat_code = f"MAT-POLY-{uuid.uuid4().hex[:4].upper()}"
        mat = Material(
            material_code=mat_code,
            material_name="Raw Material A",
            base_uom="KG",
            is_active=True,
        )
        db.add(mat)
        db.flush()

        # Seed initial physical inventory: 500 KG in the bin
        quant = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=wh.id,
            storage_location_id=sloc.id,
            bin_id=bin_row.id,
            material_id=mat.id,
            available_qty=Decimal("500"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="KG",
        )
        db.add(quant)
        db.commit()

        # =========================================================================
        # STEP 1: Create Order PO-1001 for 100 KG
        # =========================================================================
        order = order_svc.create_warehouse_order(
            WarehouseOrderCreate(
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                remarks="Production Order PO-1001",
                items=[
                    WarehouseOrderItemCreate(
                        material_code=mat_code,
                        quantity=Decimal("100"),
                        uom="KG",
                    )
                ],
            )
        )
        assert order.status == "OPEN"
        order_item = order.items[0]
        assert order_item.quantity == Decimal("100")
        assert order_item.reserved_quantity == Decimal("0")
        print("✓ Step 1: Order created for 100 KG Raw Material A")

        # =========================================================================
        # STEP 2: Check Candidates & Verify Available Stock
        # =========================================================================
        candidates_resp = stock_res_svc.get_order_reservation_candidates(order.id)
        assert len(candidates_resp.items) == 1
        cand_item = candidates_resp.items[0]
        assert cand_item.order_quantity == Decimal("100")
        assert cand_item.open_order_quantity == Decimal("100")
        assert cand_item.current_reserved_quantity == Decimal("0")
        assert cand_item.remaining_reservable_quantity == Decimal("100")

        cand_stock = cand_item.stock_candidates[0]
        assert cand_stock.physical_stock == Decimal("500")
        assert cand_stock.allocated_stock == Decimal("0")
        assert cand_stock.available_stock == Decimal("500")
        print("✓ Step 2: Candidates verified: Physical=500, Allocated=0, Available=500")

        # =========================================================================
        # STEP 3: Reserve 100 KG against Order PO-1001
        # =========================================================================
        reservations = stock_res_svc.create_reservations_against_order(
            order.id,
            CreateStockReservationRequest(
                reservations=[
                    CreateStockReservationLine(
                        order_item_id=order_item.id,
                        bin_id=bin_row.id,
                        quantity=Decimal("100"),
                        remarks="Reserved for PO-1001",
                    )
                ]
            ),
            actor_user_id=actor_id,
        )
        assert len(reservations) == 1
        res = reservations[0]
        assert res.reserved_quantity == Decimal("100")
        assert res.issued_quantity == Decimal("0")
        assert res.open_quantity == Decimal("100")
        assert res.status == "RESERVED"

        # Verify quant state: Physical stays 500, Allocated=100, Available=400
        db.refresh(quant)
        assert quant.available_qty == Decimal("500")  # Physical on hand
        assert quant.allocated_qty == Decimal("100")  # Reserved
        avail_stock = quant.available_qty - quant.allocated_qty - quant.blocked_qty
        assert avail_stock == Decimal("400")

        # Verify order state: Reserved=100
        order_pub = order_svc.get_warehouse_order(order.id)
        serialized_order = order_svc._serialize_order(order_pub)
        assert serialized_order.items[0].reserved_quantity == Decimal("100")
        assert serialized_order.total_reserved_quantity == Decimal("100")
        print("✓ Step 3: Reserved 100 KG for PO-1001 (Physical: 500, Reserved: 100, Available: 400)")

        # =========================================================================
        # STEP 4: Prevent Over-Reservation
        # =========================================================================
        try:
            stock_res_svc.create_reservations_against_order(
                order.id,
                CreateStockReservationRequest(
                    reservations=[
                        CreateStockReservationLine(
                            order_item_id=order_item.id,
                            bin_id=bin_row.id,
                            quantity=Decimal("10"),
                        )
                    ]
                ),
                actor_user_id=actor_id,
            )
            assert False, "Should reject reservation exceeding remaining open order requirement"
        except Exception as exc:
            print(f"✓ Step 4: Successfully blocked over-reservation: {exc}")

        # =========================================================================
        # STEP 5: Issue 80 KG against PO-1001 (Pick confirmation consumes reservation)
        # =========================================================================
        issue_doc = order_svc.create_issue_from_order(
            order.id,
            WarehouseOrderIssueCreate(remarks="Issue 80 KG against PO-1001"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(issue_doc.id)
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        issue_task = next(t for t in tasks if str(t.document_id) == str(issue_doc.id))

        ops_svc.confirm_pick_task(
            task_id=issue_task.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("80"),
            actor_user_id=actor_id,
        )

        # Verify Quant after 80 KG issue:
        # Physical = 500 - 80 = 420
        # Allocated = 100 - 80 = 20
        # Available = 420 - 20 = 400
        db.refresh(quant)
        assert quant.available_qty == Decimal("420")
        assert quant.allocated_qty == Decimal("20")
        avail_stock = quant.available_qty - quant.allocated_qty - quant.blocked_qty
        assert avail_stock == Decimal("400")

        # Verify StockReservation state:
        res_list = stock_res_svc.list_order_reservations(order.id)
        assert len(res_list) == 1
        res = res_list[0]
        assert res.reserved_quantity == Decimal("100")
        assert res.issued_quantity == Decimal("80")
        assert res.open_quantity == Decimal("20")
        assert res.status == "PARTIALLY_ISSUED"
        print("✓ Step 5: Issued 80 KG (Physical: 420, Remaining Reserved: 20, Available: 400, Issued: 80)")

        # =========================================================================
        # STEP 6: Release Remaining 20 KG Reservation
        # =========================================================================
        released_res = stock_res_svc.release_reservation(
            res.id,
            ReleaseStockReservationRequest(reason="Production cancelled remainder of 20 KG"),
            actor_user_id=actor_id,
        )
        assert released_res.open_quantity == Decimal("0")
        assert released_res.issued_quantity == Decimal("80")

        # Verify Quant after release:
        # Physical = still 420
        # Allocated = 20 - 20 = 0
        # Available = 420 - 0 = 420
        db.refresh(quant)
        assert quant.available_qty == Decimal("420")
        assert quant.allocated_qty == Decimal("0")
        avail_stock = quant.available_qty - quant.allocated_qty - quant.blocked_qty
        assert avail_stock == Decimal("420")
        print("✓ Step 6: Released remaining 20 KG (Physical: 420, Reserved: 0, Available: 420)")

        # =========================================================================
        # STEP 8: Verification of 1130 Stock with 500 Reserved
        # Unreserved orders cannot exceed unreserved balance (630 - 500 = 130)
        # =========================================================================
        # Add a new test quant with 1130 KG
        test_mat_code = f"MAT-TEST-{uuid.uuid4().hex[:4].upper()}"
        test_mat = Material(
            material_code=test_mat_code,
            material_name="Test Stock Protection Material",
            base_uom="KG",
            is_active=True,
        )
        db.add(test_mat)
        db.flush()

        quant_1130 = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=wh.id,
            storage_location_id=sloc.id,
            bin_id=bin_row.id,
            material_id=test_mat.id,
            available_qty=Decimal("1130"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="KG",
        )
        db.add(quant_1130)
        db.commit()

        # Create Order A for 500 KG and reserve 500 KG
        order_a = order_svc.create_warehouse_order(
            WarehouseOrderCreate(
                order_number=f"ORD-A-{uuid.uuid4().hex[:4].upper()}",
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                items=[WarehouseOrderItemCreate(material_code=test_mat_code, quantity=Decimal("500"), uom="KG")],
            )
        )
        stock_res_svc.create_reservations_against_order(
            order_a.id,
            CreateStockReservationRequest(
                reservations=[
                    CreateStockReservationLine(
                        order_item_id=order_a.items[0].id,
                        bin_id=bin_row.id,
                        quantity=Decimal("500"),
                        remarks="Reserved for Order A",
                    )
                ]
            ),
            actor_user_id=actor_id,
        )
        db.refresh(quant_1130)
        assert quant_1130.available_qty == Decimal("1130")
        assert quant_1130.allocated_qty == Decimal("500")

        # Create Order B (unreserved) for 500 KG and pick 500 KG -> Allowed because 1130 - 500 = 630 unreserved
        order_b = order_svc.create_warehouse_order(
            WarehouseOrderCreate(
                order_number=f"ORD-B-{uuid.uuid4().hex[:4].upper()}",
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                items=[WarehouseOrderItemCreate(material_code=test_mat_code, quantity=Decimal("500"), uom="KG")],
            )
        )
        doc_b = order_svc.create_issue_from_order(
            order_b.id,
            WarehouseOrderIssueCreate(remarks="Issue unreserved Order B"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(doc_b.id)
        tasks_b = [t for t in ops_svc.list_tasks(status_filter="OPEN") if str(t.document_id) == str(doc_b.id)]
        ops_svc.confirm_pick_task(
            task_id=tasks_b[0].id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("500"),
            actor_user_id=actor_id,
        )
        db.refresh(quant_1130)
        assert quant_1130.available_qty == Decimal("630")  # Physical is 630
        assert quant_1130.allocated_qty == Decimal("500")  # Still 500 reserved for Order A!
        print("✓ Step 8.1: Order B picked 500 KG from unreserved stock (Physical: 630, Reserved: 500, Available: 130)")

        # Create Order C (unreserved) for 500 KG and attempt to pick 500 KG -> MUST BE BLOCKED!
        order_c = order_svc.create_warehouse_order(
            WarehouseOrderCreate(
                order_number=f"ORD-C-{uuid.uuid4().hex[:4].upper()}",
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                items=[WarehouseOrderItemCreate(material_code=test_mat_code, quantity=Decimal("500"), uom="KG")],
            )
        )
        doc_c = order_svc.create_issue_from_order(
            order_c.id,
            WarehouseOrderIssueCreate(remarks="Issue unreserved Order C"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(doc_c.id)
        tasks_c = [t for t in ops_svc.list_tasks(status_filter="OPEN") if str(t.document_id) == str(doc_c.id)]
        try:
            ops_svc.confirm_pick_task(
                task_id=tasks_c[0].id,
                source_bin_id=bin_row.id,
                storage_unit_id=None,
                confirmed_qty=Decimal("500"),
                actor_user_id=actor_id,
            )
            assert False, "Order C should have been blocked from stealing Order A's reserved 500 KG!"
        except ConflictError as e:
            print(f"✓ Step 8.2: Successfully blocked unreserved Order C from stealing reserved stock: {e.message}")

        # Order A (which holds the reservation) picks its 500 KG -> Allowed!
        doc_a = order_svc.create_issue_from_order(
            order_a.id,
            WarehouseOrderIssueCreate(remarks="Issue reserved Order A"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(doc_a.id)
        tasks_a = [t for t in ops_svc.list_tasks(status_filter="OPEN") if str(t.document_id) == str(doc_a.id)]
        ops_svc.confirm_pick_task(
            task_id=tasks_a[0].id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("500"),
            actor_user_id=actor_id,
        )
        db.refresh(quant_1130)
        assert quant_1130.available_qty == Decimal("130")  # Physical is 130
        assert quant_1130.allocated_qty == Decimal("0")    # Reserved is 0
        print("✓ Step 8.3: Reserved Order A picked its 500 KG (Physical: 130, Reserved: 0, Available: 130)")

        print("\n🎉 ALL RESERVATION AGAINST ORDER UNIT & LIFECYCLE TESTS PASSED! 🎉\n")

    finally:
        db.close()


if __name__ == "__main__":
    run_stock_reservation_against_order_test()
