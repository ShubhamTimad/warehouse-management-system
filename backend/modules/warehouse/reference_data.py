from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.warehouse.model import MovementType

DEFAULT_MOVEMENT_TYPES: tuple[tuple[str, str, str, str], ...] = (
    ("WMSD-101", "Goods Receipt", "IN", "GOODS_RECEIPT"),
    ("WMSD-201", "Issue to Order", "OUT", "ISSUE"),
    ("WMSD-122", "Return Movement", "IN", "RETURN"),
    ("WMSD-311", "Bin Transfer", "TRANSFER", "TRANSFER"),
    ("WMSD-351", "Plant Transfer", "TRANSFER", "TRANSFER"),
    ("WMSD-561", "Opening Balance", "IN", "OPENING"),
    ("WMSD-701", "Physical Inventory Gain", "IN", "ADJUSTMENT"),
    ("WMSD-702", "Physical Inventory Loss", "OUT", "ADJUSTMENT"),
)


def ensure_default_movement_types(db: Session) -> int:
    """Insert standard WMS movement types when missing (idempotent)."""
    created = 0
    for code, name, direction, reference_type in DEFAULT_MOVEMENT_TYPES:
        existing = db.scalar(select(MovementType).where(MovementType.movement_code == code))
        if existing is not None:
            continue
        db.add(
            MovementType(
                movement_code=code,
                movement_name=name,
                direction=direction,
                reference_type=reference_type,
                is_active=True,
            )
        )
        created += 1

    if created:
        db.commit()
    return created
