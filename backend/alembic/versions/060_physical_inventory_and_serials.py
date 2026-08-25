"""Add physical inventory workflow fields and material serials table.

Revision ID: 060_physical_inventory_and_serials
Revises: 059_rack_master
Create Date: 2026-08-25 17:45:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "060_physical_inventory_and_serials"
down_revision: Union[str, Sequence[str], None] = "059_rack_master"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Update physical_inventory_documents table with missing approval/workflow columns
    op.execute(
        """
        DO $$
        BEGIN
            -- Add columns to physical_inventory_documents if they do not exist
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'approved_by_user_id') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN approved_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'approved_at') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN approved_at TIMESTAMP WITH TIME ZONE NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'rejected_by_user_id') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN rejected_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'rejected_at') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN rejected_at TIMESTAMP WITH TIME ZONE NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'rejection_reason') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN rejection_reason TEXT NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'posted_by_user_id') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN posted_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'posted_at') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN posted_at TIMESTAMP WITH TIME ZONE NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_documents' AND column_name = 'remarks') THEN
                ALTER TABLE physical_inventory_documents ADD COLUMN remarks TEXT NULL;
            END IF;

            -- 2. Update physical_inventory_items table with missing count/variance/audit columns
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'system_quantity') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN system_quantity NUMERIC(18, 3) NOT NULL DEFAULT 0;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'first_physical_quantity') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN first_physical_quantity NUMERIC(18, 3) NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'recount_quantity') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN recount_quantity NUMERIC(18, 3) NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'final_physical_quantity') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN final_physical_quantity NUMERIC(18, 3) NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'difference') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN difference NUMERIC(18, 3) NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'barcode') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN barcode VARCHAR(128) NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'recount_required') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN recount_required BOOLEAN NOT NULL DEFAULT false;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'recount_status') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN recount_status VARCHAR(32) NOT NULL DEFAULT 'NONE';
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'is_discrepancy') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN is_discrepancy BOOLEAN NOT NULL DEFAULT false;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'count_history') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN count_history TEXT NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'recounted_by_user_id') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN recounted_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL;
            END IF;

            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'physical_inventory_items' AND column_name = 'recounted_at') THEN
                ALTER TABLE physical_inventory_items ADD COLUMN recounted_at TIMESTAMP WITH TIME ZONE NULL;
            END IF;

            -- 3. Create material_serials table if not exists
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'material_serials'
            ) THEN
                CREATE TABLE material_serials (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    material_id UUID NOT NULL REFERENCES materials(id) ON DELETE RESTRICT,
                    serial_number VARCHAR(64) NOT NULL UNIQUE,
                    batch_id UUID NULL REFERENCES material_batches(id) ON DELETE SET NULL,
                    warehouse_id UUID NULL REFERENCES warehouses(id) ON DELETE SET NULL,
                    storage_location_id UUID NULL REFERENCES storage_locations(id) ON DELETE SET NULL,
                    bin_id UUID NULL REFERENCES bins(id) ON DELETE SET NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
                );
            END IF;

            -- Ensure material_serials indexes
            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_material_id') THEN
                CREATE INDEX ix_material_serials_material_id ON material_serials (material_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_serial_number') THEN
                CREATE INDEX ix_material_serials_serial_number ON material_serials (serial_number);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_batch_id') THEN
                CREATE INDEX ix_material_serials_batch_id ON material_serials (batch_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_warehouse_id') THEN
                CREATE INDEX ix_material_serials_warehouse_id ON material_serials (warehouse_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_storage_location_id') THEN
                CREATE INDEX ix_material_serials_storage_location_id ON material_serials (storage_location_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'material_serials' AND indexname = 'ix_material_serials_bin_id') THEN
                CREATE INDEX ix_material_serials_bin_id ON material_serials (bin_id);
            END IF;
        END
        $$;
        """
    )


def downgrade() -> None:
    # Downgrade drops
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'material_serials') THEN
                DROP TABLE material_serials CASCADE;
            END IF;
        END
        $$;
        """
    )
