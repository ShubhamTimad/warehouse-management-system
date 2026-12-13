from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, Uuid, false, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class Warehouse(Base):
    __tablename__ = "warehouses"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    warehouse_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    warehouse_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    plant_id: Mapped[int] = mapped_column(
        ForeignKey("org_units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
    )
    is_quality_inspection_enabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=false(),
        default=False,
    )
    is_rfid_enabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=false(),
        default=False,
    )
    material_scan_mode: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        server_default="SCANNER_CODE",
        default="SCANNER_CODE",
    )
    bin_scan_mode: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        server_default="SCANNER_CODE",
        default="SCANNER_CODE",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    plant = relationship("OrgUnit")
    roles = relationship(
        "Role",
        secondary="role_warehouses",
        back_populates="warehouses",
    )
