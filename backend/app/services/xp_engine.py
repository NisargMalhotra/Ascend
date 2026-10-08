"""ASCEND XP Engine — Calculates XP earned and attribute gains from activities.

This is the core calculation engine. It reads all values from game_config.py
and never hardcodes any game values. All functions are pure (no DB access)
so they're trivially testable.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from app.game_config import (
    ATTRIBUTE_WEIGHTS,
    COUNT_BASE_XP,
    DIFFICULTY_MULTIPLIER,
    XP_PER_MINUTE,
    Attribute,
    Category,
    Difficulty,
)


@dataclass(frozen=True)
class XPResult:
    """Result of an XP calculation."""

    base_xp: int
    momentum_multiplier: float
    total_xp: int
    attribute_gains: dict[str, int]


def calculate_time_xp(
    category: Category,
    duration_minutes: int,
    difficulty: Difficulty | None = None,
) -> int:
    """Calculate XP from a time-based activity.

    Formula: XP_PER_MINUTE[category] × duration × DIFFICULTY_MULTIPLIER[difficulty]
    """
    xp_rate = XP_PER_MINUTE[category]
    diff_mult = DIFFICULTY_MULTIPLIER.get(difficulty, 1.0)
    return round(xp_rate * duration_minutes * diff_mult)


def calculate_count_xp(
    category: Category,
    count: int,
    difficulty: Difficulty | None = None,
) -> int:
    """Calculate XP from a count-based activity (e.g., problems solved).

    Formula: COUNT_BASE_XP[(category, difficulty)] × count
    """
    per_unit = COUNT_BASE_XP.get((category, difficulty), COUNT_BASE_XP.get((category, None), 30))
    return per_unit * count


def calculate_base_xp(
    category: Category,
    count: int,
    duration_minutes: int | None = None,
    difficulty: Difficulty | None = None,
) -> int:
    """Calculate base XP for an activity.

    Uses the higher of count-based or time-based XP (if duration is provided).
    Count is always entered; duration is optional.

    Returns the base XP before momentum multiplier.
    """
    count_xp = calculate_count_xp(category, count, difficulty)

    if duration_minutes is not None and duration_minutes > 0:
        time_xp = calculate_time_xp(category, duration_minutes, difficulty)
        return max(count_xp, time_xp)

    return count_xp


def calculate_attribute_gains(
    category: Category,
    base_xp: int,
) -> dict[str, int]:
    """Calculate attribute gains from an activity.

    Uses base_xp (before momentum multiplier) to prevent stat inflation
    from long streaks. Momentum rewards consistency with XP, not fake stats.

    Returns dict of attribute name → points gained.
    """
    weights = ATTRIBUTE_WEIGHTS[category]
    gains: dict[str, int] = {}

    for attr, weight in weights.items():
        gain = math.floor(base_xp * weight)
        if gain > 0:
            gains[attr.value] = gain

    return gains


def calculate_xp(
    category: Category,
    count: int,
    momentum_multiplier: float,
    duration_minutes: int | None = None,
    difficulty: Difficulty | None = None,
) -> XPResult:
    """Full XP calculation for an activity.

    This is the main entry point. Returns base_xp, total_xp (with momentum),
    and attribute gains.

    Args:
        category: Activity category (STUDY, FITNESS, HOBBY).
        count: Number of items completed (always >= 1).
        momentum_multiplier: Current momentum multiplier (1.0 to 1.5).
        duration_minutes: Optional duration in minutes.
        difficulty: Optional difficulty level.

    Returns:
        XPResult with all computed values.
    """
    base_xp = calculate_base_xp(category, count, duration_minutes, difficulty)
    total_xp = round(base_xp * momentum_multiplier)
    attribute_gains = calculate_attribute_gains(category, base_xp)

    return XPResult(
        base_xp=base_xp,
        momentum_multiplier=momentum_multiplier,
        total_xp=total_xp,
        attribute_gains=attribute_gains,
    )
