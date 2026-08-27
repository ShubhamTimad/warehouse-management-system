"""Add stock_reservations and stock_reservation_audits tables.

Revision ID: 061_stock_reservations
Revises: 060_pi_and_serials
Create Date: 2026-08-25 22:10:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "061_stock_reservations"
down_revision: Union[str, Sequence[str], None] = "060_pi_and_serials"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            -- 1. Create stock_reservations table if not exists
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'stock_reservations'
            ) THEN
                CREATE TABLE stock_reservations (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    reservation_no VARCHAR(64) NOT NULL UNIQUE,
                    warehouse_order_id UUID NOT NULL REFERENCES warehouse_orders(id) ON DELETE CASCADE,
                    warehouse_order_item_id UUID NOT NULL REFERENCES warehouse_order_items(id) ON DELETE CASCADE,
                    plant_id INTEGER NOT NULL REFERENCES org_units(id) ON DELETE RESTRICT,
                    warehouse_id UUID NULL REFERENCES warehouses(id) ON DELETE SET NULL,
                    bin_id UUID NULL REFERENCES bins(id) ON DELETE SET NULL,
                    material_id UUID NOT NULL REFERENCES materials(id) ON DELETE RESTRICT,
                    batch_id UUID NULL REFERENCES material_batches(id) ON DELETE SET NULL,
                    storage_unit_id UUID NULL REFERENCES storage_units(id) ON DELETE SET NULL,
                    reserved_quantity NUMERIC(18, 3) NOT NULL,
                    issued_quantity NUMERIC(18, 3) NOT NULL DEFAULT 0,
                    open_quantity NUMERIC(18, 3) NOT NULL,
                    uom VARCHAR(32) NOT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'RESERVED',
                    remarks TEXT NULL,
                    created_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
                );
            END IF;

            -- Create indexes for stock_reservations
            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_reservation_no') THEN
                CREATE INDEX ix_stock_reservations_reservation_no ON stock_reservations (reservation_no);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_warehouse_order_id') THEN
                CREATE INDEX ix_stock_reservations_warehouse_order_id ON stock_reservations (warehouse_order_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_warehouse_order_item_id') THEN
                CREATE INDEX ix_stock_reservations_warehouse_order_item_id ON stock_reservations (warehouse_order_item_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_plant_id') THEN
                CREATE INDEX ix_stock_reservations_plant_id ON stock_reservations (plant_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_warehouse_id') THEN
                CREATE INDEX ix_stock_reservations_warehouse_id ON stock_reservations (warehouse_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_bin_id') THEN
                CREATE INDEX ix_stock_reservations_bin_id ON stock_reservations (bin_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_material_id') THEN
                CREATE INDEX ix_stock_reservations_material_id ON stock_reservations (material_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_batch_id') THEN
                CREATE INDEX ix_stock_reservations_batch_id ON stock_reservations (batch_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservations' AND indexname = 'ix_stock_reservations_status') THEN
                CREATE INDEX ix_stock_reservations_status ON stock_reservations (status);
            END IF;

            -- 2. Create stock_reservation_audits table if not exists
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.tables WHERE table_name = 'stock_reservation_audits'
            ) THEN
                CREATE TABLE stock_reservation_audits (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    stock_reservation_id UUID NOT NULL REFERENCES stock_reservations(id) ON DELETE CASCADE,
                    warehouse_order_number VARCHAR(64) NOT NULL,
                    material_code VARCHAR(64) NOT NULL,
                    action VARCHAR(32) NOT NULL,
                    previous_status VARCHAR(32) NULL,
                    new_status VARCHAR(32) NOT NULL,
                    previous_quantity NUMERIC(18, 3) NULL,
                    new_quantity NUMERIC(18, 3) NOT NULL,
                    change_quantity NUMERIC(18, 3) NOT NULL,
                    user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
                    remarks TEXT NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
                );
            END IF;

            -- Create indexes for stock_reservation_audits
            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservation_audits' AND indexname = 'ix_stock_reservation_audits_stock_reservation_id') THEN
                CREATE INDEX ix_stock_reservation_audits_stock_reservation_id ON stock_reservation_audits (stock_reservation_id);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservation_audits' AND indexname = 'ix_stock_reservation_audits_warehouse_order_number') THEN
                CREATE INDEX ix_stock_reservation_audits_warehouse_order_number ON stock_reservation_audits (warehouse_order_number);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservation_audits' AND indexname = 'ix_stock_reservation_audits_material_code') THEN
                CREATE INDEX ix_stock_reservation_audits_material_code ON stock_reservation_audits (material_code);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservation_audits' AND indexname = 'ix_stock_reservation_audits_action') THEN
                CREATE INDEX ix_stock_reservation_audits_action ON stock_reservation_audits (action);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'stock_reservation_audits' AND indexname = 'ix_stock_reservation_audits_created_at') THEN
                CREATE INDEX ix_stock_reservation_audits_created_at ON stock_reservation_audits (created_at);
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
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'stock_reservation_audits') THEN
                DROP TABLE stock_reservation_audits CASCADE;
            END IF;

            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'stock_reservations') THEN
                DROP TABLE stock_reservations CASCADE;
            END IF;
        END
        $$;
        """
    )
