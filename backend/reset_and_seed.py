import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from sqlalchemy import text
from db.session import SessionLocal, engine
from db.base import Base
import db.models  # Registers all models

from core.security import hash_password
from modules.platform.org_units.model import OrgUnit
from modules.platform.users.model import User
from modules.platform.roles.model import Role
from modules.platform.permissions.model import Permission
from modules.platform.warehouse.model import Warehouse
from modules.platform.storage_location.model import StorageLocation
from modules.platform.rack.model import Rack
from modules.platform.bin.model import Bin
from modules.warehouse.model import Material
from modules.warehouse.reference_data import ensure_default_movement_types
from modules.rbac_association import user_role, user_org_unit, role_permission, role_org_unit

def reset_and_seed_database():
    print("==================================================")
    print("Starting WMS Database Truncate and Fresh Seed")
    print("==================================================")

    db = SessionLocal()
    try:
        # 1. Truncate all tables with CASCADE in PostgreSQL
        print("\n1. Truncating all existing database tables...")
        tables = list(Base.metadata.tables.keys())
        if tables:
            # Disable foreign keys & truncate all tables CASCADE
            table_names_str = ", ".join([f'"{t}"' for t in tables])
            db.execute(text(f"TRUNCATE TABLE {table_names_str} RESTART IDENTITY CASCADE;"))
            db.commit()
            print(f"   ✓ Successfully truncated {len(tables)} tables.")

        now = datetime.now(timezone.utc)

        # 2. Seed Users & Roles
        print("\n2. Creating Users & System Roles...")

        # Create Default Roles
        admin_role = Role(name="Super Admin", description="Full system access across all modules.")
        manager_role = Role(name="Warehouse Manager", description="Standard warehouse management access.")
        operator_role = Role(name="Warehouse Operator", description="Warehouse floor operations & scanning access.")
        db.add_all([admin_role, manager_role, operator_role])
        db.flush()

        # Create 3 Users
        super_admin = User(
            full_name="Super Admin",
            username="admin",
            email="admin@wms.com",
            hashed_password=hash_password("admin123"),
            is_superuser=True,
            is_active=True,
            password_changed_at=now,
        )
        normal_user = User(
            full_name="Normal User",
            username="user",
            email="user@wms.com",
            hashed_password=hash_password("user123"),
            is_superuser=False,
            is_active=True,
            password_changed_at=now,
        )
        warehouse_operator = User(
            full_name="Warehouse Operator",
            username="operator",
            email="operator@wms.com",
            hashed_password=hash_password("operator123"),
            is_superuser=False,
            is_active=True,
            password_changed_at=now,
        )
        db.add_all([super_admin, normal_user, warehouse_operator])
        db.flush()

        # Assign Roles
        super_admin.roles.append(admin_role)
        normal_user.roles.append(manager_role)
        warehouse_operator.roles.append(operator_role)
        db.flush()

        print(f"   ✓ Created 3 Users: Super Admin ('admin'), Normal User ('user'), Warehouse Operator ('operator').")

        # 3. Seed Plant (OrgUnit)
        print("\n3. Creating Plant (OrgUnit)...")
        plant = OrgUnit(
            name="Main Industrial Manufacturing Plant",
            code="PLANT-01",
            type="PLANT",
            parent_id=None,
        )
        db.add(plant)
        db.flush()

        # Associate users with plant
        super_admin.org_units.append(plant)
        normal_user.org_units.append(plant)
        warehouse_operator.org_units.append(plant)
        db.flush()

        print(f"   ✓ Created 1 Plant: {plant.name} ({plant.code}).")

        # 4. Seed 2 Warehouses
        print("\n4. Creating 2 Warehouses under Plant...")
        wh_main = Warehouse(
            warehouse_code="WH-MAIN",
            warehouse_name="Main Finished Goods & Distribution Warehouse",
            description="Central distribution center for finished goods and export items.",
            plant_id=plant.id,
            is_active=True,
        )
        wh_raw = Warehouse(
            warehouse_code="WH-RAW",
            warehouse_name="Raw Materials & Components Warehouse",
            description="Inbound receiving warehouse for raw materials, chemical resins, and parts.",
            plant_id=plant.id,
            is_active=True,
        )
        db.add_all([wh_main, wh_raw])
        db.flush()
        print(f"   ✓ Created 2 Warehouses: WH-MAIN, WH-RAW.")

        # 5. Seed 4 Storage Locations (2 per warehouse)
        print("\n5. Creating 4 Storage Locations (2 per warehouse)...")
        sl_fg = StorageLocation(
            storage_location_code="SL-FG",
            storage_location_name="Finished Goods Bay",
            description="High-density pallet storage for packaged finished goods.",
            warehouse_id=wh_main.id,
            is_active=True,
        )
        sl_cold = StorageLocation(
            storage_location_code="SL-COLD",
            storage_location_name="Cold Storage Bay",
            description="Temperature-controlled cold storage zone (2-8°C).",
            warehouse_id=wh_main.id,
            is_active=True,
        )
        sl_raw = StorageLocation(
            storage_location_code="SL-RAW",
            storage_location_name="Bulk Raw Materials Bay",
            description="Heavy rack storage for industrial raw materials.",
            warehouse_id=wh_raw.id,
            is_active=True,
        )
        sl_pkg = StorageLocation(
            storage_location_code="SL-PKG",
            storage_location_name="Packaging & Consumables Bay",
            description="Storage area for corrugated boxes, labels, and strapping.",
            warehouse_id=wh_raw.id,
            is_active=True,
        )
        storage_locations = [sl_fg, sl_cold, sl_raw, sl_pkg]
        db.add_all(storage_locations)
        db.flush()
        print(f"   ✓ Created 4 Storage Locations: SL-FG, SL-COLD, SL-RAW, SL-PKG.")

        # 6. Seed 16 Racks (4 per storage location)
        print("\n6. Creating 16 Racks (4 per storage location)...")
        racks = []
        for sl in storage_locations:
            sl_prefix = sl.storage_location_code.replace("SL-", "")
            for r_num in range(1, 5):
                r_code = f"RK-{sl_prefix}-{r_num:02d}"
                r_name = f"Rack Row {r_num:02d} ({sl.storage_location_name})"
                rack = Rack(
                    rack_code=r_code,
                    rack_name=r_name,
                    description=f"Standard heavy-duty pallet rack in {sl.storage_location_name}.",
                    storage_location_id=sl.id,
                    is_active=True,
                )
                racks.append(rack)

        db.add_all(racks)
        db.flush()
        print(f"   ✓ Created {len(racks)} Racks (4 per storage location).")

        # 7. Seed 256 Bins (16 bins per rack)
        print("\n7. Creating 256 Bins (16 bins per rack)...")
        bins = []
        for rack in racks:
            # 4 levels (A, B, C, D) x 4 positions (01..04) = 16 bins per rack
            levels = ["A", "B", "C", "D"]
            for level in levels:
                for pos in range(1, 5):
                    b_code = f"BIN-{rack.rack_code.replace('RK-', '')}-{level}{pos:02d}"
                    b_name = f"Bin Position {level}{pos:02d} ({rack.rack_code})"
                    bin_obj = Bin(
                        bin_code=b_code,
                        bin_name=b_name,
                        description=f"Storage bin level {level} position {pos:02d} on {rack.rack_code}.",
                        storage_location_id=rack.storage_location_id,
                        rack_id=rack.id,
                        is_active=True,
                    )
                    bins.append(bin_obj)

        db.add_all(bins)
        db.flush()
        print(f"   ✓ Created {len(bins)} Bins (16 per rack across 16 racks).")

        # 8. Seed 20 Materials (10 Serial-managed, 10 Batch-managed)
        print("\n8. Creating 20 Materials (10 Serial-managed, 10 Batch-managed)...")
        materials = []

        serial_materials = [
            ("MAT-SER-01", "Electronic Control Unit (ECU-v4)", "PCS", "Electronics"),
            ("MAT-SER-02", "Precision Hydraulic Servo Motor 500W", "UNIT", "Machinery"),
            ("MAT-SER-03", "Industrial Thermal Imaging Sensor Kit", "SET", "Sensors"),
            ("MAT-SER-04", "High-Voltage Power Inverter 10kW", "UNIT", "Power Systems"),
            ("MAT-SER-05", "Automated Robotic Actuator Arm", "PCS", "Automation"),
            ("MAT-SER-06", "Optical Laser Displacement Transducer", "NOS", "Sensors"),
            ("MAT-SER-07", "Digital PLC Master Processor Unit", "PCS", "Electronics"),
            ("MAT-SER-08", "High-Speed CNC Spindle Assembly", "SET", "Machinery"),
            ("MAT-SER-09", "Wireless IoT Gateway Controller", "UNIT", "Electronics"),
            ("MAT-SER-10", "Pneumatic Valve Block Module", "PACK", "Pneumatics"),
        ]

        batch_materials = [
            ("MAT-BAT-01", "Industrial Polymer Resin Concentrate", "KG", "Chemicals"),
            ("MAT-BAT-02", "316L Stainless Steel Rod 25mm", "MTR", "Metals"),
            ("MAT-BAT-03", "High-Purity Organic Solvent Degreaser", "LTR", "Chemicals"),
            ("MAT-BAT-04", "ISO VG 68 Hydraulic Lubricant Oil", "DRUM", "Fluids"),
            ("MAT-BAT-05", "Thermal Conductive Grease Compound", "G", "Consumables"),
            ("MAT-BAT-06", "EPDM Synthetic Rubber Gasket Sheet", "SQM", "Raw Materials"),
            ("MAT-BAT-07", "Aluminum Alloy Ingot Grade 6061", "KG", "Metals"),
            ("MAT-BAT-08", "Industrial Epoxy Powder Coating Gray", "BOX", "Coatings"),
            ("MAT-BAT-09", "Fiberglass Insulation Fiber Roll", "ROLL", "Composite"),
            ("MAT-BAT-10", "Corrugated Heavy Packaging Board", "SQM", "Packaging"),
        ]

        for code, name, uom, group in serial_materials:
            m = Material(
                material_code=code,
                material_name=name,
                material_description=f"Serial-managed high precision {name.lower()}.",
                base_uom=uom,
                material_group=group,
                is_serial_managed=True,
                is_batch_managed=False,
                is_active=True,
            )
            materials.append(m)

        for code, name, uom, group in batch_materials:
            m = Material(
                material_code=code,
                material_name=name,
                material_description=f"Batch-managed bulk industrial {name.lower()}.",
                base_uom=uom,
                material_group=group,
                is_serial_managed=False,
                is_batch_managed=True,
                is_active=True,
            )
            materials.append(m)

        db.add_all(materials)
        db.flush()

        # 9. Seed Standard Movement Types
        print("\n9. Seeding Standard Movement Types...")
        mv_count = ensure_default_movement_types(db)
        print(f"   ✓ Created/Ensured standard movement types (WMSD-101, WMSD-201, WMSD-311, etc.).")

        db.commit()

        # 9. Final Verification
        print("\n==================================================")
        print("VERIFICATION & SUMMARY REPORT")
        print("==================================================")

        user_cnt = db.query(User).count()
        plant_cnt = db.query(OrgUnit).filter_by(type="PLANT").count()
        wh_cnt = db.query(Warehouse).count()
        sl_cnt = db.query(StorageLocation).count()
        rack_cnt = db.query(Rack).count()
        bin_cnt = db.query(Bin).count()
        mat_cnt = db.query(Material).count()
        serial_mat_cnt = db.query(Material).filter_by(is_serial_managed=True).count()
        batch_mat_cnt = db.query(Material).filter_by(is_batch_managed=True).count()

        print(f"  • Users count            : {user_cnt} (Target: 3) -> {'✓ MATCH' if user_cnt == 3 else '❌ MISMATCH'}")
        print(f"  • Plant count            : {plant_cnt} (Target: 1) -> {'✓ MATCH' if plant_cnt == 1 else '❌ MISMATCH'}")
        print(f"  • Warehouses count       : {wh_cnt} (Target: 2) -> {'✓ MATCH' if wh_cnt == 2 else '❌ MISMATCH'}")
        print(f"  • Storage Locations count: {sl_cnt} (Target: 4) -> {'✓ MATCH' if sl_cnt == 4 else '❌ MISMATCH'}")
        print(f"  • Racks count            : {rack_cnt} (Target: 16) -> {'✓ MATCH' if rack_cnt == 16 else '❌ MISMATCH'}")
        print(f"  • Bins count             : {bin_cnt} (Target: 256) -> {'✓ MATCH' if bin_cnt == 256 else '❌ MISMATCH'}")
        print(f"  • Materials count        : {mat_cnt} (Target: 20) -> {'✓ MATCH' if mat_cnt == 20 else '❌ MISMATCH'}")
        print(f"    - Serial-managed       : {serial_mat_cnt} (Target: 10) -> {'✓ MATCH' if serial_mat_cnt == 10 else '❌ MISMATCH'}")
        print(f"    - Batch-managed        : {batch_mat_cnt} (Target: 10) -> {'✓ MATCH' if batch_mat_cnt == 10 else '❌ MISMATCH'}")

        print("\nDatabase reset and fresh seed completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"\n❌ Error during database reset and seed: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    reset_and_seed_database()
