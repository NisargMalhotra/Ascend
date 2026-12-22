"""Phase 2 tests — strict preference filtering, time budgets, rotation, timezone, frontier."""

from __future__ import annotations

from datetime import date, datetime, timezone
from types import SimpleNamespace

from app.game_config import (
    DEFAULT_WEEKLY_SPLIT,
    MIN_SECTION_MINUTES,
    TOPIC_NO_REPEAT_DAYS,
)
from app.services.quest_engine import (
    allocate_daily_time_budget,
    filter_quest_templates_for_profile,
    get_eligible_frontier_templates,
    pick_academic_quest,
    pick_hobby_quest,
)
from app.services.timezone_utils import (
    rest_weekdays_from_split,
    user_local_today,
    weekday_key,
)


class TestTimezoneUtils:
    def test_utc_vs_ist_boundary(self) -> None:
        # 20:30 UTC on Monday is 02:00 IST on Tuesday
        moment = datetime(2026, 12, 21, 20, 30, tzinfo=timezone.utc)
        assert user_local_today("UTC", moment) == date(2026, 12, 21)
        assert user_local_today("Asia/Kolkata", moment) == date(2026, 12, 22)
        assert weekday_key(user_local_today("UTC", moment)) == "mon"
        assert weekday_key(user_local_today("Asia/Kolkata", moment)) == "tue"

    def test_rest_weekdays_from_split(self) -> None:
        assert rest_weekdays_from_split(DEFAULT_WEEKLY_SPLIT) == {6}  # Sunday


class TestTimeBudget:
    def test_preserves_non_gym_floor_when_gym_uses_most_budget(self) -> None:
        budget = allocate_daily_time_budget(
            daily_time_minutes=75,
            gym_session_minutes=60,
            has_gym_today=True,
            has_academics=True,
            has_hobbies=True,
        )
        assert budget.allocated["ACADEMICS"] >= MIN_SECTION_MINUTES
        assert budget.allocated["HOBBIES"] >= MIN_SECTION_MINUTES
        assert budget.allocated["GYM"] == 45
        assert sum(budget.allocated.values()) == 75
        assert any("trimmed" in n.lower() for n in budget.notes)

    def test_rest_day_gives_full_budget_to_acad_and_hobbies(self) -> None:
        budget = allocate_daily_time_budget(
            daily_time_minutes=100,
            gym_session_minutes=60,
            has_gym_today=False,
            has_academics=True,
            has_hobbies=True,
        )
        assert budget.allocated["GYM"] == 0
        assert budget.allocated["ACADEMICS"] == 65
        assert budget.allocated["HOBBIES"] == 35

    def test_tight_budget_never_drops_sections(self) -> None:
        budget = allocate_daily_time_budget(
            daily_time_minutes=40,
            gym_session_minutes=40,
            has_gym_today=True,
            has_academics=True,
            has_hobbies=True,
        )
        assert all(budget.allocated[s] > 0 for s in ("GYM", "ACADEMICS", "HOBBIES"))
        assert sum(budget.allocated.values()) <= 40


class TestPreferenceFilteringAndRotation:
    def test_art_user_never_gets_guitar_quest(self) -> None:
        hobbies = [{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": "Sketch"}]
        for offset in range(14):
            q = pick_hobby_quest(
                user_id="art-user",
                hobbies=hobbies,
                dislikes=[],
                local_date=date(2026, 12, 21 + (offset % 10)),
                allocated_minutes=30,
                recent_topic_tags=set(),
            )
            assert q is not None
            assert q["subject_or_hobby"] == "drawing"
            assert "guitar" not in q["title"].lower()
            assert "guitar" not in q["task"].lower()

    def test_disliked_hobby_excluded_even_if_present(self) -> None:
        hobbies = [{"key": "guitar", "label": "Guitar", "is_custom": False, "current_level": "beginner", "goal": ""}]
        q = pick_hobby_quest("u1", hobbies, ["guitar"], date(2026, 12, 21), 30, set())
        assert q is None

    def test_rotation_avoids_repeating_topics_within_7_days(self) -> None:
        subjects = [
            {"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""},
        ]
        seen: set[str] = set()
        for day in range(TOPIC_NO_REPEAT_DAYS):
            q = pick_academic_quest(
                user_id="rot-user",
                academic_subjects=subjects,
                dislikes=[],
                local_date=date(2026, 12, 1 + day),
                allocated_minutes=45,
                recent_topic_tags=seen,
            )
            assert q is not None
            assert q["topic_tag"] not in seen
            seen.add(q["topic_tag"])

    def test_custom_subject_and_hobby_are_concrete_and_use_goal(self) -> None:
        subj = [{"key": "compiler_design", "label": "Compiler Design", "is_custom": True, "current_level": "beginner", "goal": "Write a tiny lexer"}]
        q_a = pick_academic_quest("u-custom", subj, [], date(2026, 12, 21), 35, set())
        assert q_a is not None
        assert "Compiler Design" in q_a["task"]
        assert "Write a tiny lexer" in q_a["task"]
        assert "beginner" in q_a["task"]
        assert q_a["expected_output"]
        assert q_a["done_criteria"]
        assert "practice compiler design for" not in q_a["task"].lower()

        hobby = [{"key": "origami", "label": "Origami", "is_custom": True, "current_level": "intermediate", "goal": "Fold modular stars"}]
        q_h = pick_hobby_quest("u-custom", hobby, [], date(2026, 12, 21), 30, set())
        assert q_h is not None
        assert "Origami" in q_h["task"]
        assert "Fold modular stars" in q_h["task"]
        assert q_h["expected_output"]
        assert q_h["done_criteria"]

    def test_frontier_excludes_dislikes_and_already_practiced(self) -> None:
        eligible = get_eligible_frontier_templates(
            goals=["software_engineer", "creative_mastery"],
            curiosities=["rust", "photography", "cooking"],
            dislikes=["cooking"],
            current_subjects_and_hobbies={"photography"},
            practiced_activity_names={"Guitar Practice"},
            excluded_keys=set(),
        )
        keys = {fq.key for fq in eligible}
        assert "frontier_rust_cli" in keys
        assert "frontier_cooking_playbook" not in keys  # disliked
        assert "frontier_photography_essay" not in keys  # already in hobbies

    def test_legacy_untagged_templates_filtered_out(self) -> None:
        legacy = SimpleNamespace(section=None, excluded_tags=None, required_tags=None)
        tagged_guitar = SimpleNamespace(section="HOBBIES", excluded_tags=["guitar"], required_tags=["guitar"])
        tagged_draw = SimpleNamespace(section="HOBBIES", excluded_tags=["drawing"], required_tags=["drawing"])
        res = filter_quest_templates_for_profile(
            [legacy, tagged_guitar, tagged_draw],
            allowed_tags={"drawing"},
            dislikes={"guitar"},
        )
        assert res == [tagged_draw]
