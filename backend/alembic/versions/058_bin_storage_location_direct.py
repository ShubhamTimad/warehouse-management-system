"""Move bins to direct storage location relation.

Revision ID: 058_bin_storage_location_direct
Revises: fdf435dd6a73
Create Date: 2026-07-17 17:20:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "058_bin_storage_location_direct"
down_revision: Union[str, Sequence[str], None] = "fdf435dd6a73"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "bins",
        sa.Column("storage_location_id", sa.Uuid(), nullable=True),
    )
    op.create_foreign_key(
        "bins_storage_location_id_fkey",
        "bins",
        "storage_locations",
        ["storage_location_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index(
        op.f("ix_bins_storage_location_id"),
        "bins",
        ["storage_location_id"],
        unique=False,
    )

    # Backfill bins that have a complete, valid hierarchy.
    op.execute(
        """
        UPDATE bins AS b
        SET storage_location_id = s.storage_location_id
        FROM levels AS l
        JOIN racks AS r ON r.id = l.rack_id
        JOIN aisles AS a ON a.id = r.aisle_id
        JOIN stations AS s ON s.id = a.station_id
        WHERE b.level_id = l.id
          AND b.storage_location_id IS NULL
        """
    )

    connection = op.get_bind()
    missing_bins = connection.execute(
        sa.text(
            """
            SELECT id, bin_code, bin_name
            FROM bins
            WHERE storage_location_id IS NULL
            ORDER BY bin_code, bin_name
            """
        )
    ).fetchall()

    if missing_bins:
        details = ", ".join(
            f"{row.bin_code} ({row.bin_name}, id={row.id})"
            for row in missing_bins
        )
        raise RuntimeError(
            "Cannot migrate bins: storage_location_id could not be "
            f"determined for {len(missing_bins)} bin(s): {details}. "
            "Assign each bin to its correct storage location before "
            "retrying the migration."
        )

    op.alter_column(
        "bins",
        "storage_location_id",
        existing_type=sa.Uuid(),
        nullable=False,
    )

    op.execute(
        """
        DO $$
        DECLARE
            constraint_name text;
        BEGIN
            SELECT con.conname
            INTO constraint_name
            FROM pg_constraint AS con
            JOIN pg_class AS rel ON rel.oid = con.conrelid
            JOIN pg_attribute AS att
              ON att.attrelid = rel.oid
             AND att.attnum = ANY(con.conkey)
            WHERE rel.relname = 'bins'
              AND con.contype = 'f'
              AND att.attname = 'level_id'
            LIMIT 1;

            IF constraint_name IS NOT NULL THEN
                EXECUTE format(
                    'ALTER TABLE bins DROP CONSTRAINT %I',
                    constraint_name
                );
            END IF;
        END
        $$;
        """
    )

    op.drop_column("bins", "level_id")

def downgrade() -> None:
    raise NotImplementedError(
        "Downgrade is not supported because direct bin-to-storage-location "
        "assignments cannot be losslessly restored to levels."
    )
