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

    def test_chest_day_uses_distinct_patterns_and_back_has_row_plus_vertical_pull(self) -> None:
        eq = ["bodyweight", "dumbbells", "barbell", "bench", "cables", "machines", "pullup_bar", "resistance_bands"]
        mon = generate_gym_quest(
            "full-gym-user", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 21),
            "intermediate", "hypertrophy", eq, [], 60,
        )
        chest_patterns = [e["movement_pattern"] for e in mon["exercises"] if e["primary_group"] == "chest"]
        assert len(chest_patterns) == len(set(chest_patterns)), f"Duplicate chest patterns: {chest_patterns}"
        assert "horizontal_press" in chest_patterns
        assert "chest_fly" in chest_patterns or "incline_press" in chest_patterns

        tue = generate_gym_quest(
            "full-gym-user", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 22),
            "intermediate", "hypertrophy", eq, [], 60,
        )
        back_patterns = {e["movement_pattern"] for e in tue["exercises"] if e["primary_group"] == "back"}
        assert "horizontal_row" in back_patterns
        assert "vertical_pull" in back_patterns
        # Full-gym user must not receive pure band/bodyweight fallback exercises on Tuesday back day
        assert "band_pull_apart" not in {e["key"] for e in tue["exercises"]}
        assert "prone_y_t_raise" not in {e["key"] for e in tue["exercises"]}

    def test_shoulder_wrist_injury_excludes_presses_pushups_ty_and_flags_physio(self) -> None:
        eq = ["bodyweight", "resistance_bands"]
        mon = generate_gym_quest(
            "inj-b", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 21),
            "beginner", "general_fitness", eq, ["shoulder", "wrist"], 35,
        )
        banned = {"incline_push_up", "push_up", "band_chest_press", "band_chest_fly", "close_grip_push_up", "prone_y_t_raise", "inverted_row"}
        assert not (banned & {e["key"] for e in mon["exercises"]})
        assert mon["limited_safe_options"] is True
        assert mon["injury_guidance"] is not None
        assert "physiotherapist" in mon["injury_guidance"].lower()

        tue = generate_gym_quest(
            "inj-b", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 22),
            "beginner", "general_fitness", eq, ["shoulder", "wrist"], 35,
        )
        assert not (banned & {e["key"] for e in tue["exercises"]})
        assert tue["limited_safe_options"] is True

    def test_inverted_row_requires_pullup_bar_and_substitutes_pass_filters(self) -> None:
        by_key = {e.key: e for e in EXERCISE_LIBRARY}
        # All substitute_keys must exist in EXERCISE_LIBRARY
        for ex in EXERCISE_LIBRARY:
            for sk in ex.substitute_keys:
                assert sk in by_key, f"{ex.key} references unknown substitute {sk}"

        # Without pullup_bar, inverted_row must never be picked or offered as substitute
        no_bar = generate_gym_quest(
            "nobar", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 22),
            "beginner", "general_fitness", ["bodyweight", "resistance_bands"], [], 40,
        )
        assert "inverted_row" not in {e["key"] for e in no_bar["exercises"]}
        for ex in no_bar["exercises"]:
            sub_k = ex["easier_substitute_key"]
            if sub_k is not None:
                sub = by_key[sub_k]
                assert any(all(item in {"bodyweight", "resistance_bands"} for item in combo) for combo in sub.equipment_options)

        # With knee+wrist injuries, every resolved substitute must also be knee+wrist safe
        inj = generate_gym_quest(
            "inj-sub", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 23),
            "beginner", "general_fitness", ["bodyweight", "dumbbells"], ["knee", "wrist"], 40,
        )
        for ex in inj["exercises"]:
            sub_k = ex["easier_substitute_key"]
            if sub_k is not None:
                sub = by_key[sub_k]
                assert not ({"knee", "wrist"} & set(sub.contraindications))

    def test_every_easier_substitute_is_strictly_easier(self) -> None:
        by_key = {e.key: e for e in EXERCISE_LIBRARY}
        for ex in EXERCISE_LIBRARY:
            for sk in ex.substitute_keys:
                assert sk in by_key, f"{ex.key} references unknown substitute {sk}"
                sub = by_key[sk]
                assert sub.complexity_tier < ex.complexity_tier, (
                    f"{ex.key} (tier {ex.complexity_tier}) -> {sk} (tier {sub.complexity_tier}) is not easier"
                )
        # Dead Bug specifically must never point to Hollow Body Hold
        dead_bug = by_key["dead_bug"]
        assert "hollow_body_hold" not in dead_bug.substitute_keys
        # Generator must also never fall back to a harder exercise for Dead Bug
        q = generate_gym_quest(
            "dead-bug-user", DEFAULT_WEEKLY_SPLIT, date(2026, 12, 21),
            "beginner", "general_fitness", ["bodyweight", "resistance_bands"], ["shoulder", "wrist"], 35,
        )
        for ex in q["exercises"]:
            if ex["key"] == "dead_bug":
                assert ex["easier_substitute_key"] is None
            elif ex["easier_substitute_key"] is not None:
                parent = by_key[ex["key"]]
                sub = by_key[ex["easier_substitute_key"]]
                assert sub.complexity_tier < parent.complexity_tier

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
