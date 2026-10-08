"""Tests for the ASCEND XP Engine.

Covers time-based, count-based, combined calculations, attribute gains,
and edge cases. All values verified against game_config constants.
"""

from __future__ import annotations

import pytest

from app.game_config import Category, Difficulty
from app.services.xp_engine import (
    XPResult,
    calculate_attribute_gains,
    calculate_base_xp,
    calculate_count_xp,
    calculate_time_xp,
    calculate_xp,
)


# ── Time-based XP ─────────────────────────────────────────────────────

class TestTimeXP:
    """Test time-based XP calculation."""

    def test_study_60min_medium(self) -> None:
        """60 min study, medium difficulty → 1.5 × 60 × 1.0 = 90."""
        xp = calculate_time_xp(Category.STUDY, 60, Difficulty.MEDIUM)
        assert xp == 90

    def test_study_90min_hard(self) -> None:
        """90 min study, hard → 1.5 × 90 × 1.5 = 202.5 → 202 (banker's rounding)."""
        xp = calculate_time_xp(Category.STUDY, 90, Difficulty.HARD)
        assert xp == 202

    def test_fitness_45min_easy(self) -> None:
        """45 min fitness, easy → 2.0 × 45 × 0.8 = 72."""
        xp = calculate_time_xp(Category.FITNESS, 45, Difficulty.EASY)
        assert xp == 72

    def test_hobby_30min_no_difficulty(self) -> None:
        """30 min hobby, no difficulty → 1.2 × 30 × 1.0 = 36."""
        xp = calculate_time_xp(Category.HOBBY, 30, None)
        assert xp == 36

    def test_zero_duration(self) -> None:
        """0 minutes → 0 XP."""
        xp = calculate_time_xp(Category.STUDY, 0, Difficulty.HARD)
        assert xp == 0


# ── Count-based XP ────────────────────────────────────────────────────

class TestCountXP:
    """Test count-based XP calculation."""

    def test_study_easy_1(self) -> None:
        """1 easy problem → 20 XP."""
        xp = calculate_count_xp(Category.STUDY, 1, Difficulty.EASY)
        assert xp == 20

    def test_study_medium_3(self) -> None:
        """3 medium problems → 3 × 50 = 150 XP."""
        xp = calculate_count_xp(Category.STUDY, 3, Difficulty.MEDIUM)
        assert xp == 150

    def test_study_hard_1(self) -> None:
        """1 hard problem → 100 XP."""
        xp = calculate_count_xp(Category.STUDY, 1, Difficulty.HARD)
        assert xp == 100

    def test_fitness_medium_2(self) -> None:
        """2 medium fitness activities → 2 × 80 = 160."""
        xp = calculate_count_xp(Category.FITNESS, 2, Difficulty.MEDIUM)
        assert xp == 160

    def test_hobby_no_difficulty_1(self) -> None:
        """1 hobby session, no difficulty → 25 XP."""
        xp = calculate_count_xp(Category.HOBBY, 1, None)
        assert xp == 25


# ── Base XP (combined) ────────────────────────────────────────────────

class TestBaseXP:
    """Test the combined base XP calculation (max of count vs time)."""

    def test_count_only(self) -> None:
        """No duration → count-based only."""
        xp = calculate_base_xp(Category.STUDY, count=2, difficulty=Difficulty.MEDIUM)
        assert xp == 100  # 2 × 50

    def test_time_only_via_zero_count(self) -> None:
        """Count of 1, with duration → uses max(count, time)."""
        xp = calculate_base_xp(Category.STUDY, count=1, duration_minutes=60, difficulty=Difficulty.MEDIUM)
        # count: 1 × 50 = 50, time: 1.5 × 60 × 1.0 = 90 → max = 90
        assert xp == 90

    def test_time_wins(self) -> None:
        """When time-based XP is higher, it should win."""
        xp = calculate_base_xp(Category.STUDY, count=1, duration_minutes=120, difficulty=Difficulty.HARD)
        # count: 1 × 100 = 100, time: 1.5 × 120 × 1.5 = 270 → max = 270
        assert xp == 270

    def test_count_wins(self) -> None:
        """When count-based XP is higher, it should win."""
        xp = calculate_base_xp(Category.STUDY, count=5, duration_minutes=30, difficulty=Difficulty.HARD)
        # count: 5 × 100 = 500, time: 1.5 × 30 × 1.5 = 67.5 → 68 → max = 500
        assert xp == 500

    def test_none_duration(self) -> None:
        """None duration → count only."""
        xp = calculate_base_xp(Category.FITNESS, count=1, duration_minutes=None, difficulty=Difficulty.MEDIUM)
        assert xp == 80  # 1 × 80


