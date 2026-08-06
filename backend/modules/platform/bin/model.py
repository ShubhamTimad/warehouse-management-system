from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, Uuid, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class Bin(Base):
    __tablename__ = "bins"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    bin_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        index=True,
    )

    bin_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    storage_location_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(
            "storage_locations.id",
            ondelete="RESTRICT",
        ),
        nullable=False,
        index=True,
    )

    rack_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(
            "racks.id",
            ondelete="SET NULL",
        ),
        nullable=True,
        index=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=true(),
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

    storage_location = relationship("StorageLocation")
    rack = relationship("Rack")

    @property
    def warehouse(self):
        if self.storage_location is None:
            return None
        return self.storage_location.warehouse

    @property
    def plant(self):
        warehouse = self.warehouse
        if warehouse is None:
            return None
        return warehouse.plant
