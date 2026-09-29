import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from fastapi import HTTPException
from fastapi.testclient import TestClient

# Add backend to path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from db.session import SessionLocal
from app.main import app
from core.security import create_access_token, hash_password
from core.permissions import get_user_permitted_warehouse_ids, validate_user_warehouse_access
from modules.platform.auth.service import AuthService
from modules.platform.org_units.model import OrgUnit
from modules.platform.permissions.model import Permission
from modules.platform.roles.model import Role
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.platform.storage_location.model import StorageLocation
from modules.platform.bin.model import Bin
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    Supplier,
    WarehouseDocument,
    WarehouseLabel,
    WarehouseTask,
)
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.orders.schema import WarehouseOrderCreate, WarehouseOrderItemCreate
from modules.warehouse.orders.service import WarehouseOrderService
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.warehouse.service import WarehouseOpsService


def setup_test_users_and_warehouses():
    db = SessionLocal()
    try:
        ensure_default_movement_types(db)

        # 1. Setup Plant
        plant = db.query(OrgUnit).filter_by(code="PL_TEST").first()
        if not plant:
            plant = OrgUnit(code="PL_TEST", name="Test Plant", type="PLANT")
            db.add(plant)
            db.flush()

        # 2. Setup Warehouses WH-TEST-1 and WH-TEST-2
        wh1 = db.query(Warehouse).filter_by(warehouse_code="WH-TEST-1").first()
        if not wh1:
            wh1 = Warehouse(warehouse_code="WH-TEST-1", warehouse_name="Test Warehouse 1", plant_id=plant.id, is_active=True)
            db.add(wh1)
            db.flush()

        wh2 = db.query(Warehouse).filter_by(warehouse_code="WH-TEST-2").first()
        if not wh2:
            wh2 = Warehouse(warehouse_code="WH-TEST-2", warehouse_name="Test Warehouse 2", plant_id=plant.id, is_active=True)
            db.add(wh2)
            db.flush()

        # Storage locations and bins for both warehouses
        for wh in (wh1, wh2):
            sloc = db.query(StorageLocation).filter_by(warehouse_id=wh.id, storage_location_code=f"SL_{wh.warehouse_code}").first()
            if not sloc:
                sloc = StorageLocation(storage_location_code=f"SL_{wh.warehouse_code}", storage_location_name=f"Storage {wh.warehouse_code}", warehouse_id=wh.id, is_active=True)
                db.add(sloc)
                db.flush()
            bin_obj = db.query(Bin).filter_by(storage_location_id=sloc.id, bin_code=f"BIN_{wh.warehouse_code}").first()
            if not bin_obj:
                bin_obj = Bin(bin_code=f"BIN_{wh.warehouse_code}", bin_name=f"Bin {wh.warehouse_code}", storage_location_id=sloc.id, is_active=True)
                db.add(bin_obj)
                db.flush()

            # Create second bin in same SL for bin-to-bin transfers
            bin_obj2 = db.query(Bin).filter_by(storage_location_id=sloc.id, bin_code=f"BIN2_{wh.warehouse_code}").first()
            if not bin_obj2:
                bin_obj2 = Bin(bin_code=f"BIN2_{wh.warehouse_code}", bin_name=f"Bin 2 {wh.warehouse_code}", storage_location_id=sloc.id, is_active=True)
                db.add(bin_obj2)
                db.flush()

            # Create second SL for SL-to-SL transfers
            sloc2 = db.query(StorageLocation).filter_by(warehouse_id=wh.id, storage_location_code=f"SL2_{wh.warehouse_code}").first()
            if not sloc2:
                sloc2 = StorageLocation(storage_location_code=f"SL2_{wh.warehouse_code}", storage_location_name=f"Storage 2 {wh.warehouse_code}", warehouse_id=wh.id, is_active=True)
                db.add(sloc2)
                db.flush()
            bin_obj3 = db.query(Bin).filter_by(storage_location_id=sloc2.id, bin_code=f"BIN3_{wh.warehouse_code}").first()
            if not bin_obj3:
                bin_obj3 = Bin(bin_code=f"BIN3_{wh.warehouse_code}", bin_name=f"Bin 3 {wh.warehouse_code}", storage_location_id=sloc2.id, is_active=True)
                db.add(bin_obj3)
                db.flush()

        # 3. Ensure necessary permissions exist
        perms = [
            "warehouse_ops.tasks.view",
            "warehouse_ops.tasks.confirm",
            "warehouse_ops.inventory.view",
            "warehouse_ops.tasks.scan",
            "warehouse_ops.labels.view",
            "warehouse_ops.labels.print",
        ]
        perm_objs = []
        for pcode in perms:
            perm = db.query(Permission).filter_by(code=pcode).first()
            if not perm:
                perm = Permission(code=pcode, name=pcode, module="warehouse_ops")
                db.add(perm)
                db.flush()
            perm_objs.append(perm)

        # 4. Create Roles
        # Role 1: Assigned to WH-TEST-1
        role_wh1 = db.query(Role).filter_by(name="Role_WH1_Only").first()
        if not role_wh1:
            role_wh1 = Role(name="Role_WH1_Only", description="Access WH-TEST-1 only")
            role_wh1.permissions = perm_objs
            role_wh1.warehouses = [wh1]
            db.add(role_wh1)
            db.flush()
        else:
            role_wh1.warehouses = [wh1]
            role_wh1.permissions = perm_objs

        # Role 2: Assigned to WH-TEST-2
        role_wh2 = db.query(Role).filter_by(name="Role_WH2_Only").first()
        if not role_wh2:
            role_wh2 = Role(name="Role_WH2_Only", description="Access WH-TEST-2 only")
            role_wh2.permissions = perm_objs
            role_wh2.warehouses = [wh2]
            db.add(role_wh2)
            db.flush()
        else:
            role_wh2.warehouses = [wh2]
            role_wh2.permissions = perm_objs

        # Role 3: Assigned to both WH-TEST-1 and WH-TEST-2
        role_both = db.query(Role).filter_by(name="Role_Both_WH").first()
        if not role_both:
            role_both = Role(name="Role_Both_WH", description="Access both warehouses")
            role_both.permissions = perm_objs
            role_both.warehouses = [wh1, wh2]
            db.add(role_both)
            db.flush()
        else:
            role_both.warehouses = [wh1, wh2]
            role_both.permissions = perm_objs

        # Role 4: Role with no warehouses assigned and no superuser (unpermitted)
        role_none = db.query(Role).filter_by(name="Role_No_WH").first()
        if not role_none:
            role_none = Role(name="Role_No_WH", description="No warehouses")
            role_none.permissions = []
            role_none.warehouses = []
            db.add(role_none)
            db.flush()

        # 5. Create Users
        default_hash = hash_password("TestPass123!")
        now = datetime.now(timezone.utc)

        # User A: WH-TEST-1
        user_a = db.query(User).filter_by(email="usera_wh1@test.com").first()
        if not user_a:
            user_a = User(email="usera_wh1@test.com", username="usera_wh1", full_name="User A WH1", hashed_password=default_hash, password_changed_at=now, is_active=True, is_superuser=False)
            user_a.roles = [role_wh1]
            db.add(user_a)
            db.flush()
        else:
            user_a.roles = [role_wh1]

        # User B: WH-TEST-2
        user_b = db.query(User).filter_by(email="userb_wh2@test.com").first()
        if not user_b:
            user_b = User(email="userb_wh2@test.com", username="userb_wh2", full_name="User B WH2", hashed_password=default_hash, password_changed_at=now, is_active=True, is_superuser=False)
            user_b.roles = [role_wh2]
            db.add(user_b)
            db.flush()
        else:
            user_b.roles = [role_wh2]

        # User C: Both WHs
        user_c = db.query(User).filter_by(email="userc_both@test.com").first()
        if not user_c:
            user_c = User(email="userc_both@test.com", username="userc_both", full_name="User C Both", hashed_password=default_hash, password_changed_at=now, is_active=True, is_superuser=False)
            user_c.roles = [role_both]
            db.add(user_c)
            db.flush()
        else:
            user_c.roles = [role_both]

        # User Super: Superuser
        user_super = db.query(User).filter_by(email="superuser_wms@test.com").first()
        if not user_super:
            user_super = User(email="superuser_wms@test.com", username="superuser_wms", full_name="Super User", hashed_password=default_hash, password_changed_at=now, is_active=True, is_superuser=True)
            db.add(user_super)
            db.flush()

        # User None: No warehouse permissions
        user_none = db.query(User).filter_by(email="usernone_wms@test.com").first()
        if not user_none:
            user_none = User(email="usernone_wms@test.com", username="usernone_wms", full_name="No WH User", hashed_password=default_hash, password_changed_at=now, is_active=True, is_superuser=False)
            user_none.roles = []
            db.add(user_none)
            db.flush()
        else:
            user_none.roles = []


        # 6. Ensure test materials and suppliers exist
        mat = db.query(Material).filter_by(material_code="MAT_TEST_AC").first()
        if not mat:
            mat = Material(material_code="MAT_TEST_AC", material_name="Test Material Access Control", base_uom="EA", is_active=True)
            db.add(mat)
            db.flush()

        sup = db.query(Supplier).filter_by(supplier_code="SUPP_TEST_AC").first()
        if not sup:
            sup = Supplier(supplier_code="SUPP_TEST_AC", supplier_name="Test Supplier AC", is_active=True)
            db.add(sup)
            db.flush()

        # 7. Create stock quants in WH1 and WH2
        for wh in (wh1, wh2):
            bin_obj = db.query(Bin).filter_by(bin_code=f"BIN_{wh.warehouse_code}").first()
            sloc = db.query(StorageLocation).filter_by(warehouse_id=wh.id, storage_location_code=f"SL_{wh.warehouse_code}").first()
            quant = db.query(InventoryQuant).filter_by(bin_id=bin_obj.id, material_id=mat.id).first()
            if not quant:
                quant = InventoryQuant(
                    plant_id=plant.id,
                    warehouse_id=wh.id,
                    storage_location_id=sloc.id,
                    bin_id=bin_obj.id,
                    material_id=mat.id,
                    available_qty=Decimal("1000"),
                    uom="EA",
                )
                db.add(quant)
                db.flush()
            else:
                quant.available_qty = Decimal("1000")

        # 8. Create sample orders in WH1 and WH2
        order_svc = WarehouseOrderService(db)
        ord1_no = f"ORD-WH1-{uuid.uuid4().hex[:6].upper()}"
        ord1 = order_svc.create_warehouse_order(WarehouseOrderCreate(
            order_number=ord1_no,
            plant_code=plant.code,
            warehouse_code=wh1.warehouse_code,
            process_type="ISSUE",
            items=[WarehouseOrderItemCreate(material_code=mat.material_code, quantity=Decimal("10"), uom="EA")]
        ))

        ord2_no = f"ORD-WH2-{uuid.uuid4().hex[:6].upper()}"
        ord2 = order_svc.create_warehouse_order(WarehouseOrderCreate(
            order_number=ord2_no,
            plant_code=plant.code,
            warehouse_code=wh2.warehouse_code,
            process_type="ISSUE",
            items=[WarehouseOrderItemCreate(material_code=mat.material_code, quantity=Decimal("20"), uom="EA")]
        ))

        db.commit()
        return {
            "wh1_id": wh1.id,
            "wh2_id": wh2.id,
            "user_a_id": user_a.id,
            "user_b_id": user_b.id,
            "user_c_id": user_c.id,
            "user_super_id": user_super.id,
            "user_none_id": user_none.id,
            "ord1_id": ord1.id,
            "ord1_no": ord1.order_number,
            "ord2_id": ord2.id,
            "ord2_no": ord2.order_number,
        }
    finally:
        db.close()


