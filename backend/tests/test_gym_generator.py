"""Phase 2 tests — weekday gym generator, rotation, safety, progression, rest-day momentum."""

from __future__ import annotations

from datetime import date

from app.game_config import DEFAULT_WEEKLY_SPLIT, EXERCISE_LIBRARY, GYM_INJURY_SAFETY_NOTE
from app.services.gym_generator import compute_progression, generate_gym_quest
from app.services.momentum import count_unprotected_missed_days, update_momentum


class TestGymGenerator:
    def test_monday_and_tuesday_have_different_muscle_groups(self) -> None:
        mon = generate_gym_quest(
            user_id="user-a",
            weekly_split=DEFAULT_WEEKLY_SPLIT,
            local_date=date(2026, 12, 21),  # Monday
            experience="intermediate",
            gym_goal="hypertrophy",
            equipment=["dumbbells", "barbell", "bench", "cables", "machines", "pullup_bar"],
            injuries=[],
            allocated_minutes=60,
        )
        tue = generate_gym_quest(
            user_id="user-a",
            weekly_split=DEFAULT_WEEKLY_SPLIT,
            local_date=date(2026, 12, 22),  # Tuesday
            experience="intermediate",
            gym_goal="hypertrophy",
            equipment=["dumbbells", "barbell", "bench", "cables", "machines", "pullup_bar"],
            injuries=[],
            allocated_minutes=60,
        )
        assert mon["split_key"] == "chest_triceps"
        assert tue["split_key"] == "back_biceps"
        mon_groups = {e["primary_group"] for e in mon["exercises"]}
        tue_groups = {e["primary_group"] for e in tue["exercises"]}
        assert mon_groups.isdisjoint(tue_groups)
        assert mon["warm_up"] and mon["cool_down"]
        assert mon["safety_note"] == GYM_INJURY_SAFETY_NOTE
        for ex in mon["exercises"]:
            assert ex["form_cues"] and ex["easier_substitute"] and ex["effort_guidance"]

    def test_consecutive_mondays_keep_main_lifts_and_rotate_accessories(self) -> None:
        eq = ["dumbbells", "barbell", "bench", "cables", "machines"]
        mon1 = generate_gym_quest(
            "user-rot", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 21),
            "intermediate", "hypertrophy", eq, [], 60,
        )
        mon2 = generate_gym_quest(
            "user-rot", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 28),
            "intermediate", "hypertrophy", eq, [], 60,
        )
        mains1 = [e["key"] for e in mon1["exercises"] if e["is_main_lift"]]
        mains2 = [e["key"] for e in mon2["exercises"] if e["is_main_lift"]]
        accs1 = [e["key"] for e in mon1["exercises"] if not e["is_main_lift"]]
        accs2 = [e["key"] for e in mon2["exercises"] if not e["is_main_lift"]]
        assert mains1 == mains2
        assert accs1 != accs2

    def test_beginner_conservative_volume_and_no_max_effort(self) -> None:
        mon = generate_gym_quest(
            "beg-user", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 21),
            "beginner", "strength", ["bodyweight", "dumbbells"], [], 45,
        )
        assert len(mon["exercises"]) <= 4
        for ex in mon["exercises"]:
            assert ex["sets"] <= 3
            assert ex["target_rir"] >= 2.0
            assert "failure" in ex["effort_guidance"].lower() or "never" in ex["effort_guidance"].lower()

    def test_equipment_and_injury_exclusions(self) -> None:
        # Bodyweight + knee & wrist injuries on Leg Day (Wed)
        wed = generate_gym_quest(
            "inj-user", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 23),
            "beginner", "general_fitness", ["bodyweight"], ["knee", "wrist"], 40,
        )
        keys = {e["key"] for e in wed["exercises"]}
        assert "barbell_back_squat" not in keys
        assert "goblet_squat" not in keys
        assert "bodyweight_squat" not in keys
        assert "reverse_lunge" not in keys
        assert "leg_press" not in keys
        assert len(keys) >= 1

    def test_rest_day_returns_zero_minutes_and_recovery_card(self) -> None:
        sun = generate_gym_quest(
            "user-a", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 27),  # Sunday
            "intermediate", "hypertrophy", ["dumbbells"], [], 0,
        )
        assert sun["is_rest_day"] is True
        assert sun["estimated_minutes"] == 0
        assert sun["xp_reward"] == 0
        assert sun["exercises"] == []

    def test_progression_holds_when_nothing_logged_or_rir_unsafe(self) -> None:
        bench = next(e for e in EXERCISE_LIBRARY if e.key == "barbell_bench_press")
        no_log = compute_progression(bench, 3, "intermediate", None)
        assert no_log["suggested_weight_kg"] is None
        assert no_log["reps_min"] == bench.reps_min

        # Hit reps_max but RIR too low (1.0 < 2.0) -> hold weight
        unsafe = compute_progression(
            bench, 3, "intermediate",
            [{"reps": 10, "weight_kg": 60, "rir": 1.0}] * 3,
        )
        assert unsafe["suggested_weight_kg"] == 60.0

        # Hit reps_max cleanly with safe RIR -> bump +2.5 kg
        ready = compute_progression(
            bench, 3, "intermediate",
            [{"reps": 10, "weight_kg": 60, "rir": 2.0}] * 3,
        )
        assert ready["suggested_weight_kg"] == 62.5


class TestRestDayMomentumProtection:
    def test_sunday_rest_day_does_not_decay_momentum(self) -> None:
        sat = date(2026, 12, 26)
        mon = date(2026, 12, 28)
        assert count_unprotected_missed_days(sat, mon, {6}) == 0
        res = update_momentum(8.0, sat, mon, rest_weekdays={6})
        assert res.momentum_days == 9.0

    def test_all_seven_rest_days_disables_protection(self) -> None:
        mon1 = date(2026, 12, 14)
        mon2 = date(2026, 12, 21)
        all_rest = {0, 1, 2, 3, 4, 5, 6}
        assert count_unprotected_missed_days(mon1, mon2, all_rest) == 6
        res = update_momentum(10.0, mon1, mon2, rest_weekdays=all_rest)
        assert res.momentum_days == 5.0  # 10 - 6 + 1

    def test_excessive_rest_days_caps_consecutive_protected_gap(self) -> None:
        # 6 days rest (only Monday is training) over 1 week -> at most 3 protected
        mon1 = date(2026, 12, 14)
        mon2 = date(2026, 12, 21)
        six_rest = {1, 2, 3, 4, 5, 6}
        missed = count_unprotected_missed_days(mon1, mon2, six_rest)
        assert missed == 3  # 6 gap days - 3 protected max
