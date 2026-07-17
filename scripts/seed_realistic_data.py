import sys
from pathlib import Path
from decimal import Decimal
from datetime import datetime, timezone

# Ensure backend root is importable
BACKEND_ROOT = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select
from db.session import SessionLocal
import db.models

# Import models
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.platform.storage_location.model import StorageLocation
from modules.platform.station.model import Station
from modules.platform.aisle.model import Aisle
from modules.platform.rack.model import Rack
from modules.platform.level.model import Level
from modules.platform.bin.model import Bin
from modules.platform.users.model import User
from modules.platform.roles.model import Role
from modules.platform.permissions.model import Permission
from modules.warehouse.model import (
    Material, Supplier, MovementType, InventoryQuant
)
from core.security import hash_password

def get_or_create(db, model, defaults=None, **kwargs):
    instance = db.scalar(select(model).filter_by(**kwargs))
    if instance:
        return instance, False
    else:
        params = {k: v for k, v in kwargs.items()}
        if defaults:
            params.update(defaults)
        instance = model(**params)
        db.add(instance)
        db.commit()
        db.refresh(instance)
        return instance, True

def seed_data():
    db = SessionLocal()
    try:
        print("Seeding realistic warehouse data...")
        
        # 1. OrgUnits (Plants)
        plants_data = [
            {"code": "PLANT-NY", "name": "Acme Manufacturing - NY", "type": "PLANT"},
            {"code": "PLANT-TX", "name": "Acme Assembly - TX", "type": "PLANT"},
            {"code": "PLANT-CA", "name": "Acme Distribution - CA", "type": "PLANT"}
        ]
        plants = {}
        for p_data in plants_data:
            plant, _ = get_or_create(db, OrgUnit, code=p_data["code"], defaults={"name": p_data["name"], "type": p_data["type"]})
            plants[p_data["code"]] = plant
            
        main_plant = plants["PLANT-NY"]

        # 2. Roles
        roles_data = [
            {"name": "Warehouse Manager", "description": "Full access to warehouse operations"},
            {"name": "Inventory Clerk", "description": "Access to inventory and materials"},
            {"name": "Operator", "description": "Access to mobile scanner tasks"}
        ]
        roles = {}
        all_perms = db.execute(select(Permission)).scalars().all()
        for r_data in roles_data:
            role, created = get_or_create(db, Role, name=r_data["name"], defaults={"description": r_data["description"]})
            if created and r_data["name"] == "Warehouse Manager":
                role.permissions = all_perms
                db.commit()
            roles[r_data["name"]] = role

        # 3. Users
        users_data = [
            {"username": "manager", "email": "manager@acme.com", "full_name": "Alice Manager", "role": "Warehouse Manager", "phone": "555-0101"},
            {"username": "clerk", "email": "clerk@acme.com", "full_name": "Bob Clerk", "role": "Inventory Clerk", "phone": "555-0102"},
            {"username": "operator", "email": "operator@acme.com", "full_name": "Charlie Operator", "role": "Operator", "phone": "555-0103"}
        ]
        for u_data in users_data:
            user, created = get_or_create(
                db, User, 
                username=u_data["username"], 
                defaults={
                    "email": u_data["email"],
                    "full_name": u_data["full_name"],
                    "phone": u_data["phone"],
                    "hashed_password": hash_password("Pass1234!"),
                    "password_changed_at": datetime.now(timezone.utc),
                    "is_superuser": False,
                    "is_active": True
                }
            )
            if created:
                user.roles.append(roles[u_data["role"]])
                user.org_units.append(main_plant)
                db.commit()
        
        # 4. Warehouses
        warehouse, _ = get_or_create(
            db, Warehouse, 
            warehouse_code="WH-MAIN", 
            defaults={"warehouse_name": "Main Distribution Center", "plant_id": main_plant.id, "description": "Primary fulfillment center"}
        )
        wh_cold, _ = get_or_create(
            db, Warehouse,
            warehouse_code="WH-COLD",
            defaults={"warehouse_name": "Cold Storage Facility", "plant_id": main_plant.id, "description": "Temperature controlled"}
        )
        
        # 5. Storage Locations
        receiving_sl, _ = get_or_create(db, StorageLocation, storage_location_code="SL-RECV", defaults={"storage_location_name": "Receiving Zone", "warehouse_id": warehouse.id})
        picking_sl, _ = get_or_create(db, StorageLocation, storage_location_code="SL-PICK", defaults={"storage_location_name": "Picking Zone", "warehouse_id": warehouse.id})
        bulk_sl, _ = get_or_create(db, StorageLocation, storage_location_code="SL-BULK", defaults={"storage_location_name": "Bulk Storage", "warehouse_id": warehouse.id})
        cold_sl, _ = get_or_create(db, StorageLocation, storage_location_code="SL-COLD", defaults={"storage_location_name": "Cold Storage", "warehouse_id": wh_cold.id})
        
        # 6. Stations
        recv_station, _ = get_or_create(db, Station, station_code="ST-RCV-01", defaults={"station_name": "Dock Door 1", "storage_location_id": receiving_sl.id})
        pick_station, _ = get_or_create(db, Station, station_code="ST-PCK-01", defaults={"station_name": "Fast Pick Area 1", "storage_location_id": picking_sl.id})
        
        # 7. Aisles, Racks, Levels, Bins
        aisles = ["A", "B", "C"]
        racks_per_aisle = 2
        levels_per_rack = 3
        bins_per_level = 5
        
        picking_bins = []
        for a in aisles:
            aisle, _ = get_or_create(db, Aisle, aisle_code=f"AISLE-{a}", defaults={"aisle_name": f"Aisle {a}", "station_id": pick_station.id})
            for r in range(1, racks_per_aisle + 1):
                rack, _ = get_or_create(db, Rack, rack_code=f"RACK-{a}{r}", defaults={"rack_name": f"Rack {a}{r}", "aisle_id": aisle.id})
                for l in range(1, levels_per_rack + 1):
                    level, _ = get_or_create(db, Level, level_code=f"LVL-{a}{r}-{l}", defaults={"level_name": f"Level {l}", "rack_id": rack.id})
                    for b in range(1, bins_per_level + 1):
                        bin_obj, _ = get_or_create(db, Bin, bin_code=f"BIN-{a}{r}-{l}-{b:02d}", defaults={"bin_name": f"Slot {b}", "level_id": level.id})
                        picking_bins.append(bin_obj)
        
        # Bulk Bins
        bulk_bin, _ = get_or_create(db, Bin, bin_code="BIN-BULK-01", defaults={"bin_name": "Bulk Floor 1"}) 
        bulk_station, _ = get_or_create(db, Station, station_code="ST-BLK-01", defaults={"station_name": "Bulk Station", "storage_location_id": bulk_sl.id})
        
        aisle_bulk, _ = get_or_create(db, Aisle, aisle_code="AISLE-BLK", defaults={"aisle_name": "Bulk Floor Aisle", "station_id": bulk_station.id})
        rack_bulk, _ = get_or_create(db, Rack, rack_code="RACK-BLK1", defaults={"rack_name": "Bulk Rack", "aisle_id": aisle_bulk.id})
        level_bulk, _ = get_or_create(db, Level, level_code="LVL-BLK1", defaults={"level_name": "Floor", "rack_id": rack_bulk.id})
        bulk_bin, _ = get_or_create(db, Bin, bin_code="BIN-BLK-01", defaults={"bin_name": "Bulk Slot 1", "level_id": level_bulk.id})

        # 8. Suppliers
        suppliers_data = [
            {"supplier_code": "SUP-GL", "supplier_name": "Global Logistics"},
            {"supplier_code": "SUP-ACME", "supplier_name": "Acme Industries"},
            {"supplier_code": "SUP-ULINE", "supplier_name": "U-Line Supply"},
            {"supplier_code": "SUP-TECH", "supplier_name": "Tech Parts Inc"},
            {"supplier_code": "SUP-CHEM", "supplier_name": "Chemical Solutions"}
        ]
        suppliers = {}
        for s_data in suppliers_data:
            sup, _ = get_or_create(db, Supplier, supplier_code=s_data["supplier_code"], defaults={"supplier_name": s_data["supplier_name"]})
            suppliers[s_data["supplier_code"]] = sup
            
        # 9. Materials
        materials_data = [
            {"material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "base_uom": "EA", "is_batch_managed": False},
            {"material_code": "MAT-SB-10FT", "material_name": "Steel Beam 10ft", "base_uom": "PC", "is_batch_managed": False},
            {"material_code": "MAT-SG-BL", "material_name": "Safety Goggles - Blue", "base_uom": "PR", "is_batch_managed": False},
            {"material_code": "MAT-LB-12V", "material_name": "Lithium Battery 12V", "base_uom": "EA", "is_batch_managed": True},
            {"material_code": "MAT-OIL-5W30", "material_name": "Synthetic Motor Oil 5W-30 (1 Qt)", "base_uom": "L", "is_batch_managed": True},
            {"material_code": "MAT-TAPE-CL", "material_name": "Clear Packing Tape", "base_uom": "RL", "is_batch_managed": False},
            {"material_code": "MAT-WRENCH-10", "material_name": "Wrench 10mm", "base_uom": "EA", "is_batch_managed": False},
            {"material_code": "MAT-PALLET-WD", "material_name": "Wooden Pallet 48x40", "base_uom": "EA", "is_batch_managed": False},
            {"material_code": "MAT-SHRINK", "material_name": "Shrink Wrap Roll", "base_uom": "RL", "is_batch_managed": False},
            {"material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "base_uom": "PR", "is_batch_managed": False}
        ]
        materials = {}
        for m_data in materials_data:
            mat, _ = get_or_create(db, Material, material_code=m_data["material_code"], defaults=m_data)
            materials[m_data["material_code"]] = mat
            
        # 10. Movement Types
        movement_types_data = [
            {"movement_code": "101", "movement_name": "Goods Receipt into Warehouse", "direction": "INBOUND"},
            {"movement_code": "201", "movement_name": "Goods Issue for Cost Center", "direction": "OUTBOUND"},
            {"movement_code": "311", "movement_name": "Transfer Posting between Bins", "direction": "INTERNAL"},
            {"movement_code": "501", "movement_name": "Receipt w/o PO", "direction": "INBOUND"},
        ]
        for mt_data in movement_types_data:
            get_or_create(db, MovementType, movement_code=mt_data["movement_code"], defaults=mt_data)
            
        # 11. Initial Inventory (InventoryQuant)
        # Distribute inventory across picking bins
        import random
        random.seed(42) # Deterministic
        
        mats_list = list(materials.values())
        for i, bin_obj in enumerate(picking_bins[:20]): # Fill first 20 bins
            mat = mats_list[i % len(mats_list)]
            qty = Decimal(str(random.randint(10, 500)))
            
            get_or_create(
                db, InventoryQuant,
                bin_id=bin_obj.id,
                material_id=mat.id,
                defaults={
                    "plant_id": main_plant.id,
                    "warehouse_id": warehouse.id,
                    "storage_location_id": picking_sl.id,
                    "available_qty": qty,
                    "allocated_qty": Decimal("0.000"),
                    "blocked_qty": Decimal("0.000"),
                    "uom": mat.base_uom,
                    "supplier_id": suppliers["SUP-ULINE"].id if i % 2 == 0 else suppliers["SUP-GL"].id
                }
            )

        # 12. Superuser
        print("Creating superuser...")
        email = "shubham@admin.com"
        user, created = get_or_create(
            db, User,
            email=email,
            defaults={
                "full_name": "Shubham Bharambe",
                "hashed_password": hash_password("shubham@123"),
                "is_active": True,
                "is_superuser": True
            }
        )
        if not created:
            user.hashed_password = hash_password("shubham@123")
            user.is_superuser = True
            db.commit()

        print("Data seeded successfully!")
        
    except Exception as e:
        print(f"Error seeding data: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()
