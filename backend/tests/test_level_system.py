"""Tests for the ASCEND Level System.

Covers level curve, level derivation from XP, level info, rank determination,
and the attribute diversity promotion mechanic.
"""

from __future__ import annotations

import pytest

from app.game_config import Rank
from app.services.level_system import (
    LevelInfo,
    RankInfo,
    count_strong_attributes,
    determine_rank,
    get_level_info,
    level_from_xp,
    xp_for_level,
)


# ── Level Curve ───────────────────────────────────────────────────────

class TestXPForLevel:
    """Test the XP curve: 100 × n²."""

    def test_level_1(self) -> None:
        assert xp_for_level(1) == 100

    def test_level_5(self) -> None:
        assert xp_for_level(5) == 2_500

    def test_level_10(self) -> None:
        assert xp_for_level(10) == 10_000

    def test_level_20(self) -> None:
        assert xp_for_level(20) == 40_000

    def test_level_50(self) -> None:
        assert xp_for_level(50) == 250_000

    def test_level_100(self) -> None:
        assert xp_for_level(100) == 1_000_000

    def test_monotonically_increasing(self) -> None:
        """Each level requires more total XP than the last."""
        for n in range(1, 100):
            assert xp_for_level(n + 1) > xp_for_level(n)


# ── Level from XP ────────────────────────────────────────────────────

class TestLevelFromXP:
    """Test deriving level from total XP."""

    def test_zero_xp(self) -> None:
        """0 XP → Level 1 (minimum)."""
        assert level_from_xp(0) == 1

    def test_negative_xp(self) -> None:
        """Negative XP → Level 1."""
        assert level_from_xp(-100) == 1

    def test_exact_level_boundary(self) -> None:
        """Exactly at level 5 threshold (2500 XP) → Level 5."""
        assert level_from_xp(2_500) == 5

    def test_just_below_boundary(self) -> None:
        """Just below level 5 (2499 XP) → Level 4."""
        assert level_from_xp(2_499) == 4

    def test_level_10(self) -> None:
        assert level_from_xp(10_000) == 10

    def test_mid_level(self) -> None:
        """5000 XP is between level 7 (4900) and level 8 (6400) → Level 7."""
        assert level_from_xp(5_000) == 7

    def test_high_xp(self) -> None:
        """250,000 XP → Level 50."""
        assert level_from_xp(250_000) == 50

    def test_roundtrip(self) -> None:
        """level_from_xp(xp_for_level(n)) should return n."""
        for n in range(1, 101):
            assert level_from_xp(xp_for_level(n)) == n


# ── Level Info ────────────────────────────────────────────────────────

class TestGetLevelInfo:
    """Test the detailed level info breakdown."""

    def test_fresh_player(self) -> None:
        """0 XP → Level 1, 0% progress."""
        info = get_level_info(0)
        assert info.level == 1
        assert info.current_level_xp == 0
        assert info.progress_pct == 0.0

    def test_mid_level(self) -> None:
        """150 XP → Level 1, partway to level 2."""
        info = get_level_info(150)
        assert info.level == 1
        # Level 1 starts at 100, level 2 at 400 → span = 300
        # Progress: 150 - 100 = 50 out of 300
        assert info.current_level_xp == 50
        assert info.xp_for_next_level == 300  # 400 - 100

    def test_exact_boundary(self) -> None:
        """At exact level boundary, progress should be 0%."""
        info = get_level_info(2_500)  # Exactly level 5
        assert info.level == 5
        assert info.current_level_xp == 0

    def test_returns_dataclass(self) -> None:
        info = get_level_info(1_000)
        assert isinstance(info, LevelInfo)


# ── Rank System ───────────────────────────────────────────────────────

