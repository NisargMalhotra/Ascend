"""Phase 2 integration tests against an isolated in-memory SQLite database.

Verifies:
- 50% -> 100% partial workout XP payout without violating uq_xp_ledger_user_source
- Repeated 100% request pays 0 XP with no duplicate ledger rows
- Add Activity dedupe (exact link, ambiguous 409 error, create_separate)
- Daily bonus (+200 XP) fires once and skips when 0 non-rest daily quests exist
- Achievements (all_categories Renaissance Player, dsa_problems)
- Frontier max 2 active, swap allowed before start, blocked after milestone
- Progressive overload reflects logged ExerciseLog sets on subsequent Monday
"""

from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.database import Base
from app.game_config import DEFAULT_WEEKLY_SPLIT, STARTER_ACHIEVEMENTS
from app.models import *  # noqa: F401, F403
from app.models.achievement import AchievementDef, UserAchievement
from app.models.activity import Activity, XPLedger
from app.models.profile import UserProfile
from app.models.quest import UserQuest
from app.models.user import User, UserStats
from app.services import activity_service, quest_service
from app.services.activity_service import QuestMatchAmbiguousError


async def _make_session() -> tuple[AsyncSession, any]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    db = session_factory()
    for ac in STARTER_ACHIEVEMENTS:
        db.add(
            AchievementDef(
                key=ac.key,
                title=ac.title,
                description=ac.description,
                icon=ac.icon,
                xp_reward=ac.xp_reward,
                condition=ac.condition,
            )
        )
    await db.flush()
    return db, engine


async def _seed_user(db: AsyncSession, email: str, hobbies: list[dict], subjects: list[dict], split: dict | None = None, curiosities: list[str] | None = None, dislikes: list[str] | None = None, daily_min: int = 120, gym_min: int = 60, equipment: list[str] | None = None, exp: str = "intermediate") -> tuple[User, UserProfile]:
    user = User(email=email, username=email.split("@")[0], hashed_password="x")
    db.add(user)
    await db.flush()
    db.add(UserStats(user_id=user.id))
    profile = UserProfile(
        user_id=user.id,
        onboarding_completed=True,
        timezone="Asia/Kolkata",
        goals=["software_engineer", "creative_mastery", "improve_fitness"],
        academic_subjects=subjects,
        gym_experience=exp,
        gym_goal="hypertrophy",
        equipment=equipment or ["bodyweight", "dumbbells", "barbell", "bench", "cables", "machines"],
        gym_days_per_week=6,
        gym_session_minutes=gym_min,
        injuries=[],
        weekly_split=split or dict(DEFAULT_WEEKLY_SPLIT),
        hobbies=hobbies,
        curiosities=curiosities or ["rust", "ui_design", "public_speaking"],
        dislikes=dislikes or [],
        daily_time_minutes=daily_min,
    )
    db.add(profile)
    await db.flush()
    return user, profile


