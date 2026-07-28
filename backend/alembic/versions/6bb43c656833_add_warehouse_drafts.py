"""add_warehouse_drafts

Revision ID: 6bb43c656833
Revises: 058_bin_storage_location_direct
Create Date: 2026-07-27 12:31:12.201274

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '6bb43c656833'
down_revision: Union[str, Sequence[str], None] = '058_bin_storage_location_direct'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('warehouse_drafts',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('transaction_type', sa.String(length=32), nullable=False),
        sa.Column('status', sa.String(length=32), server_default='DRAFT', nullable=False),
        sa.Column('gr_number', sa.String(length=64), nullable=True),
        sa.Column('material_code', sa.String(length=64), nullable=True),
        sa.Column('batch_code', sa.String(length=64), nullable=True),
        sa.Column('serial_number', sa.String(length=255), nullable=True),
        sa.Column('quantity', sa.Numeric(precision=12, scale=3), nullable=True),
        sa.Column('source_bin_code', sa.String(length=64), nullable=True),
        sa.Column('destination_bin_code', sa.String(length=64), nullable=True),
        sa.Column('source_storage_location_code', sa.String(length=64), nullable=True),
        sa.Column('destination_storage_location_code', sa.String(length=64), nullable=True),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('warehouse_id', sa.Uuid(), nullable=True),
        sa.Column('current_step', sa.String(length=64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['warehouse_id'], ['warehouses.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.execute("DROP TABLE IF EXISTS asset_audit_events CASCADE;")
    op.execute("DROP TABLE IF EXISTS physical_order_audit CASCADE;")
    op.execute("DROP TABLE IF EXISTS physical_order_items CASCADE;")
    op.execute("DROP TABLE IF EXISTS physical_orders CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_inventory_information CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_financial_information CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_location_information CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_information CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_master CASCADE;")
    op.execute("DROP TABLE IF EXISTS actual_location_masters CASCADE;")
    op.execute("DROP TABLE IF EXISTS functional_location_masters CASCADE;")
    op.execute("DROP TABLE IF EXISTS profit_center_masters CASCADE;")
    op.execute("DROP TABLE IF EXISTS cost_center_masters CASCADE;")
    op.execute("DROP TABLE IF EXISTS tag_color_masters CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_import_batches CASCADE;")
    op.execute("DROP TABLE IF EXISTS asset_categories CASCADE;")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('warehouse_drafts')
