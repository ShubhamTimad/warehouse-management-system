"""Add shelf_life_days, reorder_level, and image_url to materials.

Revision ID: 062_material_fields
Revises: 061_stock_reservations
Create Date: 2026-08-26 14:40:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "062_material_fields"
down_revision: Union[str, Sequence[str], None] = "061_stock_reservations"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'materials' AND column_name = 'shelf_life_days'
            ) THEN
                ALTER TABLE materials ADD COLUMN shelf_life_days INTEGER NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'materials' AND column_name = 'reorder_level'
            ) THEN
                ALTER TABLE materials ADD COLUMN reorder_level NUMERIC(14, 3) NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'materials' AND column_name = 'image_url'
            ) THEN
                ALTER TABLE materials ADD COLUMN image_url TEXT NULL;
            END IF;
        END $$;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE materials DROP COLUMN IF EXISTS shelf_life_days;
        ALTER TABLE materials DROP COLUMN IF EXISTS reorder_level;
        ALTER TABLE materials DROP COLUMN IF EXISTS image_url;
        """
    )