@pytest.mark.asyncio
async def test_partial_completion_50_to_100_and_repeat_100() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "partial@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
        )
        mon = date(2026, 12, 21)
        quests, _ = await quest_service.ensure_today_quests(db, user, profile, mon)
        gym_q = next(q for q in quests if q.section == "GYM")

        # Complete 50%
        out_50 = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completion_ratio=0.5,
        )
        assert not out_50.already_completed
        assert out_50.quest.completion_ratio == 0.5
        assert out_50.quest.completed is False
        assert out_50.xp_delta > 0

        # Repeat 50% -> idempotent 0 XP
        out_50_dup = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completion_ratio=0.5,
        )
        assert out_50_dup.already_completed is True
        assert out_50_dup.xp_delta == 0

        # Complete remaining to 100%
        out_100 = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completion_ratio=1.0,
        )
        assert not out_100.already_completed
        assert out_100.quest.completed is True
        assert out_100.quest.xp_awarded is True
        assert out_100.xp_delta > 0

        # Repeat 100% -> 0 XP and no duplicate ledger row
        xp_before_repeat = user.total_xp
        ledger_before = len((await db.execute(select(XPLedger))).scalars().all())
        out_100_dup = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completion_ratio=1.0,
        )
        ledger_after = len((await db.execute(select(XPLedger))).scalars().all())
        assert out_100_dup.already_completed is True
        assert out_100_dup.xp_delta == 0
        assert user.total_xp == xp_before_repeat
        assert ledger_after == ledger_before

        # Exactly one linked Activity row created for the workout
        acts = (await db.execute(select(Activity).where(Activity.user_id == user.id))).scalars().all()
        assert len(acts) == 1
        # Total ledger sum matches user.total_xp
        ledger_sum = sum(r.xp_amount for r in (await db.execute(select(XPLedger))).scalars().all())
        assert ledger_sum == user.total_xp
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_add_activity_dedupe_and_ambiguity_guard() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "dedupe@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
        )
        mon = date(2026, 12, 21)
        quests, _ = await quest_service.ensure_today_quests(db, user, profile, mon)
        gym_q = next(q for q in quests if q.section == "GYM")

        # Ambiguous gym name raises QuestMatchAmbiguousError
        with pytest.raises(QuestMatchAmbiguousError) as exc:
            await activity_service.log_activity(
                db, user, "FITNESS", "Morning session", 1, 30, "MEDIUM", activity_date=mon,
            )
        assert exc.value.candidates

        # Explicit create_separate logs without touching quest
        sep = await activity_service.log_activity(
            db, user, "FITNESS", "Morning session", 1, 30, "MEDIUM", activity_date=mon, create_separate=True,
        )
        assert sep.linked_quest_id is None
        assert gym_q.completed is False

        # Exact split match auto-links & completes quest once
        linked = await activity_service.log_activity(
            db, user, "FITNESS", "Chest + Triceps Workout", 1, 50, "MEDIUM", activity_date=mon,
        )
        assert linked.linked_quest_id == gym_q.id
        assert gym_q.completed is True
        assert gym_q.xp_awarded is True

        # Trying to complete that same quest afterwards pays 0 XP
        repeat = await quest_service.complete_quest_progress(db, user, profile, gym_q.id, completion_ratio=1.0)
        assert repeat.already_completed is True
        assert repeat.xp_delta == 0
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_all_categories_achievement_and_daily_bonus_rest_day_guard() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "ach@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
        )
        mon = date(2026, 12, 21)
        quests, _ = await quest_service.ensure_today_quests(db, user, profile, mon)
        for idx, q in enumerate(quests):
            out = await quest_service.complete_quest_progress(db, user, profile, q.id, completion_ratio=1.0)
            if idx == len(quests) - 1:
                assert out.daily_bonus_xp == 200

        ua_res = await db.execute(
            select(AchievementDef.key)
            .join(UserAchievement, UserAchievement.achievement_id == AchievementDef.id)
            .where(UserAchievement.user_id == user.id)
        )
        earned_keys = set(ua_res.scalars().all())
        assert "all_categories" in earned_keys
        assert "first_study" in earned_keys
        assert "first_fitness" in earned_keys
        assert "first_hobby" in earned_keys

        # Rest-day-only user with 0 acad/hobby quests gets NO daily bonus
        rest_user, rest_prof = await _seed_user(
            db, "rest@test.dev", hobbies=[], subjects=[], split={d: "rest" for d in ("mon", "tue", "wed", "thu", "fri", "sat", "sun")},
        )
        sun = date(2026, 12, 27)
        await quest_service.ensure_today_quests(db, rest_user, rest_prof, sun)
        bonus = await quest_service.check_daily_completion_bonus(db, rest_user.id, today=sun)
        assert bonus == 0
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_frontier_max_two_swap_and_no_double_award() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "frontier@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
            curiosities=["rust", "ui_design", "public_speaking"],
            dislikes=["cooking"],
        )
        today = date(2026, 12, 21)
        f1 = await quest_service.accept_frontier_quest(db, user, profile, "frontier_rust_cli", today)
        f2 = await quest_service.accept_frontier_quest(db, user, profile, "frontier_ui_redesign", today)

        with pytest.raises(ValueError, match="at most 2"):
            await quest_service.accept_frontier_quest(db, user, profile, "frontier_public_speaking", today)

        # Swap allowed before starting f2
        f2_swapped = await quest_service.swap_frontier_quest(db, user, profile, f2.id, "frontier_public_speaking", today)
        assert f2_swapped.payload["frontier_key"] == "frontier_public_speaking"

        # Complete milestone 0 of f1
        m0 = await quest_service.complete_frontier_milestone(db, user, profile, f1.id, 0, today)
        assert m0.xp_delta > 0
        # Repeat milestone 0 -> 0 XP
        m0_dup = await quest_service.complete_frontier_milestone(db, user, profile, f1.id, 0, today)
        assert m0_dup.already_completed is True
        assert m0_dup.xp_delta == 0

        # Cannot swap f1 after starting it
        with pytest.raises(ValueError, match="after starting"):
            await quest_service.swap_frontier_quest(db, user, profile, f1.id, "frontier_ui_redesign", today)
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_logged_exercise_sets_drive_next_monday_progression() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db, "prog@test.dev", hobbies=[], subjects=[],
            equipment=["barbell", "bench", "dumbbells", "cables", "machines"],
            exp="intermediate",
        )
        mon1 = date(2026, 12, 21)
        quests1, _ = await quest_service.ensure_today_quests(db, user, profile, mon1)
        gym1 = next(q for q in quests1 if q.section == "GYM")
        bench = next(e for e in gym1.payload["exercises"] if e["key"] == "barbell_bench_press")
        assert bench["suggested_weight_kg"] is None

        # Log all sets hitting reps_max=10 at safe RIR=2.0 with 60 kg
        await quest_service.complete_quest_progress(
            db, user, profile, gym1.id, completion_ratio=1.0,
            sets_data=[{
                "exercise_key": "barbell_bench_press",
                "exercise_name": "Barbell Bench Press",
                "sets_data": [{"reps": 10, "weight_kg": 60, "rir": 2.0}] * bench["sets"],
            }],
        )

        mon2 = date(2026, 12, 28)
        quests2, _ = await quest_service.ensure_today_quests(db, user, profile, mon2)
        gym2 = next(q for q in quests2 if q.section == "GYM")
        bench2 = next(e for e in gym2.payload["exercises"] if e["key"] == "barbell_bench_press")
        assert bench2["suggested_weight_kg"] == 62.5
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_today_xp_single_definition_timezone_and_xp_breakdown() -> None:
    from datetime import datetime
    from app.services.xp_ledger_service import get_local_day_xp, get_local_xp_history

    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "ledger@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
        )
        # 2026-12-22 19:00 UTC == 2026-12-23 00:30 IST (belongs to Dec 23 in Asia/Kolkata!)
        db.add_all([
            XPLedger(user_id=user.id, source_type="activity", source_id="a1", xp_amount=200, description="act", created_at=datetime(2026, 12, 22, 19, 0, 0)),
            XPLedger(user_id=user.id, source_type="quest_bonus", source_id="q1", xp_amount=120, description="quest", created_at=datetime(2026, 12, 22, 20, 0, 0)),
            XPLedger(user_id=user.id, source_type="daily_completion", source_id="2026-12-23", xp_amount=200, description="daily", created_at=datetime(2026, 12, 22, 21, 0, 0)),
            XPLedger(user_id=user.id, source_type="achievement", source_id="ach1", xp_amount=500, description="ach", created_at=datetime(2026, 12, 22, 22, 0, 0)),
            # Previous local day (2026-12-22 18:00 UTC == 2026-12-22 23:30 IST)
            XPLedger(user_id=user.id, source_type="activity", source_id="a0", xp_amount=75, description="prev", created_at=datetime(2026, 12, 22, 18, 0, 0)),
        ])
        dec23 = date(2026, 12, 23)
        today_xp = await get_local_day_xp(db, user.id, "Asia/Kolkata", local_date=dec23)
        assert today_xp == 1020  # 200 + 120 + 200 + 500, excludes 75 from Dec 22 IST

        # Same rows in UTC split across Dec 22 (not Dec 23)
        utc_dec23 = await get_local_day_xp(db, user.id, "UTC", local_date=dec23)
        assert utc_dec23 == 0

        # History endpoint helper agrees identically for Dec 23 IST
        hist = await get_local_xp_history(db, user.id, "Asia/Kolkata", days=7, local_today=dec23)
        hist_map = dict(hist)
        assert hist_map[dec23] == 1020
        assert hist_map[date(2026, 12, 22)] == 75

        # Quest XP breakdown includes activity + quest bonus (not just bonus)
        quests, _ = await quest_service.ensure_today_quests(db, user, profile, dec23)
        gym_q = next(q for q in quests if q.section == "GYM")
        bd = quest_service.compute_quest_xp_breakdown(user, gym_q)
        assert bd["estimated_activity_xp"] > 0
        assert bd["quest_bonus_xp"] == gym_q.payload["xp_reward"]
        assert bd["estimated_total_xp"] == bd["estimated_activity_xp"] + bd["quest_bonus_xp"]

        # Frontier breakdown sums milestones + completion bonus
        fq = await quest_service.accept_frontier_quest(db, user, profile, "frontier_rust_cli", dec23)
        fbd = quest_service.compute_quest_xp_breakdown(user, fq)
        assert fbd["estimated_activity_xp"] == 0
        assert fbd["milestone_xp_total"] == 850
        assert fbd["completion_bonus_xp"] == 450
        assert fbd["estimated_total_xp"] == 1300
    finally:
        await db.close()
        await engine.dispose()


