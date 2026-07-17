"""Drop storage types and create station aisle rack

Revision ID: fdf435dd6a73
Revises: 057
Create Date: 2026-07-14 17:30:06.200708

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'fdf435dd6a73'
down_revision: Union[str, Sequence[str], None] = '057'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create stations, aisles, racks

    op.create_table('stations',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('station_code', sa.String(length=64), nullable=False),
        sa.Column('station_name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('storage_location_id', sa.Uuid(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['storage_location_id'], ['storage_locations.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_stations_station_code'), 'stations', ['station_code'], unique=False)
    op.create_index(op.f('ix_stations_storage_location_id'), 'stations', ['storage_location_id'], unique=False)

    op.create_table('aisles',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('aisle_code', sa.String(length=64), nullable=False),
        sa.Column('aisle_name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('station_id', sa.Uuid(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['station_id'], ['stations.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_aisles_aisle_code'), 'aisles', ['aisle_code'], unique=False)
    op.create_index(op.f('ix_aisles_station_id'), 'aisles', ['station_id'], unique=False)

    op.create_table('racks',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('rack_code', sa.String(length=64), nullable=False),
        sa.Column('rack_name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('aisle_id', sa.Uuid(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['aisle_id'], ['aisles.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_racks_rack_code'), 'racks', ['rack_code'], unique=False)
    op.create_index(op.f('ix_racks_aisle_id'), 'racks', ['aisle_id'], unique=False)

    op.create_table('levels',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('level_code', sa.String(length=64), nullable=False),
        sa.Column('level_name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('rack_id', sa.Uuid(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['rack_id'], ['racks.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_levels_level_code'), 'levels', ['level_code'], unique=False)
    op.create_index(op.f('ix_levels_rack_id'), 'levels', ['rack_id'], unique=False)

    # 2. Modify bins to point to levels instead of storage_types
    # First drop constraint and columns on bins
    op.drop_constraint('uq_bin_storage_type_code', 'bins', type_='unique')
    op.drop_constraint('bins_storage_type_id_fkey', 'bins', type_='foreignkey')
    op.drop_index(op.f('ix_bins_storage_type_id'), table_name='bins')
    op.drop_column('bins', 'storage_type_id')

    # Add level_id
    op.add_column('bins', sa.Column('level_id', sa.Uuid(), nullable=True))
    op.create_foreign_key('bins_level_id_fkey', 'bins', 'levels', ['level_id'], ['id'], ondelete='RESTRICT')
    op.create_index(op.f('ix_bins_level_id'), 'bins', ['level_id'], unique=False)

    # 3. Drop storage_type_id from inventory_quants
    op.drop_constraint('inventory_quants_storage_type_id_fkey', 'inventory_quants', type_='foreignkey')
    op.drop_index(op.f('ix_inventory_quants_storage_type_id'), table_name='inventory_quants')
    op.drop_column('inventory_quants', 'storage_type_id')

    # 4. Drop storage_types
    op.drop_table('storage_types')

def downgrade() -> None:
    pass

