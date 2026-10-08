"""ASCEND Momentum System — Streak tracking with gentle decay.

Philosophy: Consistency > Perfection.
Missing a day doesn't break a streak — it decays gently.
Recovering is quick. No punishment spiral.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from app.game_config import MOMENTUM_DECAY_RATE, MOMENTUM_TIERS


@dataclass(frozen=True)
class MomentumState:
    """Current momentum state after an update."""

    momentum_days: float
    multiplier: float
    tier_name: str          # Human-readable tier description
    next_tier_days: int | None   # Days until next tier, None if at max


def get_multiplier(momentum_days: float) -> float:
    """Get the XP multiplier for the given momentum days.

    Picks the highest tier where momentum_days >= threshold.
    Tiers are defined in game_config.MOMENTUM_TIERS.

    Examples:
        0 days  → 1.0×
        3 days  → 1.1×
        7 days  → 1.25×
        30 days → 1.5×
    """
    multiplier = MOMENTUM_TIERS[0][1]  # Default: base tier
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

    # Days to next tier
    if current_tier_idx + 1 < len(MOMENTUM_TIERS):
        next_threshold = MOMENTUM_TIERS[current_tier_idx + 1][0]
        days_needed = max(0, next_threshold - int(momentum_days))
        return tier_name, days_needed

    return tier_name, None  # Already at max tier


def calculate_decay(
    current_momentum: float,
    missed_days: int,
) -> float:
    """Calculate momentum after missing days.

    Decay is linear: lose MOMENTUM_DECAY_RATE per missed day.
    Never goes below 0.

    Example:
        momentum=8, missed=2 → 8 - 2*1.0 = 6.0
        momentum=2, missed=5 → max(0, 2 - 5) = 0.0
    """
    decayed = current_momentum - (missed_days * MOMENTUM_DECAY_RATE)
    return max(0.0, decayed)


def update_momentum(
    current_momentum: float,
    last_activity_date: date | None,
    today: date,
) -> MomentumState:
    """Update momentum based on when the last activity was logged.

    Rules:
    - Same day as last activity: no change (already counted today)
    - Next day (consecutive): +1 day
    - Missed N days: decay by N × DECAY_RATE, then +1 for today's activity

    Args:
        current_momentum: Current momentum_days value.
        last_activity_date: Date of last logged activity (None if first ever).
        today: Today's date.

    Returns:
        Updated MomentumState with new values.
    """
    if last_activity_date is None:
        # First ever activity
        new_momentum = 1.0
    else:
        days_since = (today - last_activity_date).days

        if days_since <= 0:
            # Same day — already counted
            new_momentum = current_momentum
        elif days_since == 1:
            # Consecutive day — perfect!
            new_momentum = current_momentum + 1
        else:
            # Missed (days_since - 1) days, then logging today
            missed = days_since - 1
            decayed = calculate_decay(current_momentum, missed)
            new_momentum = decayed + 1  # +1 for today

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
    """Get the current momentum state without updating.

    Used for display purposes (dashboard, profile).
    """
    multiplier = get_multiplier(momentum_days)
    tier_name, next_tier_days = _get_tier_info(momentum_days)

    return MomentumState(
        momentum_days=momentum_days,
        multiplier=multiplier,
        tier_name=tier_name,
        next_tier_days=next_tier_days,
    )
