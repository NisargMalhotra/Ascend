"""add user theme preference

Revision ID: c8f2a9d1e405
Revises: b7e4c1a9f203
Create Date: 2026-12-24 03:54:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.game_config import DEFAULT_THEME

revision: str = "c8f2a9d1e405"
down_revision: Union[str, None] = "b7e4c1a9f203"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_profiles",
        sa.Column(
            "theme",
            sa.String(length=32),
            server_default=DEFAULT_THEME,
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("user_profiles", "theme")