def test_warehouse_access_control_material_orders():
    data = setup_test_users_and_warehouses()
    client = TestClient(app)

    token_a = create_access_token({"sub": str(data["user_a_id"]), "jti": str(uuid.uuid4())})
    token_b = create_access_token({"sub": str(data["user_b_id"]), "jti": str(uuid.uuid4())})
    token_c = create_access_token({"sub": str(data["user_c_id"]), "jti": str(uuid.uuid4())})
    token_super = create_access_token({"sub": str(data["user_super_id"]), "jti": str(uuid.uuid4())})
    token_none = create_access_token({"sub": str(data["user_none_id"]), "jti": str(uuid.uuid4())})

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    headers_c = {"Authorization": f"Bearer {token_c}"}
    headers_super = {"Authorization": f"Bearer {token_super}"}
    headers_none = {"Authorization": f"Bearer {token_none}"}

    # 1. Form Options: User A should only see WH1 in warehouse options
    res = client.get("/warehouse/orders/form-options", headers=headers_a)
    assert res.status_code == 200, res.text
    wh_codes = [w["warehouse_code"] for w in res.json()["warehouses"]]
    assert "WH-TEST-1" in wh_codes
    assert "WH-TEST-2" not in wh_codes

    # Form Options: User B should only see WH2
    res = client.get("/warehouse/orders/form-options", headers=headers_b)
    assert res.status_code == 200
    wh_codes = [w["warehouse_code"] for w in res.json()["warehouses"]]
    assert "WH-TEST-2" in wh_codes
    assert "WH-TEST-1" not in wh_codes

    # Form Options: User C should see both
    res = client.get("/warehouse/orders/form-options", headers=headers_c)
    assert res.status_code == 200
    wh_codes = [w["warehouse_code"] for w in res.json()["warehouses"]]
    assert "WH-TEST-1" in wh_codes
    assert "WH-TEST-2" in wh_codes

    # 2. List Orders: User A should see WH1 order, but NOT WH2 order
    res = client.get("/warehouse/orders?limit=200", headers=headers_a)
    assert res.status_code == 200
    order_ids = [item["id"] for item in res.json()["items"]]
    assert str(data["ord1_id"]) in order_ids
    assert str(data["ord2_id"]) not in order_ids

    # List Orders: User B should see WH2 order, but NOT WH1 order
    res = client.get("/warehouse/orders?limit=200", headers=headers_b)
    assert res.status_code == 200
    order_ids = [item["id"] for item in res.json()["items"]]
    assert str(data["ord2_id"]) in order_ids
    assert str(data["ord1_id"]) not in order_ids

    # List Orders: User C should see both
    res = client.get("/warehouse/orders?limit=200", headers=headers_c)
    assert res.status_code == 200
    order_ids = [item["id"] for item in res.json()["items"]]
    assert str(data["ord1_id"]) in order_ids
    assert str(data["ord2_id"]) in order_ids

    # List Orders: Superuser should see both
    res = client.get("/warehouse/orders", headers=headers_super)
    assert res.status_code == 200
    order_ids = [item["id"] for item in res.json()["items"]]
    assert str(data["ord1_id"]) in order_ids
    assert str(data["ord2_id"]) in order_ids

    # 3. Direct Order Detail Access:
    # User A opens WH1 order -> 200 OK
    res = client.get(f"/warehouse/orders/{data['ord1_id']}", headers=headers_a)
    assert res.status_code == 200
    assert res.json()["id"] == str(data["ord1_id"])

    # User A tries to open WH2 order -> 403 Forbidden
    res = client.get(f"/warehouse/orders/{data['ord2_id']}", headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User B opens WH2 order -> 200 OK
    res = client.get(f"/warehouse/orders/{data['ord2_id']}", headers=headers_b)
    assert res.status_code == 200

    # User B tries to open WH1 order -> 403 Forbidden
    res = client.get(f"/warehouse/orders/{data['ord1_id']}", headers=headers_b)
    assert res.status_code == 403

    # 4. Direct API Manipulation on Actions:
    # User A tries to create issue against WH2 order -> 403 Forbidden
    res = client.post(f"/warehouse/orders/{data['ord2_id']}/issues", json={}, headers=headers_a)
    assert res.status_code == 403

    # User A tries to close WH2 order -> 403 Forbidden
    res = client.post(f"/warehouse/orders/{data['ord2_id']}/close-remaining", headers=headers_a)
    assert res.status_code == 403

    # User A tries to create return against WH2 order -> 403 Forbidden
    res = client.post(f"/warehouse/orders/{data['ord2_id']}/returns", json={"to_bin_code": "BIN_WH-TEST-2"}, headers=headers_a)
    assert res.status_code == 403

    # User A tries to create order for WH2 in payload -> 403 Forbidden
    create_payload_wh2 = {
        "plant_code": "PL_TEST",
        "warehouse_code": "WH-TEST-2",
        "process_type": "ISSUE",
        "items": [{"material_code": "MAT_TEST_AC", "quantity": 5, "uom": "EA"}]
    }
    res = client.post("/warehouse/orders", json=create_payload_wh2, headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User A creates order for WH1 -> 201 Created
    create_payload_wh1 = {
        "plant_code": "PL_TEST",
        "warehouse_code": "WH-TEST-1",
        "process_type": "ISSUE",
        "items": [{"material_code": "MAT_TEST_AC", "quantity": 5, "uom": "EA"}]
    }
    res = client.post("/warehouse/orders", json=create_payload_wh1, headers=headers_a)
    assert res.status_code == 201
    created_wh1_id = res.json()["id"]

    # 5. Issue Orders and Issue API Security:
    # Issue from WH1 order by User A -> 201 Created
    res = client.post(f"/warehouse/orders/{created_wh1_id}/issues", json={}, headers=headers_a)
    assert res.status_code == 201
    wh1_issue_doc_id = res.json()["id"]

    # Issue from WH2 order by User B -> 201 Created
    res = client.post(f"/warehouse/orders/{data['ord2_id']}/issues", json={}, headers=headers_b)
    assert res.status_code == 201
    wh2_issue_doc_id = res.json()["id"]

    # List issue orders for User A -> contains WH1 issue, NOT WH2 issue
    res = client.get("/warehouse/issues/orders", headers=headers_a)
    assert res.status_code == 200
    issue_ids = [doc["id"] for doc in res.json()]
    assert wh1_issue_doc_id in issue_ids
    assert wh2_issue_doc_id not in issue_ids

    # List issue orders for User B -> contains WH2 issue, NOT WH1 issue
    res = client.get("/warehouse/issues/orders", headers=headers_b)
    assert res.status_code == 200
    issue_ids = [doc["id"] for doc in res.json()]
    assert wh2_issue_doc_id in issue_ids
    assert wh1_issue_doc_id not in issue_ids

    # User A tries to access WH2 issue detail -> 403 Forbidden
    res = client.get(f"/warehouse/issues/{wh2_issue_doc_id}", headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User A tries to get candidates for WH2 issue doc -> 403 Forbidden
    res = client.get(f"/warehouse/issues/{wh2_issue_doc_id}/candidates", headers=headers_a)
    assert res.status_code == 403

    # User A tries to create tasks for WH2 issue doc -> 403 Forbidden
    res = client.post(f"/warehouse/issues/{wh2_issue_doc_id}/tasks", json={"priority": "HIGH"}, headers=headers_a)
    assert res.status_code == 403

    # User A accesses WH1 issue detail -> 200 OK
    res = client.get(f"/warehouse/issues/{wh1_issue_doc_id}", headers=headers_a)
    assert res.status_code == 200
    assert res.json()["id"] == wh1_issue_doc_id


def test_warehouse_access_control_goods_receipts_and_putaway():
    data = setup_test_users_and_warehouses()
    client = TestClient(app)

    token_a = create_access_token({"sub": str(data["user_a_id"]), "jti": str(uuid.uuid4())})
    token_b = create_access_token({"sub": str(data["user_b_id"]), "jti": str(uuid.uuid4())})
    token_c = create_access_token({"sub": str(data["user_c_id"]), "jti": str(uuid.uuid4())})
    token_none = create_access_token({"sub": str(data["user_none_id"]), "jti": str(uuid.uuid4())})

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    headers_c = {"Authorization": f"Bearer {token_c}"}
    headers_none = {"Authorization": f"Bearer {token_none}"}

    # 1. GR Form Options: User A sees only WH1 warehouses
    res = client.get("/warehouse/goods-receipts/form-options", headers=headers_a)
    assert res.status_code == 200, res.text
    wh_codes = [w["warehouse_code"] for w in res.json()["warehouses"]]
    assert "WH-TEST-1" in wh_codes
    assert "WH-TEST-2" not in wh_codes

    # GR Form Options: User B sees only WH2
    res = client.get("/warehouse/goods-receipts/form-options", headers=headers_b)
    assert res.status_code == 200
    wh_codes = [w["warehouse_code"] for w in res.json()["warehouses"]]
    assert "WH-TEST-2" in wh_codes
    assert "WH-TEST-1" not in wh_codes

    # 2. Create GR for WH2 by User A -> 403 Forbidden
    today = datetime.now(timezone.utc).date().isoformat()
    gr_payload_wh2 = {
        "plant_code": "PL_TEST",
        "warehouse_code": "WH-TEST-2",
        "supplier_code": "SUPP_TEST_AC",
        "posting_date": today,
        "document_date": today,
        "items": [{
            "material_code": "MAT_TEST_AC",
            "quantity": 10,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/goods-receipts", json=gr_payload_wh2, headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # Create GR for WH1 by User A -> 201 Created
    gr_payload_wh1 = {
        "plant_code": "PL_TEST",
        "warehouse_code": "WH-TEST-1",
        "supplier_code": "SUPP_TEST_AC",
        "posting_date": today,
        "document_date": today,
        "items": [{
            "material_code": "MAT_TEST_AC",
            "quantity": 10,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/goods-receipts", json=gr_payload_wh1, headers=headers_a)
    assert res.status_code == 201
    gr1_id = res.json()["id"]

    # Create GR for WH2 by User B -> 201 Created
    res = client.post("/warehouse/goods-receipts", json=gr_payload_wh2, headers=headers_b)
    assert res.status_code == 201
    gr2_id = res.json()["id"]

    # 3. List GRs: User A sees GR1, NOT GR2
    res = client.get("/warehouse/goods-receipts", headers=headers_a)
    assert res.status_code == 200
    gr_ids = [g["id"] for g in res.json()]
    assert gr1_id in gr_ids
    assert gr2_id not in gr_ids

    # List GRs: User B sees GR2, NOT GR1
    res = client.get("/warehouse/goods-receipts", headers=headers_b)
    assert res.status_code == 200
    gr_ids = [g["id"] for g in res.json()]
    assert gr2_id in gr_ids
    assert gr1_id not in gr_ids

    # List GRs: User C sees both
    res = client.get("/warehouse/goods-receipts", headers=headers_c)
    assert res.status_code == 200
    gr_ids = [g["id"] for g in res.json()]
    assert gr1_id in gr_ids
    assert gr2_id in gr_ids

    # 4. Detail / Action protection on GRs:
    # User A tries to open GR2 detail -> 403 Forbidden
    res = client.get(f"/warehouse/goods-receipts/{gr2_id}", headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User A tries to open GR2 items -> 403 Forbidden
    res = client.get(f"/warehouse/goods-receipts/{gr2_id}/items", headers=headers_a)
    assert res.status_code == 403

    # User A tries to update GR2 -> 403 Forbidden
    res = client.put(f"/warehouse/goods-receipts/{gr2_id}", json=gr_payload_wh2, headers=headers_a)
    assert res.status_code == 403

    # 5. Putaway and Tasks WBAC:
    # List pending putaway: User A sees only WH1 items
    res = client.get("/warehouse/putaway/pending", headers=headers_a)
    assert res.status_code == 200
    doc_ids = [item["document_id"] for item in res.json()]
    assert gr1_id in doc_ids
    assert gr2_id not in doc_ids

    # List pending putaway: User B sees only WH2 items
    res = client.get("/warehouse/putaway/pending", headers=headers_b)
    assert res.status_code == 200
    doc_ids = [item["document_id"] for item in res.json()]
    # Create active labels so putaway tasks can be generated and synced
    db = SessionLocal()
    try:
        doc1 = db.query(WarehouseDocument).filter_by(id=uuid.UUID(gr1_id)).first()
        doc2 = db.query(WarehouseDocument).filter_by(id=uuid.UUID(gr2_id)).first()
        l1 = WarehouseLabel(
            label_no=f"LBL-WH1-{uuid.uuid4().hex[:6].upper()}",
            document_id=doc1.id,
            document_item_id=doc1.items[0].id,
            material_id=doc1.items[0].material_id,
            quantity=Decimal("10"),
            uom="EA",
            status="ACTIVE",
        )
        l2 = WarehouseLabel(
            label_no=f"LBL-WH2-{uuid.uuid4().hex[:6].upper()}",
            document_id=doc2.id,
            document_item_id=doc2.items[0].id,
            material_id=doc2.items[0].material_id,
            quantity=Decimal("10"),
            uom="EA",
            status="ACTIVE",
        )
        db.add_all([l1, l2])
        db.commit()
    finally:
        db.close()

    # Sync putaway tasks for User A -> returns only WH1 tasks
    res = client.post("/warehouse/putaway/tasks/sync", headers=headers_a)
    assert res.status_code == 200
    for task in res.json():
        assert task["warehouse_code"] == "WH-TEST-1"
    wh1_tasks = res.json()
    assert len(wh1_tasks) > 0
    task1_id = wh1_tasks[0]["id"]

    # Sync putaway tasks for User B -> returns only WH2 tasks
    res = client.post("/warehouse/putaway/tasks/sync", headers=headers_b)
    assert res.status_code == 200
    for task in res.json():
        assert task["warehouse_code"] == "WH-TEST-2"
    wh2_tasks = res.json()
    assert len(wh2_tasks) > 0
    task2_id = wh2_tasks[0]["id"]

    # List tasks for User A -> contains task1, NOT task2
    res = client.get("/warehouse/tasks", headers=headers_a)
    assert res.status_code == 200
    task_ids = [t["id"] for t in res.json()]
    assert task1_id in task_ids
    assert task2_id not in task_ids

    # User A tries to access WH2 task detail -> 403 Forbidden
    res = client.get(f"/warehouse/tasks/{task2_id}", headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User A tries to confirm WH2 putaway task -> 403 Forbidden
    res = client.post(
        f"/warehouse/putaway/tasks/{task2_id}/confirm",
        json={"confirmed_qty": 10, "destination_bin_id": str(uuid.uuid4())},
        headers=headers_a,
    )
    assert res.status_code == 403

    # User A tries to scan on WH2 task -> 403 Forbidden
    res = client.post(f"/warehouse/tasks/{task2_id}/scan", json={"scan_type": "BIN", "scan_value": "BIN_WH-TEST-2"}, headers=headers_a)
    assert res.status_code == 403


def test_warehouse_access_control_transfers():
    data = setup_test_users_and_warehouses()
    client = TestClient(app)

    token_a = create_access_token({"sub": str(data["user_a_id"]), "jti": str(uuid.uuid4())})
    token_b = create_access_token({"sub": str(data["user_b_id"]), "jti": str(uuid.uuid4())})
    token_c = create_access_token({"sub": str(data["user_c_id"]), "jti": str(uuid.uuid4())})

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    headers_c = {"Authorization": f"Bearer {token_c}"}

    # ─────────────────────────────────────────────────────────────────────────────
    # 1. BIN-TO-BIN TRANSFERS
    # ─────────────────────────────────────────────────────────────────────────────
    # User A creating bin-to-bin in WH2 -> 403 Forbidden
    btr_wh2_payload = {
        "warehouse_code": "WH-TEST-2",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-2",
            "to_bin_code": "BIN2_WH-TEST-2",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/bin-to-bin", json=btr_wh2_payload, headers=headers_a)
    assert res.status_code == 403
    assert "You do not have access to this warehouse" in res.json()["detail"]

    # User A executing direct bin-to-bin in WH2 -> 403 Forbidden
    exec_wh2_payload = {
        "from_bin_code": "BIN_WH-TEST-2",
        "to_bin_code": "BIN2_WH-TEST-2",
        "material_code": "MAT_TEST_AC",
        "quantity": 5,
        "uom": "EA",
    }
    res = client.post("/warehouse/transfers/bin-to-bin/execute", json=exec_wh2_payload, headers=headers_a)
    assert res.status_code == 403

    # User A creating bin-to-bin in WH1 -> 201 Created
    btr_wh1_payload = {
        "warehouse_code": "WH-TEST-1",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-1",
            "to_bin_code": "BIN2_WH-TEST-1",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/bin-to-bin", json=btr_wh1_payload, headers=headers_a)
    assert res.status_code == 201
    btr1_id = res.json()["id"]

    # User B creating bin-to-bin in WH2 -> 201 Created
    res = client.post("/warehouse/transfers/bin-to-bin", json=btr_wh2_payload, headers=headers_b)
    assert res.status_code == 201
    btr2_id = res.json()["id"]

    # List bin transfers: User A sees only btr1, NOT btr2
    res = client.get("/warehouse/transfers/bin-to-bin", headers=headers_a)
    assert res.status_code == 200
    btr_ids = [d["id"] for d in res.json()]
    assert btr1_id in btr_ids
    assert btr2_id not in btr_ids

    # List bin transfers: User B sees only btr2, NOT btr1
    res = client.get("/warehouse/transfers/bin-to-bin", headers=headers_b)
    assert res.status_code == 200
    btr_ids = [d["id"] for d in res.json()]
    assert btr2_id in btr_ids
    assert btr1_id not in btr_ids

    # Detail / Item / Confirm protection:
    res = client.get(f"/warehouse/transfers/bin-to-bin/{btr2_id}", headers=headers_a)
    assert res.status_code == 403
    res = client.get(f"/warehouse/transfers/bin-to-bin/{btr2_id}/items", headers=headers_a)
    assert res.status_code == 403
    res = client.post(f"/warehouse/transfers/bin-to-bin/{btr2_id}/confirm", json={"item_ids": []}, headers=headers_a)
    assert res.status_code == 403

    # ─────────────────────────────────────────────────────────────────────────────
    # 2. STORAGE LOCATION TO STORAGE LOCATION (SL-TO-SL) TRANSFERS
    # ─────────────────────────────────────────────────────────────────────────────
    # User A creating SL-to-SL in WH2 -> 403 Forbidden
    slt_wh2_payload = {
        "source_warehouse_code": "WH-TEST-2",
        "destination_warehouse_code": "WH-TEST-2",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-2",
            "to_bin_code": "BIN3_WH-TEST-2",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/storage-location-to-storage-location", json=slt_wh2_payload, headers=headers_a)
    assert res.status_code == 403

    # User A creating SL-to-SL in WH1 -> 201 Created
    slt_wh1_payload = {
        "source_warehouse_code": "WH-TEST-1",
        "destination_warehouse_code": "WH-TEST-1",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-1",
            "to_bin_code": "BIN3_WH-TEST-1",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/storage-location-to-storage-location", json=slt_wh1_payload, headers=headers_a)
    assert res.status_code == 201
    slt1_id = res.json()["id"]

    # User B creating SL-to-SL in WH2 -> 201 Created
    res = client.post("/warehouse/transfers/storage-location-to-storage-location", json=slt_wh2_payload, headers=headers_b)
    assert res.status_code == 201
    slt2_id = res.json()["id"]

    # List SL transfers: User A sees only slt1, NOT slt2
    res = client.get("/warehouse/transfers/storage-location-to-storage-location", headers=headers_a)
    assert res.status_code == 200
    slt_ids = [d["id"] for d in res.json()]
    assert slt1_id in slt_ids
    assert slt2_id not in slt_ids

    # Detail / Items / Confirm protection:
    res = client.get(f"/warehouse/transfers/storage-location-to-storage-location/{slt2_id}", headers=headers_a)
    assert res.status_code == 403
    res = client.get(f"/warehouse/transfers/storage-location-to-storage-location/{slt2_id}/items", headers=headers_a)
    assert res.status_code == 403
    res = client.post(f"/warehouse/transfers/storage-location-to-storage-location/{slt2_id}/confirm", json={"item_ids": []}, headers=headers_a)
    assert res.status_code == 403

    # ─────────────────────────────────────────────────────────────────────────────
    # 3. PLANT / WAREHOUSE-TO-WAREHOUSE (PL-TO-PL & WH-TO-WH) TRANSFERS
    # ─────────────────────────────────────────────────────────────────────────────
    # User A dispatching from WH2 -> 403 Forbidden
    ptr_wh2_payload = {
        "source_warehouse_code": "WH-TEST-2",
        "destination_warehouse_code": "WH-TEST-1",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-2",
            "to_bin_code": "BIN_WH-TEST-1",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/plant-to-plant", json=ptr_wh2_payload, headers=headers_a)
    assert res.status_code == 403

    # User A dispatching from WH1 to WH2 -> 201 Created
    ptr_wh1_payload = {
        "source_warehouse_code": "WH-TEST-1",
        "destination_warehouse_code": "WH-TEST-2",
        "items": [{
            "material_code": "MAT_TEST_AC",
            "from_bin_code": "BIN_WH-TEST-1",
            "to_bin_code": "BIN_WH-TEST-2",
            "quantity": 5,
            "uom": "EA",
        }]
    }
    res = client.post("/warehouse/transfers/plant-to-plant", json=ptr_wh1_payload, headers=headers_a)
    assert res.status_code == 201
    ptr1_id = res.json()["id"]

    # Both User A (source WH1) and User B (destination WH2) can view ptr1
    res = client.get(f"/warehouse/transfers/plant-to-plant/{ptr1_id}", headers=headers_a)
    assert res.status_code == 200
    res = client.get(f"/warehouse/transfers/plant-to-plant/{ptr1_id}", headers=headers_b)
    assert res.status_code == 200

    # User A tries to confirm receipt into WH2 destination bin -> 403 Forbidden (since destination is WH2)
    res = client.post(f"/warehouse/transfers/plant-to-plant/{ptr1_id}/confirm", json={"item_ids": []}, headers=headers_a)
    assert res.status_code == 403

    # User B confirms receipt into WH2 destination bin -> 200 OK
    res = client.post(f"/warehouse/transfers/plant-to-plant/{ptr1_id}/confirm", json={"item_ids": []}, headers=headers_b)
    assert res.status_code == 200
