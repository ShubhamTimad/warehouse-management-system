"""Goods receipt list should serialize headers without requiring loaded items."""

import sys
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules.warehouse.services.goods_receipts import _serialize_goods_receipt_list_row


def test_serialize_goods_receipt_list_row_without_items():
    plant = SimpleNamespace(code="P100", name="Plant")
    warehouse = SimpleNamespace(warehouse_code="WH01", warehouse_name="Main")
    supplier = SimpleNamespace(supplier_code="V1", supplier_name="Vendor")
    document = SimpleNamespace(
        id=uuid4(),
        document_no="GR-1",
        document_type="GOODS_RECEIPT",
        status="OPEN",
        plant_id=1,
        plant=plant,
        warehouse_id=uuid4(),
        warehouse=warehouse,
        source_system="WMS",
        external_reference_no="REF-1",
        meta_json={"po_no": "PO-9", "reference_no": "ASN-1"},
        posting_date=date(2026, 4, 18),
        document_date=date(2026, 4, 17),
        supplier_id=uuid4(),
        supplier=supplier,
        requested_by_user_id=7,
        approved_by_user_id=None,
        remarks="note",
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
        # Intentionally no .items — list path must not need them.
    )

    row = _serialize_goods_receipt_list_row(
        service=SimpleNamespace(),
        document=document,
        item_count=3,
        open_item_count=2,
        total_quantity=Decimal("15.5"),
        quantity_uom="EA",
        material_codes=["MAT-B", "MAT-A"],
    )

    assert row.document_no == "GR-1"
    assert row.item_count == 3
    assert row.open_item_count == 2
    assert row.total_quantity == Decimal("15.5")
    assert row.quantity_uom == "EA"
    assert row.material_codes == ["MAT-A", "MAT-B"]
    assert row.movement_codes == []
    assert row.po_no == "PO-9"
    assert row.plant_code == "P100"
    assert row.warehouse_code == "WH01"
    assert row.supplier_name == "Vendor"
