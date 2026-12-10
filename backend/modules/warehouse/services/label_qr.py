"""Single source of truth for label QR text.

Used by label printing, reprint and the print-preview endpoint so every
QR shown in the app is built the same way from the same data.
"""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal


def format_label_quantity(value) -> str:
    if value is None:
        return "0"
    rendered = format(Decimal(str(value)), "f")
    if "." in rendered:
        rendered = rendered.rstrip("0").rstrip(".")
    return rendered or "0"


def format_posting_date(value: date | datetime | None) -> str:
    if value is None:
        return "-"
    if isinstance(value, datetime):
        value = value.date()
    return value.strftime("%d/%m/%Y")


def build_label_qr_text(
    *,
    material_code: str | None,
    material_name: str | None,
    quantity,
    uom: str | None,
    supplier_name: str | None,
    posting_date: date | datetime | None,
    serial_no: str | None,
    batch_code: str | None,
    timestamp: datetime | None,
) -> str:
    qty_text = f"{format_label_quantity(quantity)} {uom}".strip() if quantity is not None else "-"
    lines = [
        f"MATERIAL CODE: {material_code or '-'}",
        f"MATERIAL DESCRIPTION: {material_name or '-'}",
        f"QUANTITY: {qty_text}",
        f"SUPPLIER: {supplier_name or '-'}",
        f"POSTING DATE: {format_posting_date(posting_date)}",
    ]
    if serial_no:
        lines.append(f"SERIAL NO: {serial_no.strip()}")
    elif batch_code:
        lines.append(f"BATCH: {batch_code.strip()}")
    if timestamp is not None:
        lines.append(f"DATE: {timestamp.strftime('%d/%m/%Y')}")
        lines.append(f"TIME: {timestamp.strftime('%H:%M')}")
    return "\n".join(lines)


def split_into_packs(total: Decimal, pack_size: Decimal) -> list[Decimal]:
    """Full packs of pack_size plus a partial pack for any remainder."""
    if total <= 0 or pack_size <= 0:
        return [total]
    full_packs = int(total // pack_size)
    packs = [pack_size] * full_packs
    remainder = total - pack_size * full_packs
    if remainder > 0:
        packs.append(remainder)
    return packs