# ── Attribute Gains ───────────────────────────────────────────────────

class TestAttributeGains:
    """Test attribute gain distribution."""

    def test_study_gains(self) -> None:
        """Study should give INT (50%), FOCUS (40%), CREATIVITY (10%)."""
        gains = calculate_attribute_gains(Category.STUDY, 100)
        assert gains["INT"] == 50
        assert gains["FOCUS"] == 40
        assert gains["CREATIVITY"] == 10
        assert "STR" not in gains  # 0 weight → not included

    def test_fitness_gains(self) -> None:
        """Fitness gives STR (40%), VITALITY (30%), DEX (20%), FOCUS (10%)."""
        gains = calculate_attribute_gains(Category.FITNESS, 100)
        assert gains["STR"] == 40
        assert gains["VITALITY"] == 30
        assert gains["DEX"] == 20
        assert gains["FOCUS"] == 10

    def test_hobby_gains(self) -> None:
        """Hobby gives CREATIVITY (50%), FOCUS (20%), and others."""
        gains = calculate_attribute_gains(Category.HOBBY, 100)
        assert gains["CREATIVITY"] == 50
        assert gains["FOCUS"] == 20

    def test_zero_xp_no_gains(self) -> None:
        """Zero base XP → no gains."""
        gains = calculate_attribute_gains(Category.STUDY, 0)
        assert len(gains) == 0

    def test_gains_use_floor(self) -> None:
        """Gains should use floor, not round."""
        # 7 × 0.5 = 3.5 → floor = 3
        gains = calculate_attribute_gains(Category.STUDY, 7)
        assert gains["INT"] == 3


# ── Full XP Calculation ──────────────────────────────────────────────

class TestCalculateXP:
    """Test the full calculate_xp orchestration."""

    def test_worked_example_from_plan(self) -> None:
        """Verify the worked example: 90 min DSA, Hard, 7-day momentum."""
        result = calculate_xp(
            category=Category.STUDY,
            count=1,
            momentum_multiplier=1.25,
            duration_minutes=90,
            difficulty=Difficulty.HARD,
        )
        # base: max(count=100, time=round(1.5×90×1.5)=202) = 202
        assert result.base_xp == 202
        assert result.momentum_multiplier == 1.25
        # total: round(202 × 1.25) = round(252.5) = 252 (banker's rounding)
        assert result.total_xp == 252
        # Attribute gains from base_xp=202 (not total)
        assert result.attribute_gains["INT"] == 101   # floor(202 × 0.5)
        assert result.attribute_gains["FOCUS"] == 80  # floor(202 × 0.4)

    def test_no_momentum(self) -> None:
        """1.0× momentum should not change XP."""
        result = calculate_xp(
            category=Category.STUDY,
            count=2,
            momentum_multiplier=1.0,
            difficulty=Difficulty.MEDIUM,
        )
        assert result.base_xp == result.total_xp

    def test_high_momentum(self) -> None:
        """1.5× momentum should boost total XP."""
        result = calculate_xp(
            category=Category.FITNESS,
            count=1,
            momentum_multiplier=1.5,
            difficulty=Difficulty.HARD,
        )
        # count: 1 × 120 = 120, total: 120 × 1.5 = 180
        assert result.base_xp == 120
        assert result.total_xp == 180

    def test_returns_xp_result(self) -> None:
        """Should return an XPResult dataclass."""
        result = calculate_xp(
            category=Category.HOBBY,
            count=1,
            momentum_multiplier=1.0,
            duration_minutes=30,
        )
        assert isinstance(result, XPResult)
        assert result.base_xp > 0
        assert result.total_xp > 0
        assert len(result.attribute_gains) > 0