@pytest.mark.asyncio
async def test_gym_tick_untick_tick_never_double_awards_and_preserves_saved_exercises() -> None:
    db, engine = await _make_session()
    try:
        user, profile = await _seed_user(
            db,
            "ticks@test.dev",
            hobbies=[{"key": "drawing", "label": "Drawing", "is_custom": False, "current_level": "beginner", "goal": ""}],
            subjects=[{"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": ""}],
        )
        wed = date(2026, 12, 23)
        quests, _ = await quest_service.ensure_today_quests(db, user, profile, wed)
        gym_q = next(q for q in quests if q.section == "GYM")
        ex_keys = [e["key"] for e in gym_q.payload["exercises"]]
        assert len(ex_keys) >= 3

        # Tick first 2 -> save
        first = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completed_exercises=ex_keys[:2],
        )
        xp_after_first = user.total_xp
        assert not first.already_completed
        assert first.quest.completed_exercises == ex_keys[:2]

        # Attempt to untick #2 (send only [ex_keys[0]]) -> 0 XP, saved list keeps both
        untick = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completed_exercises=ex_keys[:1],
        )
        assert untick.already_completed is True
        assert untick.xp_delta == 0
        assert user.total_xp == xp_after_first
        assert untick.quest.completed_exercises == ex_keys[:2]

        # Re-tick #2 (send [ex_keys[0], ex_keys[1]]) -> still 0 XP
        retick = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completed_exercises=ex_keys[:2],
        )
        assert retick.already_completed is True
        assert retick.xp_delta == 0
        assert user.total_xp == xp_after_first

        # Tick #3 -> pays strictly delta for going from 2 -> 3
        third = await quest_service.complete_quest_progress(
            db, user, profile, gym_q.id, completed_exercises=ex_keys[:3],
        )
        assert not third.already_completed
        assert third.xp_delta > 0
        assert third.quest.completed_exercises == ex_keys[:3]

        ledger_sum = sum(r.xp_amount for r in (await db.execute(select(XPLedger))).scalars().all())
        assert ledger_sum == user.total_xp
    finally:
        await db.close()
        await engine.dispose()
