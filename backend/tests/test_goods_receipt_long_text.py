import pytest
from datetime import date
from decimal import Decimal
from pydantic import ValidationError
from modules.warehouse.schema import GoodsReceiptCreateRequest, GoodsReceiptItemCreateRequest


def test_goods_receipt_accepts_up_to_500_characters():
    text_500 = "A" * 500

    item = GoodsReceiptItemCreateRequest(
        material_code="MAT-RAW-01",
        material_name="Raw Material",
        material_description=text_500,
        quantity=Decimal("100"),
        uom="KG",
        item_text=text_500,
    )
    assert len(item.material_description) == 500
    assert len(item.item_text) == 500

    req = GoodsReceiptCreateRequest(
        posting_date=date.today(),
        document_date=date.today(),
        plant_code="PLANT-01",
        warehouse_code="WH-MAIN",
        supplier_code="SUP-01",
        remarks=text_500,
        items=[item],
    )
    assert len(req.remarks) == 500


def test_goods_receipt_rejects_more_than_500_characters():
    text_501 = "A" * 501

    # 1. Reject >500 char on line item text
    with pytest.raises(ValidationError) as exc:
        GoodsReceiptItemCreateRequest(
            material_code="MAT-RAW-01",
            quantity=Decimal("100"),
            uom="KG",
            item_text=text_501,
        )
    assert "item_text" in str(exc.value)

    # 2. Reject >500 char on material description
    with pytest.raises(ValidationError) as exc:
        GoodsReceiptItemCreateRequest(
            material_code="MAT-RAW-01",
            quantity=Decimal("100"),
            uom="KG",
            material_description=text_501,
        )
    assert "material_description" in str(exc.value)

    # 3. Reject >500 char on header remarks
    item = GoodsReceiptItemCreateRequest(
        material_code="MAT-RAW-01",
        quantity=Decimal("100"),
        uom="KG",
    )
    with pytest.raises(ValidationError) as exc:
        GoodsReceiptCreateRequest(
            posting_date=date.today(),
            document_date=date.today(),
            plant_code="PLANT-01",
            warehouse_code="WH-MAIN",
            supplier_code="SUP-01",
            remarks=text_501,
            items=[item],
        )
    assert "remarks" in str(exc.value)
