"""QI list uses a slim row shape without checklist meta."""

import sys
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules.warehouse.services.quality_inspections import serialize_quality_inspection_list_item


def test_serialize_quality_inspection_list_item_is_slim():
    now = datetime.now(UTC)
    record = SimpleNamespace(
        id=uuid4(),
        inspection_no="QI-1",
        document_id=uuid4(),
        document_item_id=uuid4(),
        warehouse_id=uuid4(),
        received_qty=Decimal("10"),
        accepted_qty=Decimal("0"),
        rejected_qty=Decimal("0"),
        uom="EA",
        status="PENDING",
        remarks=None,
        inspected_at=None,
        created_at=now,
        document=SimpleNamespace(
            document_no="GR-1",
            external_reference_no=None,
            meta_json={"po_no": "PO-1"},
        ),
        document_item=SimpleNamespace(line_no=10),
        warehouse=SimpleNamespace(warehouse_code="WH01"),
        supplier=SimpleNamespace(supplier_code="S1", supplier_name="Supplier"),
        material=SimpleNamespace(material_code="MAT-1", material_name="Widget"),
        supplier_return_document=None,
        inspected_by=None,
    )

    row = serialize_quality_inspection_list_item(record)
    payload = row.model_dump()
    assert "meta_json" not in payload
    assert "plant_id" not in payload
    assert "batch_id" not in payload
    assert payload["document_no"] == "GR-1"
    assert payload["material_code"] == "MAT-1"
    assert payload["po_no"] == "PO-1"
    assert payload["status"] == "PENDING"
