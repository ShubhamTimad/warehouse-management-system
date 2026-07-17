from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, Uuid, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class Rack(Base):
    __tablename__ = "racks"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    rack_code: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        index=True,
    )

    rack_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    aisle_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(
            "aisles.id",
            ondelete="RESTRICT",
        ),
        nullable=False,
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

    aisle = relationship("Aisle")
    station = relationship(
        "Station",
        secondary="aisles",
        primaryjoin="Rack.aisle_id == Aisle.id",
        secondaryjoin="Aisle.station_id == Station.id",
        viewonly=True,
        uselist=False,
    )

    @property
    def station_id(self) -> uuid.UUID | None:
        if self.station is not None:
            return self.station.id
        if self.aisle is None:
            return None
        return self.aisle.station_id
