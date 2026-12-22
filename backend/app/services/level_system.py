"""ASCEND Level System — Level curve and rank determination.

Level is derived from total XP using a quadratic curve.
Rank depends on level range with a bonus for diversified attributes.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from app.game_config import (
    EARLY_PROMOTION_MIN_LEVEL,
    LEVEL_CURVE_BASE,
    LEVEL_CURVE_EXPONENT,
    RANK_THRESHOLDS,
    STRONG_ATTRIBUTES_FOR_PROMOTION,
    STRONG_ATTRIBUTE_FACTOR,
    Attribute,
    Rank,
)


@dataclass(frozen=True)
class LevelInfo:
    """Current level state for a player."""

    level: int
    total_xp: int
    current_level_xp: int       # XP earned within current level
    xp_for_next_level: int      # XP needed for entire current→next level span
    progress_pct: float         # 0.0 to 1.0


@dataclass(frozen=True)
class RankInfo:
    """Rank determination result."""

    rank: Rank
    promoted_early: bool        # True if strong attributes caused early promotion


def xp_for_level(level: int) -> int:
    """Total cumulative XP required to reach a given level.

    Formula: LEVEL_CURVE_BASE × level ^ LEVEL_CURVE_EXPONENT
    Default: 100 × n²

    Examples:
        Level 1  →     100 XP
        Level 5  →   2,500 XP
        Level 10 →  10,000 XP
        Level 20 →  40,000 XP
    """
    return LEVEL_CURVE_BASE * (level ** LEVEL_CURVE_EXPONENT)


def level_from_xp(total_xp: int) -> int:
    """Derive current level from total XP.

    Inverse of xp_for_level: level = floor(sqrt(total_xp / BASE))
    Minimum level is 1.
    """
    if total_xp <= 0:
        return 1
    raw = math.floor(math.sqrt(total_xp / LEVEL_CURVE_BASE))
    return max(1, raw)


def get_level_info(total_xp: int) -> LevelInfo:
    """Get detailed level information for a player.

    Returns current level, XP progress within the level, and percentage
    toward next level.
    """
    level = level_from_xp(total_xp)
    current_threshold = xp_for_level(level)
    next_threshold = xp_for_level(level + 1)

    current_level_xp = total_xp - current_threshold
    xp_for_next = next_threshold - current_threshold

    # Clamp to avoid negative values at level boundaries
    current_level_xp = max(0, current_level_xp)
    progress_pct = min(1.0, current_level_xp / xp_for_next) if xp_for_next > 0 else 0.0

    return LevelInfo(
        level=level,
        total_xp=total_xp,
        current_level_xp=current_level_xp,
        xp_for_next_level=xp_for_next,
        progress_pct=round(progress_pct, 4),
    )


def _base_rank_for_level(level: int) -> tuple[Rank, int]:
    """Get the base rank for a level and the index in the rank list.

    Returns (rank, rank_index) where rank_index is used for promotion logic.
    """
    for i, (min_lvl, max_lvl, rank) in enumerate(RANK_THRESHOLDS):
        if min_lvl <= level <= max_lvl:
            return rank, i
    # Above all thresholds
    return RANK_THRESHOLDS[-1][2], len(RANK_THRESHOLDS) - 1


def count_strong_attributes(
    attributes: dict[str, int],
    level: int,
) -> int:
    """Count how many attributes are considered 'strong' for the given level.

    An attribute is 'strong' if its value >= level × STRONG_ATTRIBUTE_FACTOR.
    """
    threshold = level * STRONG_ATTRIBUTE_FACTOR
    return sum(1 for val in attributes.values() if val >= threshold)


def determine_rank(
    level: int,
    attributes: dict[str, int],
) -> RankInfo:
    """Determine a player's rank based on level and attribute diversity.

    Base rank comes from level range. If the player has enough 'strong'
    attributes (default: 4+), they get promoted one rank tier early.

    This incentivizes well-rounded development across all activity types.
    """
    base_rank, rank_index = _base_rank_for_level(level)

    strong_count = count_strong_attributes(attributes, level)
    promoted = False

    if (
        level >= EARLY_PROMOTION_MIN_LEVEL
        and strong_count >= STRONG_ATTRIBUTES_FOR_PROMOTION
        and rank_index + 1 < len(RANK_THRESHOLDS)
    ):
        promoted = True
        _, _, promoted_rank = RANK_THRESHOLDS[rank_index + 1]
        return RankInfo(rank=promoted_rank, promoted_early=promoted)

    return RankInfo(rank=base_rank, promoted_early=promoted)
