import uuid
from modules.platform.rack.schema import (
    RackWithBinsGenerateRequest,
    RackWithBinsGenerateResponse,
    GeneratedBinItem,
    WarehouseMapLayoutSaveRequest,
)


def test_rack_with_bins_generate_schema_validation():
    loc_id = uuid.uuid4()
    req = RackWithBinsGenerateRequest(
        rack_code="rk-test-01",
        rack_name="Test Rack 01",
        storage_location_id=loc_id,
        levels=["A", "B", "C"],
        bays_per_level=4,
    )
    # Normalized uppercase
    assert req.rack_code == "RK-TEST-01"
    assert req.rack_name == "Test Rack 01"
    assert len(req.levels) == 3
    assert req.bays_per_level == 4


def test_warehouse_map_layout_save_schema():
    payload = {
        "layout_data": {
            "racks": {
                "rk-1": {"x": 100, "y": 200, "width": 160, "height": 70, "orientation": "horizontal"}
            },
            "gridSettings": {"gridSize": 20},
        }
    }
    req = WarehouseMapLayoutSaveRequest(**payload)
    assert "rk-1" in req.layout_data["racks"]
    assert req.layout_data["racks"]["rk-1"]["x"] == 100

