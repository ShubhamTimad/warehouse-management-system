"""
Packaging and batch-wise label printing copy calculation service.
"""

from decimal import Decimal
from typing import Any
from pydantic import BaseModel


class PackageCopyInfo(BaseModel):
    pack_number: int
    total_packs: int
    quantity: Decimal
    is_partial: bool
    label_text: str


class PackagingBreakdownResult(BaseModel):
    full_packs: int
    partial_quantity: Decimal
    total_copies: int
    packages: list[PackageCopyInfo]


PACKAGING_TYPES = [
    {"code": "PIECE", "label": "Piece / Each", "base_uom": "PCS", "default_unit": 1},
    {"code": "CASE", "label": "Case / Box / Carton", "base_uom": "PCS", "default_unit": 100},
    {"code": "BAG", "label": "Bag", "base_uom": "PCS", "default_unit": 100},
    {"code": "CRATE", "label": "Crate", "base_uom": "PCS", "default_unit": 500},
    {"code": "PALLET", "label": "Pallet", "base_uom": "CASE", "default_unit": 10},
    {"code": "DRUM", "label": "Drum", "base_uom": "L", "default_unit": 200},
    {"code": "BARREL", "label": "Barrel", "base_uom": "L", "default_unit": 150},
    {"code": "BOTTLE", "label": "Bottle", "base_uom": "L", "default_unit": 1},
    {"code": "CAN", "label": "Can / Jerrycan", "base_uom": "L", "default_unit": 20},
    {"code": "BUNDLE", "label": "Bundle", "base_uom": "PCS", "default_unit": 10},
    {"code": "ROLL", "label": "Roll / Coil", "base_uom": "M", "default_unit": 500},
    {"code": "SACK", "label": "Sack", "base_uom": "KG", "default_unit": 50},
    {"code": "TOTE", "label": "Tote / Bin / IBC", "base_uom": "PCS", "default_unit": 50},
]


def calculate_packaging_breakdown(
    total_quantity: Decimal | float | int,
    unit_per_pack: Decimal | float | int | None,
    pack_type: str = "CASE",
) -> PackagingBreakdownResult:
    """
    Computes full packages, remainder/partial pack, and total label copies.
    """
    total_qty = Decimal(str(total_quantity)) if total_quantity is not None else Decimal("0")
    pack_size = Decimal(str(unit_per_pack)) if unit_per_pack is not None else Decimal("0")

    if total_qty <= Decimal("0"):
        return PackagingBreakdownResult(
            full_packs=0,
            partial_quantity=Decimal("0"),
            total_copies=0,
            packages=[],
        )

    if pack_size <= Decimal("0"):
        return PackagingBreakdownResult(
            full_packs=1,
            partial_quantity=Decimal("0"),
            total_copies=1,
            packages=[
                PackageCopyInfo(
                    pack_number=1,
                    total_packs=1,
                    quantity=total_qty,
                    is_partial=False,
                    label_text=f"{pack_type} 1 of 1 ({total_qty})",
                )
            ],
        )

    full_packs = int(total_qty // pack_size)
    partial_quantity = total_qty % pack_size
    has_partial = partial_quantity > Decimal("0")
    total_copies = full_packs + (1 if has_partial else 0)

    packages: list[PackageCopyInfo] = []
    for i in range(1, full_packs + 1):
        packages.append(
            PackageCopyInfo(
                pack_number=i,
                total_packs=total_copies,
                quantity=pack_size,
                is_partial=False,
                label_text=f"{pack_type} {i} of {total_copies} ({pack_size})",
            )
        )

    if has_partial:
        packages.append(
            PackageCopyInfo(
                pack_number=total_copies,
                total_packs=total_copies,
                quantity=partial_quantity,
                is_partial=True,
                label_text=f"{pack_type} {total_copies} of {total_copies} ({partial_quantity} - Partial)",
            )
        )

    return PackagingBreakdownResult(
        full_packs=full_packs,
        partial_quantity=partial_quantity,
        total_copies=total_copies,
        packages=packages,
    )
