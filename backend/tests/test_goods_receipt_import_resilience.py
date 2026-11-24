import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from unittest.mock import MagicMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from modules.platform.imports.error_workbook import field_from_message
from modules.warehouse.services.goods_receipts import GOODS_RECEIPT_IMPORT_HEADERS


def test_field_from_message_semantic_mapping():
    headers = GOODS_RECEIPT_IMPORT_HEADERS

    assert field_from_message("Plant 'ENP-P01' not found", headers) == "plant_code"
    assert field_from_message("Warehouse 'P01-WH01' not found", headers) == "warehouse_code"
    assert field_from_message("Supplier 'SUP002' not found", headers) == "supplier_code"
    assert field_from_message("Material 'EP2026' not found", headers) == "material_code"
    assert field_from_message("Goods receipt document 'GR-123' already exists in WMS.", headers) == "document_no"
    assert field_from_message("quantity must be greater than zero", headers) == "quantity"
    assert field_from_message("Posting date cannot be later than the current date.", headers) == "posting_date"


if __name__ == "__main__":
    test_field_from_message_semantic_mapping()
    print("✓ All import resilience tests passed!")

