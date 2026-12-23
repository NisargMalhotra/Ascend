"""replace emoji achievement icons with SVG icon keys

Revision ID: d9a3b7c2f510
Revises: c8f2a9d1e405
Create Date: 2026-12-24 04:55:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d9a3b7c2f510"
down_revision: Union[str, None] = "c8f2a9d1e405"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


NEW_ICONS: dict[str, str] = {
    "first_activity": "ach_first_activity",
    "momentum_3": "ach_momentum_3",
    "momentum_7": "ach_momentum_7",
    "momentum_30": "ach_momentum_30",
    "level_5": "ach_level_5",
    "level_10": "ach_level_10",
    "level_25": "ach_level_25",
    "first_study": "ach_first_study",
    "first_fitness": "ach_first_fitness",
    "first_hobby": "ach_first_hobby",
    "dsa_10": "ach_dsa_10",
    "dsa_50": "ach_dsa_50",
    "rank_d": "ach_rank_d",
    "rank_c": "ach_rank_c",
    "rank_b": "ach_rank_b",
    "rank_a": "ach_rank_a",
    "all_categories": "ach_all_categories",
    "xp_1000_day": "ach_xp_1000_day",
}

OLD_EMOJIS: dict[str, str] = {
    "first_activity": "🚀",
    "momentum_3": "🔥",
    "momentum_7": "⚡",
    "momentum_30": "💎",
    "level_5": "⭐",
    "level_10": "🌟",
    "level_25": "👑",
    "first_study": "📚",
    "first_fitness": "💪",
    "first_hobby": "🎨",
    "dsa_10": "🧩",
    "dsa_50": "⚔️",
    "rank_d": "🔰",
    "rank_c": "🛡️",
    "rank_b": "⚜️",
    "rank_a": "🏆",
    "all_categories": "🌈",
    "xp_1000_day": "💥",
}


def upgrade() -> None:
    conn = op.get_bind()
    stmt = sa.text("UPDATE achievements_def SET icon = :icon WHERE key = :key")
    for key, icon in NEW_ICONS.items():
        conn.execute(stmt, {"key": key, "icon": icon})


def downgrade() -> None:
    conn = op.get_bind()
    stmt = sa.text("UPDATE achievements_def SET icon = :icon WHERE key = :key")
    for key, icon in OLD_EMOJIS.items():
        conn.execute(stmt, {"key": key, "icon": icon})
