"""Material Master list uses a slim row shape (no image/attachments)."""

import sys
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules.warehouse.schema import MaterialListItemPublic, MaterialPublic


def test_material_list_item_excludes_heavy_fields():
    row = MaterialListItemPublic(
        id=uuid4(),
        material_code="MAT-1",
        material_name="Widget",
        base_uom="EA",
        reorder_level=Decimal("5"),
        available_qty=Decimal("12"),
        stock_status="Sufficient Stock",
    )
    payload = row.model_dump()
    assert "image_url" not in payload
    assert "attachment_url" not in payload
    assert "attachment_name" not in payload
    assert "material_description" not in payload
    assert "is_batch_managed" not in payload
    assert payload["material_code"] == "MAT-1"
    assert payload["available_qty"] == Decimal("12")


def test_material_public_still_has_detail_fields():
    row = MaterialPublic(
        id=uuid4(),
        material_code="MAT-1",
        material_name="Widget",
        base_uom="EA",
        is_batch_managed=False,
        is_serial_managed=False,
        image_url="https://example.com/a.png",
        attachment_url="https://example.com/a.pdf",
        attachment_name="spec.pdf",
    )
    assert row.image_url
    assert row.attachment_url