class TestDetermineRank:
    """Test rank determination with level ranges and attribute promotion."""

    def test_rank_e(self) -> None:
        """Level 1-10 → E Rank."""
        rank_info = determine_rank(5, {"INT": 0, "STR": 0, "DEX": 0, "FOCUS": 0, "CREATIVITY": 0, "VITALITY": 0})
        assert rank_info.rank == Rank.E
        assert not rank_info.promoted_early

    def test_rank_d(self) -> None:
        """Level 15 → D Rank."""
        rank_info = determine_rank(15, {})
        assert rank_info.rank == Rank.D

    def test_rank_c(self) -> None:
        """Level 25 → C Rank."""
        rank_info = determine_rank(25, {})
        assert rank_info.rank == Rank.C

    def test_rank_b(self) -> None:
        """Level 35 → B Rank."""
        rank_info = determine_rank(35, {})
        assert rank_info.rank == Rank.B

    def test_rank_a(self) -> None:
        """Level 45 → A Rank."""
        rank_info = determine_rank(45, {})
        assert rank_info.rank == Rank.A

    def test_rank_s(self) -> None:
        """Level 60 → S Rank."""
        rank_info = determine_rank(60, {})
        assert rank_info.rank == Rank.S

    def test_rank_ss(self) -> None:
        """Level 80 → SS Rank."""
        rank_info = determine_rank(80, {})
        assert rank_info.rank == Rank.SS

    def test_early_promotion_blocked_below_level_5(self) -> None:
        """Levels 1–4 cannot receive early rank promotion even with 6 strong attrs."""
        attrs = {
            "INT": 500, "STR": 500, "DEX": 500,
            "FOCUS": 500, "CREATIVITY": 500, "VITALITY": 500,
        }
        for lvl in (1, 2, 3, 4):
            rank_info = determine_rank(lvl, attrs)
            assert rank_info.rank == Rank.E
            assert not rank_info.promoted_early

    def test_early_promotion_allowed_at_level_5(self) -> None:
        """Level 5 with 4 strong attrs (>= 25) qualifies for early promotion E -> D."""
        attrs = {
            "INT": 25, "STR": 25, "DEX": 25,
            "FOCUS": 25, "CREATIVITY": 0, "VITALITY": 0,
        }
        rank_info = determine_rank(5, attrs)
        assert rank_info.rank == Rank.D
        assert rank_info.promoted_early

    def test_early_promotion_with_strong_attrs(self) -> None:
        """Level 38 + 4 strong attributes → promoted from B to A."""
        # Strong threshold at level 38: 38 × 5 = 190
        attrs = {
            "INT": 200, "STR": 200, "DEX": 200,
            "FOCUS": 200, "CREATIVITY": 0, "VITALITY": 0,
        }
        rank_info = determine_rank(38, attrs)
        assert rank_info.rank == Rank.A
        assert rank_info.promoted_early

    def test_not_enough_strong_attrs(self) -> None:
        """Level 38 + only 3 strong attrs → stays B."""
        attrs = {
            "INT": 200, "STR": 200, "DEX": 200,
            "FOCUS": 0, "CREATIVITY": 0, "VITALITY": 0,
        }
        rank_info = determine_rank(38, attrs)
        assert rank_info.rank == Rank.B
        assert not rank_info.promoted_early

    def test_max_rank_no_promotion_overflow(self) -> None:
        """SS rank can't be promoted further."""
        attrs = {
            "INT": 5000, "STR": 5000, "DEX": 5000,
            "FOCUS": 5000, "CREATIVITY": 5000, "VITALITY": 5000,
        }
        rank_info = determine_rank(80, attrs)
        assert rank_info.rank == Rank.SS
        # Can't promote beyond SS
        assert not rank_info.promoted_early


# ── Strong Attributes ─────────────────────────────────────────────────

class TestCountStrongAttributes:
    """Test the strong attribute counter."""

    def test_no_strong(self) -> None:
        attrs = {"INT": 10, "STR": 5}
        assert count_strong_attributes(attrs, 10) == 0  # threshold = 50

    def test_all_strong(self) -> None:
        attrs = {"INT": 100, "STR": 100, "DEX": 100, "FOCUS": 100, "CREATIVITY": 100, "VITALITY": 100}
        assert count_strong_attributes(attrs, 10) == 6  # threshold = 50

    def test_some_strong(self) -> None:
        attrs = {"INT": 60, "STR": 60, "DEX": 10, "FOCUS": 10}
        # Level 10, threshold = 50 → INT and STR are strong
        assert count_strong_attributes(attrs, 10) == 2
