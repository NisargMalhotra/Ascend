"""ASCEND Momentum System — Streak tracking with gentle decay and rest-day protection.

Philosophy: Consistency > Perfection.
Missing a day doesn't break a streak — it decays gently.
Configured rest days do not decay momentum, except marking all 7 days as rest
disables protection and each gap caps protected consecutive rest days.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from app.game_config import (
    MAX_CONSECUTIVE_REST_DAYS_PROTECTED,
    MOMENTUM_DECAY_RATE,
    MOMENTUM_TIERS,
)


@dataclass(frozen=True)
class MomentumState:
    """Current momentum state after an update."""

    momentum_days: float
    multiplier: float
    tier_name: str  # Human-readable tier description
    next_tier_days: int | None  # Days until next tier, None if at max


def get_multiplier(momentum_days: float) -> float:
    """Get the XP multiplier for the given momentum days."""
    multiplier = MOMENTUM_TIERS[0][1]
    for threshold, mult in MOMENTUM_TIERS:
        if momentum_days >= threshold:
            multiplier = mult
    return multiplier


def _get_tier_info(momentum_days: float) -> tuple[str, int | None]:
    """Get human-readable tier name and days to next tier."""
    current_tier_idx = 0
    for i, (threshold, _) in enumerate(MOMENTUM_TIERS):
        if momentum_days >= threshold:
            current_tier_idx = i

    tier_names = {
        0: "No Momentum",
        1: "Building (3+ days)",
        2: "Strong (7+ days)",
        3: "Unstoppable (30+ days)",
    }

    tier_name = tier_names.get(current_tier_idx, f"Tier {current_tier_idx}")

    if current_tier_idx + 1 < len(MOMENTUM_TIERS):
        next_threshold = MOMENTUM_TIERS[current_tier_idx + 1][0]
        days_needed = max(0, next_threshold - int(momentum_days))
        return tier_name, days_needed

    return tier_name, None


def calculate_decay(
    current_momentum: float,
    missed_days: int,
) -> float:
    """Calculate momentum after missing days (linear decay, floored at 0)."""
    decayed = current_momentum - (missed_days * MOMENTUM_DECAY_RATE)
    return max(0.0, decayed)


def count_unprotected_missed_days(
    last_activity_date: date,
    today: date,
    rest_weekdays: set[int] | None = None,
) -> int:
    """Count missed calendar days between last_activity_date and today (exclusive).

    Rules:
    - If all 7 weekdays are marked as rest, protection is disabled so momentum
      cannot freeze forever.
    - Otherwise, at most MAX_CONSECUTIVE_REST_DAYS_PROTECTED consecutive rest
      days per gap are excused from decay.
    """
    days_since = (today - last_activity_date).days
    if days_since <= 1:
        return 0

    if not rest_weekdays or len(rest_weekdays) >= 7:
        return days_since - 1

    missed = 0
    protected_in_gap = 0
    cursor = last_activity_date + timedelta(days=1)
    while cursor < today:
        if (
            cursor.weekday() in rest_weekdays
            and protected_in_gap < MAX_CONSECUTIVE_REST_DAYS_PROTECTED
        ):
            protected_in_gap += 1
        else:
            missed += 1
        cursor += timedelta(days=1)

    return missed


def update_momentum(
    current_momentum: float,
    last_activity_date: date | None,
    today: date,
    rest_weekdays: set[int] | None = None,
) -> MomentumState:
    """Update momentum based on when the last activity was logged.

    Rules:
    - First activity ever: 1.0 day.
    - Same day as last activity: no change.
    - Next day (consecutive): +1 day.
    - Gap > 1 day: count unprotected missed days (respecting rest_weekdays and
      anti-freeze cap), decay by missed × DECAY_RATE, then +1 for today.
    """
    if last_activity_date is None:
        new_momentum = 1.0
    else:
        days_since = (today - last_activity_date).days

        if days_since <= 0:
            new_momentum = current_momentum
        elif days_since == 1:
            new_momentum = current_momentum + 1
        else:
            missed = count_unprotected_missed_days(
                last_activity_date, today, rest_weekdays
            )
            decayed = calculate_decay(current_momentum, missed)
            new_momentum = decayed + 1

    multiplier = get_multiplier(new_momentum)
    tier_name, next_tier_days = _get_tier_info(new_momentum)

    return MomentumState(
        momentum_days=new_momentum,
        multiplier=multiplier,
        tier_name=tier_name,
        next_tier_days=next_tier_days,
    )


def get_current_state(
    momentum_days: float,
) -> MomentumState:
    """Get the current momentum state without updating."""
    multiplier = get_multiplier(momentum_days)
    tier_name, next_tier_days = _get_tier_info(momentum_days)

    return MomentumState(
        momentum_days=momentum_days,
        multiplier=multiplier,
        tier_name=tier_name,
        next_tier_days=next_tier_days,
    )
