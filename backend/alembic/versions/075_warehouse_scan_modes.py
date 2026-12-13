"""Add material and bin scan modes to warehouses.

Revision ID: 075_warehouse_scan_modes
Revises: 074_label_current_bin_id
Create Date: 2026-12-13 17:30:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "075_warehouse_scan_modes"
down_revision: Union[str, Sequence[str], None] = "074_label_current_bin_id"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_DEFAULT_SCAN_MODE = "SCANNER_CODE"


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]

    if "material_scan_mode" not in columns:
        op.add_column(
            "warehouses",
            sa.Column(
                "material_scan_mode",
                sa.String(length=32),
                nullable=False,
                server_default=_DEFAULT_SCAN_MODE,
            ),
        )
    if "bin_scan_mode" not in columns:
        op.add_column(
            "warehouses",
            sa.Column(
                "bin_scan_mode",
                sa.String(length=32),
                nullable=False,
                server_default=_DEFAULT_SCAN_MODE,
            ),
        )

    op.execute(
        sa.text(
            """
            UPDATE warehouses
            SET material_scan_mode = 'RFID',
                bin_scan_mode = 'RFID'
            WHERE is_rfid_enabled IS TRUE
            """
        )
    )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    columns = [col["name"] for col in inspector.get_columns("warehouses")]
    if "bin_scan_mode" in columns:
        op.drop_column("warehouses", "bin_scan_mode")
    if "material_scan_mode" in columns:
        op.drop_column("warehouses", "material_scan_mode")
