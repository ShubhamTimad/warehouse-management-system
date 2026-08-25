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
    Material,
)
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.orders.schema import (
    WarehouseOrderCreate,
    WarehouseOrderItemCreate,
    WarehouseOrderIssueCreate,
    WarehouseOrderReturnCreate,
    WarehouseOrderReturnLineCreate,
    WarehouseOrderReturnConfirm,
)
from modules.warehouse.orders.service import WarehouseOrderService
from modules.warehouse.reservations.schema import (
    WarehouseReservationCreate,
    WarehouseReservationItemCreate,
    WarehouseReservationIssueCreate,
    WarehouseReservationReturnCreate,
    WarehouseReservationReturnLineCreate,
    WarehouseReservationReturnConfirm,
)
from modules.warehouse.reservations.service import WarehouseReservationService
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.service import WarehouseOpsService


def run_order_return_reissue_test():
    db = SessionLocal()
    try:
        ensure_default_movement_types(db)
        order_svc = WarehouseOrderService(db)
        res_svc = WarehouseReservationService(db)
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
            wh = Warehouse(warehouse_code="WH-01", warehouse_name="Central Warehouse", plant_id=plant.id, is_active=True)
            db.add(wh)
            db.flush()

        sloc = db.query(StorageLocation).filter_by(warehouse_id=wh.id).first()
        if not sloc:
            sloc = StorageLocation(code="SL01", name="Default Storage", warehouse_id=wh.id, plant_id=plant.id, is_active=True)
            db.add(sloc)
            db.flush()

        bin_code = f"BIN-ORD-{uuid.uuid4().hex[:4].upper()}"
        bin_row = Bin(
            bin_code=bin_code,
            bin_name=bin_code,
            storage_location_id=sloc.id,
            is_active=True,
        )
        db.add(bin_row)
        db.flush()

        mat_code = f"MAT-TEST-{uuid.uuid4().hex[:4].upper()}"
        mat = Material(material_code=mat_code, material_name="Test Polymer", base_uom="KG", is_active=True)
        db.add(mat)
        db.flush()

        # Seed initial system stock: 100 KG in the bin
        quant = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=wh.id,
            storage_location_id=sloc.id,
            bin_id=bin_row.id,
            material_id=mat.id,
            available_qty=Decimal("100"),
            uom="KG",
        )
        db.add(quant)
        db.commit()

        # ==========================================
        # STEP 1: Create Order for 10 KG
        # ==========================================
        order = order_svc.create_warehouse_order(
            WarehouseOrderCreate(
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                remarks="Return & Reissue Lifecycle Test",
                items=[
                    WarehouseOrderItemCreate(
                        material_code=mat_code,
                        quantity=Decimal("10"),
                        uom="KG",
                    )
                ],
            )
        )
        assert order.status == "OPEN"
        item = order.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("0")
        assert item.returned_quantity == Decimal("0")
        assert item.net_issued_quantity == Decimal("0")
        assert item.open_quantity == Decimal("10")
        assert item.available_for_reissue_quantity == Decimal("0")
        print("✓ Step 1: Order created with 10 KG (Open: 10, Net Issued: 0, Returned: 0)")

        # ==========================================
        # STEP 2: Issue 10 KG
        # ==========================================
        issue_doc = order_svc.create_issue_from_order(
            order.id,
            WarehouseOrderIssueCreate(remarks="Initial 10 KG Issue"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(issue_doc.id)
        # Confirm picking task
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        issue_task = next(t for t in tasks if str(t.document_id) == str(issue_doc.id))
        ops_svc.confirm_pick_task(
            task_id=issue_task.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("10"),
            actor_user_id=actor_id,
        )

        order = order_svc.get_warehouse_order(order.id)
        order_pub = order_svc._serialize_order(order)
        item = order_pub.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("10")
        assert item.returned_quantity == Decimal("0")
        assert item.net_issued_quantity == Decimal("10")
        assert item.open_quantity == Decimal("0")
        assert item.available_for_reissue_quantity == Decimal("0")
        assert order_pub.status == "CLOSED"
        print("✓ Step 2: Issued 10 KG (Gross Issued: 10, Net Issued: 10, Returned: 0, Open: 0, Status: CLOSED)")

        # ==========================================
        # STEP 3: Return 4 KG
        # ==========================================
        return_doc = order_svc.create_return_from_order(
            order.id,
            WarehouseOrderReturnCreate(
                to_bin_code=bin_code,
                remarks="Return 4 KG damaged goods",
                items=[
                    WarehouseOrderReturnLineCreate(
                        order_item_id=item.id,
                        quantity=Decimal("4"),
                        to_bin_code=bin_code,
                    )
                ],
            ),
            actor_user_id=actor_id,
        )
        return_items = ops_svc.list_document_items(return_doc.id, allowed_types=("RETURN_ORDER",))
        order_svc.confirm_return_from_order(
            order.id,
            return_doc.id,
            WarehouseOrderReturnConfirm(item_ids=[return_items[0].id]),
            actor_user_id=actor_id,
        )

        order = order_svc.get_warehouse_order(order.id)
        order_pub = order_svc._serialize_order(order)
        item = order_pub.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("10")
        assert item.returned_quantity == Decimal("4")
        assert item.net_issued_quantity == Decimal("6")
        assert item.open_quantity == Decimal("4")
        assert item.available_for_reissue_quantity == Decimal("4")
        assert order_pub.status == "PARTIAL"
        print("✓ Step 3: Returned 4 KG (Gross: 10, Returned: 4, Net Issued: 6, Open/Re-issueable: 4)")

        # ==========================================
        # STEP 4: Re-issue 4 KG (Full Re-issue of returned 4 KG)
        # ==========================================
        reissue_doc = order_svc.create_issue_from_order(
            order.id,
            WarehouseOrderIssueCreate(remarks="Re-issue 4 KG"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(reissue_doc.id)
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        reissue_task = next(t for t in tasks if str(t.document_id) == str(reissue_doc.id))
        ops_svc.confirm_pick_task(
            task_id=reissue_task.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("4"),
            actor_user_id=actor_id,
        )

        order = order_svc.get_warehouse_order(order.id)
        order_pub = order_svc._serialize_order(order)
        item = order_pub.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("14")  # 10 + 4
        assert item.returned_quantity == Decimal("4")
        assert item.net_issued_quantity == Decimal("10")  # 14 - 4
        assert item.open_quantity == Decimal("0")  # 10 - 10
        assert item.available_for_reissue_quantity == Decimal("0")
        assert order_pub.status == "CLOSED"
        print("✓ Step 4: Re-issued 4 KG (Gross: 14, Returned: 4, Net Issued: 10, Open: 0, Status: CLOSED)")

        # ==========================================
        # STEP 5: Return 1 KG (Order re-opens)
        # ==========================================
        return_doc2 = order_svc.create_return_from_order(
            order.id,
            WarehouseOrderReturnCreate(
                to_bin_code=bin_code,
                remarks="Return 1 KG",
                items=[
                    WarehouseOrderReturnLineCreate(
                        order_item_id=item.id,
                        quantity=Decimal("1"),
                        to_bin_code=bin_code,
                    )
                ],
            ),
            actor_user_id=actor_id,
        )
        return_items2 = ops_svc.list_document_items(return_doc2.id, allowed_types=("RETURN_ORDER",))
        order_svc.confirm_return_from_order(
            order.id,
            return_doc2.id,
            WarehouseOrderReturnConfirm(item_ids=[return_items2[0].id]),
            actor_user_id=actor_id,
        )

        order = order_svc.get_warehouse_order(order.id)
        order_pub = order_svc._serialize_order(order)
        item = order_pub.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("14")
        assert item.returned_quantity == Decimal("5")  # 4 + 1
        assert item.net_issued_quantity == Decimal("9")  # 14 - 5
        assert item.open_quantity == Decimal("1")  # 10 - 9
        assert item.available_for_reissue_quantity == Decimal("1")
        assert order_pub.status == "PARTIAL"
        print("✓ Step 5: Returned 1 KG (Gross: 14, Returned: 5, Net Issued: 9, Open/Re-issueable: 1, Status: PARTIAL)")

        # ==========================================
        # STEP 6: Re-issue remaining 1 KG
        # ==========================================
        reissue_doc2 = order_svc.create_issue_from_order(
            order.id,
            WarehouseOrderIssueCreate(remarks="Re-issue 1 KG"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(reissue_doc2.id)
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        reissue_task2 = next(t for t in tasks if str(t.document_id) == str(reissue_doc2.id))
        ops_svc.confirm_pick_task(
            task_id=reissue_task2.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("1"),
            actor_user_id=actor_id,
        )

        order = order_svc.get_warehouse_order(order.id)
        order_pub = order_svc._serialize_order(order)
        item = order_pub.items[0]
        assert item.quantity == Decimal("10")
        assert item.issued_quantity == Decimal("15")  # 14 + 1
        assert item.returned_quantity == Decimal("5")
        assert item.net_issued_quantity == Decimal("10")  # 15 - 5
        assert item.open_quantity == Decimal("0")  # 10 - 10
        assert item.available_for_reissue_quantity == Decimal("0")
        assert order_pub.status == "CLOSED"
        print("✓ Step 6: Re-issued 1 KG (Gross: 15, Returned: 5, Net Issued: 10, Open: 0, Status: CLOSED)")

        # ==========================================
        # STEP 7: Attempting to issue again when Open is 0 MUST FAIL
        # ==========================================
        try:
            order_svc.create_issue_from_order(
                order.id,
                WarehouseOrderIssueCreate(remarks="Invalid extra issue attempt"),
                actor_user_id=actor_id,
            )
            assert False, "Should not allow creating issue for closed order with 0 open qty"
        except ValueError as exc:
            print(f"✓ Step 7: Successfully blocked duplicate/extra re-issuance: {exc}")

        # ==========================================
        # STEP 8: RESERVATION RETURN & RE-ISSUE TEST
        # ==========================================
        res = res_svc.create_warehouse_reservation(
            WarehouseReservationCreate(
                plant_code=plant.code,
                warehouse_code=wh.warehouse_code,
                process_type="ISSUE",
                remarks="Reservation Return & Reissue Lifecycle Test",
                items=[
                    WarehouseReservationItemCreate(
                        material_code=mat_code,
                        quantity=Decimal("20"),
                        uom="KG",
                    )
                ],
            )
        )
        assert res.status == "OPEN"
        res_item = res.items[0]
        assert res_item.quantity == Decimal("20")
        assert res_item.net_issued_quantity == Decimal("0")
        assert res_item.open_quantity == Decimal("20")

        # Initial Issue of 20 KG
        res_issue_doc = res_svc.create_issue_from_reservation(
            res.id,
            WarehouseReservationIssueCreate(remarks="Initial 20 KG Reservation Issue"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(res_issue_doc.id)
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        res_task = next(t for t in tasks if str(t.document_id) == str(res_issue_doc.id))
        ops_svc.confirm_pick_task(
            task_id=res_task.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("20"),
            actor_user_id=actor_id,
        )

        res = res_svc.get_warehouse_reservation(res.id)
        res_pub = res_svc._serialize_reservation(res)
        res_item = res_pub.items[0]
        assert res_item.issued_quantity == Decimal("20")
        assert res_item.returned_quantity == Decimal("0")
        assert res_item.net_issued_quantity == Decimal("20")
        assert res_item.open_quantity == Decimal("0")
        assert res_pub.status == "CLOSED"
        print("✓ Step 8.1: Reservation issued 20 KG (Gross: 20, Net: 20, Open: 0, Status: CLOSED)")

        # Return 5 KG against Reservation
        res_return_doc = res_svc.create_return_from_reservation(
            res.id,
            WarehouseReservationReturnCreate(
                to_bin_code=bin_code,
                remarks="Return 5 KG to reservation",
                items=[
                    WarehouseReservationReturnLineCreate(
                        reservation_item_id=res_item.id,
                        quantity=Decimal("5"),
                        to_bin_code=bin_code,
                    )
                ],
            ),
            actor_user_id=actor_id,
        )
        res_return_items = ops_svc.list_document_items(res_return_doc.id, allowed_types=("RETURN_RESERVATION",))
        res_svc.confirm_return_from_reservation(
            res.id,
            res_return_doc.id,
            WarehouseReservationReturnConfirm(item_ids=[res_return_items[0].id]),
            actor_user_id=actor_id,
        )

        res = res_svc.get_warehouse_reservation(res.id)
        res_pub = res_svc._serialize_reservation(res)
        res_item = res_pub.items[0]
        assert res_item.issued_quantity == Decimal("20")
        assert res_item.returned_quantity == Decimal("5")
        assert res_item.net_issued_quantity == Decimal("15")
        assert res_item.open_quantity == Decimal("5")
        assert res_item.available_for_reissue_quantity == Decimal("5")
        assert res_pub.status == "PARTIAL"
        print("✓ Step 8.2: Reservation returned 5 KG (Gross: 20, Returned: 5, Net: 15, Open/Re-issueable: 5, Status: PARTIAL)")

        # Re-issue 5 KG to Reservation
        res_reissue_doc = res_svc.create_issue_from_reservation(
            res.id,
            WarehouseReservationIssueCreate(remarks="Re-issue 5 KG to reservation"),
            actor_user_id=actor_id,
        )
        ops_svc.create_issue_tasks(res_reissue_doc.id)
        tasks = ops_svc.list_tasks(status_filter="OPEN")
        res_reissue_task = next(t for t in tasks if str(t.document_id) == str(res_reissue_doc.id))
        ops_svc.confirm_pick_task(
            task_id=res_reissue_task.id,
            source_bin_id=bin_row.id,
            storage_unit_id=None,
            confirmed_qty=Decimal("5"),
            actor_user_id=actor_id,
        )

        res = res_svc.get_warehouse_reservation(res.id)
        res_pub = res_svc._serialize_reservation(res)
        res_item = res_pub.items[0]
        assert res_item.issued_quantity == Decimal("25")  # 20 + 5
        assert res_item.returned_quantity == Decimal("5")
        assert res_item.net_issued_quantity == Decimal("20")  # 25 - 5
        assert res_item.open_quantity == Decimal("0")  # 20 - 20
        assert res_item.available_for_reissue_quantity == Decimal("0")
        assert res_pub.status == "CLOSED"
        print("✓ Step 8.3: Reservation re-issued 5 KG (Gross: 25, Returned: 5, Net: 20, Open: 0, Status: CLOSED)")

        print("\n🎉 ALL ORDER & RESERVATION RETURN/RE-ISSUE TESTS PASSED! 🎉\n")

    finally:
        db.close()


if __name__ == "__main__":
    run_order_return_reissue_test()

