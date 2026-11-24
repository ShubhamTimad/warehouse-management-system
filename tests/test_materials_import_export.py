from __future__ import annotations

import io
import uuid
import openpyxl
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from db.base import Base
from db.models import Material
from modules.warehouse.services import materials as materials_svc
from modules.warehouse.service import WarehouseOpsService


@pytest.fixture()
def db() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
    with SessionLocal() as session:
        yield session


def test_build_material_import_template():
    data = materials_svc.build_material_import_template(None)
    assert data is not None
    wb = openpyxl.load_workbook(io.BytesIO(data))
    assert "materials" in wb.sheetnames
    assert "instructions" in wb.sheetnames
    ws = wb["materials"]
    headers = [cell.value for cell in ws[1]]
    assert "material_code" in headers
    assert "material_name" in headers
    assert "base_uom" in headers
    assert ws.max_row >= 3  # Header + sample rows


def test_material_import_upsert_and_validation(db: Session):
    svc = WarehouseOpsService(db)
    actor_id = uuid.uuid4()

    # 1. Import new materials
    rows = [
        {
            "material_code": "TEST-MAT-001",
            "material_name": "Test Resistor 100k",
            "material_description": "Precision 100k ohm resistor",
            "base_uom": "EA",
            "material_group": "ELECTRONICS",
            "is_batch_managed": "false",
            "is_serial_managed": "true",
            "reorder_level": "50",
            "shelf_life_days": "365",
            "remarks": "Imported via test",
        },
        {
            "material_code": "TEST-MAT-002",
            "material_name": "Test Capacitor 10uF",
            "material_description": "Ceramic capacitor",
            "base_uom": "EA",
            "material_group": "ELECTRONICS",
            "is_batch_managed": "true",
            "is_serial_managed": "false",
            "reorder_level": "100",
            "shelf_life_days": "",
            "remarks": "",
        },
    ]

    result = svc.import_materials(rows, actor_user_id=actor_id)
    assert result.summary.total_rows == 2
    assert result.summary.success_count == 2
    assert result.summary.failed_count == 0

    # Verify in DB
    mat1 = db.query(Material).filter(Material.material_code == "TEST-MAT-001").first()
    assert mat1 is not None
    assert mat1.material_name == "Test Resistor 100k"
    assert mat1.base_uom == "EA"
    assert mat1.is_serial_managed is True
    assert mat1.reorder_level == 50

    # 2. Upsert existing material + add new material in same import
    update_rows = [
        {
            "material_code": "TEST-MAT-001",
            "material_name": "Test Resistor 100k Updated",
            "material_description": "Updated description",
            "base_uom": "EA",
            "material_group": "COMPONENTS",
            "is_batch_managed": "false",
            "is_serial_managed": "false",
            "reorder_level": "75",
            "shelf_life_days": "730",
            "remarks": "Updated via test",
        },
        {
            "material_code": "TEST-MAT-003",
            "material_name": "Test Diode",
            "material_description": "Switching diode",
            "base_uom": "EA",
            "material_group": "ELECTRONICS",
            "is_batch_managed": "false",
            "is_serial_managed": "false",
            "reorder_level": "200",
            "shelf_life_days": "",
            "remarks": "",
        },
    ]

    result2 = svc.import_materials(update_rows, actor_user_id=actor_id)
    assert result2.summary.total_rows == 2
    assert result2.summary.success_count == 2
    assert result2.summary.failed_count == 0

    # Verify updated fields
    mat1_updated = db.query(Material).filter(Material.material_code == "TEST-MAT-001").first()
    assert mat1_updated.material_name == "Test Resistor 100k Updated"
    assert mat1_updated.material_group == "COMPONENTS"
    assert mat1_updated.reorder_level == 75

    # 3. Validation failure
    invalid_rows = [
        {
            "material_code": "",  # missing required code
            "material_name": "Missing Code Item",
            "base_uom": "EA",
        },
        {
            "material_code": "TEST-MAT-ERR",
            "material_name": "Invalid Reorder",
            "base_uom": "EA",
            "reorder_level": "NOT_A_NUMBER",
        },
    ]

    result3 = svc.import_materials(invalid_rows, actor_user_id=actor_id)
    assert result3.summary.total_rows == 2
    assert result3.summary.success_count == 0
    assert result3.summary.failed_count == 2
    assert len(result3.errors) == 2
    assert result3.error_workbook_base64 is not None


def test_export_materials(db: Session):
    svc = WarehouseOpsService(db)
    actor_id = uuid.uuid4()
    svc.import_materials([
        {
            "material_code": "EXPORT-001",
            "material_name": "Export Item One",
            "base_uom": "EA",
        }
    ], actor_user_id=actor_id)

    data = svc.export_materials()
    assert data is not None
    wb = openpyxl.load_workbook(io.BytesIO(data))
    assert "materials" in wb.sheetnames
    ws = wb["materials"]
    headers = [cell.value for cell in ws[1]]
    assert "material_code" in headers
    assert "material_name" in headers
    assert "base_uom" in headers
    assert ws.max_row >= 2
