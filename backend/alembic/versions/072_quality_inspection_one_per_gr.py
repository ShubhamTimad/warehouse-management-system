"""Allow one Quality Inspection number (inspection_no) per Goods Receipt across all line items.

Revision ID: 072_qi_one_per_gr
Revises: 071_user_created_add_reset_link
Create Date: 2026-12-03
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "072_qi_one_per_gr"
down_revision: Union[str, Sequence[str], None] = "071_user_created_add_reset_link"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    for idx in inspector.get_indexes("quality_inspections"):
        if idx.get("name") == "ix_quality_inspections_inspection_no" and idx.get("unique"):
            op.drop_index("ix_quality_inspections_inspection_no", table_name="quality_inspections")
            op.create_index(
                "ix_quality_inspections_inspection_no",
                "quality_inspections",
                ["inspection_no"],
                unique=False,
            )
            break

    for uc in inspector.get_unique_constraints("quality_inspections"):
        if uc.get("column_names") == ["inspection_no"] and uc.get("name"):
            op.drop_constraint(uc["name"], "quality_inspections", type_="unique")

    op.execute(
        sa.text(
            """
            WITH ranked AS (
                SELECT
                    id,
                    FIRST_VALUE(inspection_no) OVER (
                        PARTITION BY document_id
                        ORDER BY created_at ASC, inspection_no ASC
                    ) AS primary_inspection_no
                FROM quality_inspections
            )
            UPDATE quality_inspections qi
               SET inspection_no = ranked.primary_inspection_no
              FROM ranked
             WHERE qi.id = ranked.id
               AND qi.inspection_no <> ranked.primary_inspection_no
            """
        )
    )


def downgrade() -> None:
    pass
