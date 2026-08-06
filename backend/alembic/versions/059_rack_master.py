"""Create racks master table and add rack_id to bins.

Revision ID: 059_rack_master
Revises: 6bb43c656833
Create Date: 2026-08-06 14:15:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "059_rack_master"
down_revision: Union[str, Sequence[str], None] = "6bb43c656833"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create or replace racks table
    op.execute(
        """
        DO $$
        BEGIN
            -- If an old legacy racks table exists without storage_location_id, drop it
            IF EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'racks'
            ) AND NOT EXISTS (
                SELECT 1 FROM information_schema.columns WHERE table_name = 'racks' AND column_name = 'storage_location_id'
            ) THEN
                DROP TABLE racks CASCADE;
            END IF;

            -- Create the new racks table if it doesn't exist
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'racks'
            ) THEN
                CREATE TABLE racks (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    rack_code VARCHAR(64) NOT NULL,
                    rack_name VARCHAR(255) NOT NULL,
                    description TEXT NULL,
                    storage_location_id UUID NOT NULL REFERENCES storage_locations(id) ON DELETE RESTRICT,
                    is_active BOOLEAN NOT NULL DEFAULT true,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                    CONSTRAINT uq_rack_sl_code UNIQUE (storage_location_id, rack_code)
                );
            END IF;

            -- Ensure storage_location_id index
            IF NOT EXISTS (
                SELECT 1 FROM pg_indexes WHERE tablename = 'racks' AND indexname = 'ix_racks_storage_location_id'
            ) THEN
                CREATE INDEX ix_racks_storage_location_id ON racks (storage_location_id);
            END IF;

            -- Ensure rack_code index
            IF NOT EXISTS (
                SELECT 1 FROM pg_indexes WHERE tablename = 'racks' AND indexname = 'ix_racks_rack_code'
            ) THEN
                CREATE INDEX ix_racks_rack_code ON racks (rack_code);
            END IF;

            -- 2. Add rack_id column to bins table if it does not exist
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns 
                WHERE table_name = 'bins' AND column_name = 'rack_id'
            ) THEN
                ALTER TABLE bins ADD COLUMN rack_id UUID NULL REFERENCES racks(id) ON DELETE SET NULL;
                CREATE INDEX ix_bins_rack_id ON bins (rack_id);
            END IF;
        END
        $$;
        """
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_bins_rack_id"), table_name="bins")
    op.drop_constraint("bins_rack_id_fkey", "bins", type_="foreignkey")
    op.drop_column("bins", "rack_id")
    op.drop_index(op.f("ix_racks_storage_location_id"), table_name="racks")
    op.drop_index(op.f("ix_racks_rack_code"), table_name="racks")
    op.drop_table("racks")
