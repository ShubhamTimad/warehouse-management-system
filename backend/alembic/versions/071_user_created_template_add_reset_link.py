"""Add reset_link to USER_CREATED email template.

Revision ID: 071_user_created_add_reset_link
Revises: 070_integration_logs
Create Date: 2026-11-24
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "071_user_created_add_reset_link"
down_revision: Union[str, Sequence[str], None] = "070_integration_logs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_RESET_LINK_BLOCK = r"""
{% if reset_link %}
<p>To choose or reset your password, click the button below:</p>
<p>
  <a
    href="{{reset_link}}"
    style="display:inline-block;padding:10px 18px;background:#d71920;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;"
  >
    Set / Reset Password
  </a>
</p>
<p>If the button does not work, copy and paste this URL into your browser:</p>
<p><a href="{{reset_link}}">{{reset_link}}</a></p>
{% endif %}
""".strip()


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE email_templates
               SET body_html = body_html || E'\\n\\n' || :append_block,
                   updated_at = CURRENT_TIMESTAMP
             WHERE event_code = 'USER_CREATED'
               AND body_html NOT LIKE '%reset_link%'
            """
        ).bindparams(append_block=_RESET_LINK_BLOCK)
    )


def downgrade() -> None:
    pass

