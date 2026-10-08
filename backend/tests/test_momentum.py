"""Tests for the ASCEND Momentum System.

Covers multiplier lookup, decay, update logic with consecutive/missed days,
first activity, same-day logging, and edge cases.
"""

from __future__ import annotations

from datetime import date, timedelta

import pytest

from app.services.momentum import (
    MomentumState,
    calculate_decay,
    get_current_state,
    get_multiplier,
    update_momentum,
)


# ── Multiplier Lookup ─────────────────────────────────────────────────

class TestGetMultiplier:
    """Test momentum tier → multiplier mapping."""

    def test_zero_days(self) -> None:
        assert get_multiplier(0) == 1.0

    def test_one_day(self) -> None:
        """1 day → still base tier."""
        assert get_multiplier(1) == 1.0

    def test_three_days(self) -> None:
        assert get_multiplier(3) == 1.1

    def test_five_days(self) -> None:
        """5 days → still in 3-day tier."""
        assert get_multiplier(5) == 1.1

    def test_seven_days(self) -> None:
        assert get_multiplier(7) == 1.25

    def test_twenty_days(self) -> None:
        """20 days → still in 7-day tier."""
        assert get_multiplier(20) == 1.25

    def test_thirty_days(self) -> None:
        assert get_multiplier(30) == 1.5

    def test_hundred_days(self) -> None:
        """100 days → max tier (1.5×)."""
        assert get_multiplier(100) == 1.5

    def test_fractional_days(self) -> None:
        """6.5 days → still in 3-day tier (below 7)."""
        assert get_multiplier(6.5) == 1.1


# ── Decay ─────────────────────────────────────────────────────────────

class TestCalculateDecay:
    """Test gentle momentum decay."""

    def test_no_missed_days(self) -> None:
        assert calculate_decay(8.0, 0) == 8.0

    def test_one_missed_day(self) -> None:
        """8 momentum, miss 1 → 7."""
        assert calculate_decay(8.0, 1) == 7.0

    def test_two_missed_days(self) -> None:
        """8 momentum, miss 2 → 6."""
        assert calculate_decay(8.0, 2) == 6.0

    def test_decay_to_zero(self) -> None:
        """Can't go below 0."""
        assert calculate_decay(2.0, 5) == 0.0

    def test_exactly_zero(self) -> None:
        assert calculate_decay(3.0, 3) == 0.0

    def test_from_zero(self) -> None:
        """Already at 0, miss more → still 0."""
        assert calculate_decay(0.0, 3) == 0.0


# ── Update Momentum ──────────────────────────────────────────────────

class TestUpdateMomentum:
    """Test the full momentum update logic."""

    def test_first_activity_ever(self) -> None:
        """No previous activity → momentum becomes 1."""
        state = update_momentum(0.0, None, date(2026, 1, 1))
        assert state.momentum_days == 1.0
        assert state.multiplier == 1.0

    def test_consecutive_day(self) -> None:
        """Logging the day after last activity → +1."""
        today = date(2026, 1, 5)
        yesterday = date(2026, 1, 4)
        state = update_momentum(5.0, yesterday, today)
        assert state.momentum_days == 6.0
        assert state.multiplier == 1.1  # 6 days → 3-day tier

    def test_same_day(self) -> None:
        """Logging again on the same day → no change."""
        today = date(2026, 1, 5)
        state = update_momentum(5.0, today, today)
        assert state.momentum_days == 5.0

    def test_one_missed_day(self) -> None:
        """Missed 1 day: 8 momentum → decay by 1, then +1 for today = 8."""
        today = date(2026, 1, 7)
        last = date(2026, 1, 5)  # 2 days ago → 1 missed day
        state = update_momentum(8.0, last, today)
        # decay: 8 - 1 = 7, then +1 = 8
        assert state.momentum_days == 8.0

    def test_two_missed_days(self) -> None:
        """Missed 2 days: 8 → decay by 2, +1 for today = 7."""
        today = date(2026, 1, 8)
        last = date(2026, 1, 5)  # 3 days ago → 2 missed
        state = update_momentum(8.0, last, today)
        # decay: 8 - 2 = 6, then +1 = 7
        assert state.momentum_days == 7.0
        assert state.multiplier == 1.25  # 7 days tier

    def test_worked_example_from_plan(self) -> None:
        """Plan example: 8-day momentum, miss 2 days, log again.

        Day 0: momentum = 8, multiplier = 1.25×
        Miss Day 1, Miss Day 2
        Day 3: log → momentum should go from 8, decay by 2 = 6, +1 = 7
        Back to 1.25× after one day of logging!
        """
        state = update_momentum(
            current_momentum=8.0,
            last_activity_date=date(2026, 1, 1),
            today=date(2026, 1, 4),  # 3 days later → 2 missed
        )
        assert state.momentum_days == 7.0
        assert state.multiplier == 1.25

    def test_long_absence(self) -> None:
        """10 days absence with 5 momentum → decays to 0, +1 = 1."""
        today = date(2026, 1, 15)
        last = date(2026, 1, 4)  # 11 days ago → 10 missed
        state = update_momentum(5.0, last, today)
        # decay: max(0, 5 - 10) = 0, then +1 = 1
        assert state.momentum_days == 1.0
        assert state.multiplier == 1.0

    def test_momentum_crosses_tier(self) -> None:
        """Going from 2 days → 3 should cross into 1.1× tier."""
        state = update_momentum(
            2.0, date(2026, 1, 1), date(2026, 1, 2)
        )
        assert state.momentum_days == 3.0
        assert state.multiplier == 1.1

    def test_reaching_30_day_tier(self) -> None:
        """29 → 30 should reach 1.5× tier."""
        state = update_momentum(
            29.0, date(2026, 1, 1), date(2026, 1, 2)
        )
        assert state.momentum_days == 30.0
        assert state.multiplier == 1.5


# ── Get Current State ─────────────────────────────────────────────────

class TestGetCurrentState:
    """Test read-only state retrieval."""

    def test_basic(self) -> None:
        state = get_current_state(7.0)
        assert state.momentum_days == 7.0
        assert state.multiplier == 1.25
        assert isinstance(state, MomentumState)

    def test_tier_info(self) -> None:
        """Should include tier name and days to next tier."""
        state = get_current_state(5.0)
        assert state.tier_name is not None
        assert state.next_tier_days == 2  # 7 - 5 = 2 days to next tier

    def test_max_tier_no_next(self) -> None:
        """At max tier, next_tier_days should be None."""
        state = get_current_state(30.0)
        assert state.next_tier_days is None
