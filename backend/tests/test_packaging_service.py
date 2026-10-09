from decimal import Decimal
from modules.warehouse.services.packaging_service import calculate_packaging_breakdown


def test_packaging_exact_division():
    result = calculate_packaging_breakdown(
        total_quantity=Decimal("1000"),
        unit_per_pack=Decimal("100"),
        pack_type="CASE",
    )
    assert result.full_packs == 10
    assert result.partial_quantity == Decimal("0")
    assert result.total_copies == 10
    assert len(result.packages) == 10
    assert result.packages[0].label_text == "CASE 1 of 10 (100)"
    assert result.packages[9].label_text == "CASE 10 of 10 (100)"


def test_packaging_with_remainder():
    result = calculate_packaging_breakdown(
        total_quantity=Decimal("1050"),
        unit_per_pack=Decimal("100"),
        pack_type="CASE",
    )
    assert result.full_packs == 10
    assert result.partial_quantity == Decimal("50")
    assert result.total_copies == 11
    assert len(result.packages) == 11
    assert result.packages[10].is_partial is True
    assert result.packages[10].quantity == Decimal("50")
    assert "Partial" in result.packages[10].label_text
