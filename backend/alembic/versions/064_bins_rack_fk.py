"""Ensure bins.rack_id foreign key to racks.

Revision ID: 064_bins_rack_fk
Revises: 063_role_warehouses
Create Date: 2026-09-03 23:50:00.000000

"""

from typing import Sequence, Union

from alembic import op


revision: str = "064_bins_rack_fk"
down_revision: Union[str, Sequence[str], None] = "063_role_warehouses"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Column may already exist from 059 without the FK (e.g. restored dumps).
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'bins' AND column_name = 'rack_id'
            ) AND NOT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'bins_rack_id_fkey'
                  AND conrelid = 'bins'::regclass
            ) THEN
                -- Clear any orphan rack references before adding FK.
                UPDATE bins AS b
                SET rack_id = NULL
                WHERE b.rack_id IS NOT NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM racks AS r WHERE r.id = b.rack_id
                  );

                ALTER TABLE bins
                  ADD CONSTRAINT bins_rack_id_fkey
                  FOREIGN KEY (rack_id) REFERENCES racks(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM pg_indexes
                WHERE tablename = 'bins' AND indexname = 'ix_bins_rack_id'
            ) THEN
                CREATE INDEX ix_bins_rack_id ON bins (rack_id);
            END IF;
        END
        $$;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'bins_rack_id_fkey'
                  AND conrelid = 'bins'::regclass
            ) THEN
                ALTER TABLE bins DROP CONSTRAINT bins_rack_id_fkey;
            END IF;
        END
        $$;
        """
    )
