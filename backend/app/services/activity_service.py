"""ASCEND Activity Service — Orchestrates activity logging and all side effects.

Uses the user's local timezone and configured rest days for momentum, enforces
deduplication against open daily quests (raising QuestMatchAmbiguousError rather
than guessing), and feeds every payout through the shared XP/level/rank/
achievement pipeline.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.game_config import Category, Difficulty
from app.models.achievement import AchievementDef
from app.models.activity import Activity, XPLedger
from app.models.profile import ExerciseLog, UserProfile
from app.models.quest import UserQuest
from app.models.user import User, UserStats
from app.services import achievement_service, momentum as momentum_service, quest_service, xp_engine
from app.services.level_system import determine_rank, level_from_xp
from app.services.timezone_utils import rest_weekdays_from_split, user_local_today

_CATEGORY_TO_SECTION: dict[str, str] = {
    "FITNESS": "GYM",
    "STUDY": "ACADEMICS",
    "HOBBY": "HOBBIES",
}


class QuestMatchAmbiguousError(Exception):
    """Raised when a logged activity might match an open quest ambiguously."""

    def __init__(self, message: str, candidates: list[dict[str, Any]]) -> None:
        super().__init__(message)
        self.message = message
        self.candidates = candidates


@dataclass
class ActivityResult:
    """Full result of logging an activity."""

    activity: Activity
    new_total_xp: int
    new_level: int
    new_rank: str
    level_up: bool
    rank_up: bool
    new_momentum_days: float
    new_momentum_multiplier: float
    new_attributes: dict[str, int]
    achievements_earned: list[AchievementDef]
    quests_completed: list[str]
    daily_bonus_xp: int
    quest_bonus_xp: int = 0
    achievements_xp: int = 0
    total_xp_gained: int = 0
    linked_quest_id: str | None = None


def _score_activity_quest_match(activity_name: str, quest: UserQuest) -> str:
    """Classify match strength: 'exact', 'ambiguous', or 'none'."""
    name_l = activity_name.strip().lower()
    payload = quest.payload or {}
    if quest.section == "GYM":
        if payload.get("is_rest_day"):
            return "none"
        split_label = str(payload.get("split_label", "")).lower()
        split_key = str(payload.get("split_key", "")).replace("_", " ").lower()
        split_tokens = [tok for tok in split_key.split() if len(tok) >= 3]
        if split_label and split_label in name_l:
            return "exact"
        if split_tokens and any(tok in name_l for tok in split_tokens):
            return "exact"
        if any(word in name_l for word in ("gym", "workout", "lift", "training", "session")):
            return "ambiguous"
        return "ambiguous"  # Any other FITNESS log on a training day prompts user instead of double-counting

    # ACADEMICS or HOBBIES
    subject_key = str(payload.get("subject_or_hobby", "")).replace("_", " ").lower()
    subject_label = str(payload.get("subject_or_hobby_label", "")).lower()
    title = str(payload.get("title", "")).lower()
    topic_part = (quest.topic_tag or "").split(":")[-1].replace("_", " ").lower()

    if title and title in name_l:
        return "exact"
    if topic_part and len(topic_part) >= 3 and topic_part in name_l:
        return "exact"
    if (subject_key and subject_key in name_l) or (subject_label and subject_label in name_l):
        return "ambiguous"
    return "none"


async def _find_candidate_matches(
    db: AsyncSession,
    user_id: str,
    category: str,
    activity_name: str,
    today: date,
) -> tuple[UserQuest | None, list[UserQuest]]:
    """Return (single_exact_match, ambiguous_candidates)."""
    section = _CATEGORY_TO_SECTION.get(category)
    if not section:
        return None, []

    result = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.quest_type == "DAILY",
                UserQuest.assigned_date == today,
                UserQuest.section == section,
                UserQuest.status == "ACTIVE",
                UserQuest.completed == False,
                UserQuest.linked_activity_id.is_(None),
            )
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    open_quests = list(result.scalars().all())
    exact: list[UserQuest] = []
    ambiguous: list[UserQuest] = []

    for q in open_quests:
        if (q.payload or {}).get("is_rest_day"):
            continue
        strength = _score_activity_quest_match(activity_name, q)
        if strength == "exact":
            exact.append(q)
        elif strength == "ambiguous":
            ambiguous.append(q)

    if len(exact) == 1 and not ambiguous:
        return exact[0], []
    if len(exact) > 1 or ambiguous:
        return None, exact + ambiguous
    return None, []


async def get_user_profile(db: AsyncSession, user_id: str) -> UserProfile | None:
    result = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user_id)
    )
    return result.scalar_one_or_none()


async def log_activity(
    db: AsyncSession,
    user: User,
    category: str,
    activity_name: str,
    count: int,
    duration_minutes: int | None = None,
    difficulty: str | None = None,
    activity_date: date | None = None,
    link_quest_id: str | None = None,
    create_separate: bool = False,
    exercise_logs: list[dict[str, Any]] | None = None,
) -> ActivityResult:
    """Log an activity and process all game effects without double-counting."""
    profile = await get_user_profile(db, user.id)
    tz_name = profile.timezone if profile else "UTC"
    rest_days = rest_weekdays_from_split(profile.weekly_split if profile else None)
    today = activity_date or user_local_today(tz_name)

    old_level = user.level
    old_rank = user.rank

    # Lock User row first to serialize concurrent quest/activity XP updates on Postgres
    user_lock_res = await db.execute(
        select(User)
        .where(User.id == user.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    user = user_lock_res.scalar_one()

    # Resolve quest link before writing anything
    target_quest: UserQuest | None = None
    if link_quest_id:
        q_res = await db.execute(
            select(UserQuest)
            .where(and_(UserQuest.id == link_quest_id, UserQuest.user_id == user.id))
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        candidate = q_res.scalar_one_or_none()
        if candidate is None:
            raise ValueError("Linked quest not found.")
        if candidate.completed or candidate.xp_awarded or candidate.status != "ACTIVE":
            raise ValueError("Linked quest is already completed or inactive.")
        if candidate.linked_activity_id is not None:
            raise ValueError("Linked quest already has an activity attached.")
        target_quest = candidate
    elif not create_separate:
        exact_match, ambiguous = await _find_candidate_matches(
            db, user.id, category, activity_name, today
        )
        if ambiguous:
            raise QuestMatchAmbiguousError(
                "This activity may match an open quest. Confirm whether to link it or log separately.",
                candidates=[
                    {
                        "id": q.id,
                        "section": q.section,
                        "title": (q.payload or {}).get("title") or q.topic_tag or "Open Quest",
                        "estimated_minutes": (q.payload or {}).get("estimated_minutes"),
                        "xp_reward": (q.payload or {}).get("xp_reward", 0),
                    }
                    for q in ambiguous
                ],
            )
        target_quest = exact_match

    # 1. Update momentum respecting user's rest days (with anti-freeze cap)
    cat = Category(category)
    diff = Difficulty(difficulty) if difficulty else None
    momentum_state = momentum_service.update_momentum(
        current_momentum=user.momentum_days,
        last_activity_date=user.last_activity_date,
        today=today,
        rest_weekdays=rest_days,
    )

    # 2. Calculate XP
    xp_result = xp_engine.calculate_xp(
        category=cat,
        count=count,
        momentum_multiplier=momentum_state.multiplier,
        duration_minutes=duration_minutes,
        difficulty=diff,
    )

    # 3. Create activity record (dedupe_key binds it to linked quest if any)
    dedupe_key = f"quest:{target_quest.id}" if target_quest is not None else None
    activity = Activity(
        user_id=user.id,
        category=category,
        activity_name=activity_name,
        count=count,
        duration_minutes=duration_minutes,
        difficulty=difficulty,
        base_xp=xp_result.base_xp,
        momentum_multiplier=momentum_state.multiplier,
        total_xp_earned=xp_result.total_xp,
        attribute_gains=xp_result.attribute_gains,
        dedupe_key=dedupe_key,
        activity_date=today,
    )
    db.add(activity)
    await db.flush()

    # 4. XP ledger entry
    db.add(
        XPLedger(
            user_id=user.id,
            source_type="activity",
            source_id=activity.id,
            xp_amount=xp_result.total_xp,
            description=f"{activity_name} ({category})",
        )
    )

    # Optional gym exercise logs for progressive overload
    if exercise_logs:
        for entry in exercise_logs:
            ex_key = str(entry.get("exercise_key", "")).strip()
            ex_name = str(entry.get("exercise_name", ex_key)).strip()
            sets_data = entry.get("sets_data") or []
            if ex_key and sets_data:
                db.add(
                    ExerciseLog(
                        user_id=user.id,
                        activity_id=activity.id,
                        user_quest_id=target_quest.id if target_quest else None,
                        exercise_key=ex_key,
                        exercise_name=ex_name,
                        sets_data=sets_data,
                        logged_date=today,
                    )
                )

    # 5. Update user state
    user.total_xp += xp_result.total_xp
    user.momentum_days = momentum_state.momentum_days
    if user.last_activity_date is None or today > user.last_activity_date:
        user.last_activity_date = today

    attrs = dict(user.attributes)
    for attr_name, gain in xp_result.attribute_gains.items():
        attrs[attr_name] = attrs.get(attr_name, 0) + gain
    user.attributes = attrs

    user.level = level_from_xp(user.total_xp)
    user.rank = determine_rank(user.level, user.attributes).rank.value

    # 6. Update UserStats
    stats = await _get_or_create_stats(db, user.id)
    if category == "STUDY":
        stats.total_study_minutes += duration_minutes or 0
        if "dsa" in activity_name.lower():
            stats.dsa_problems_solved += count
    elif category == "FITNESS":
        stats.total_gym_sessions += count
    elif category == "HOBBY":
        stats.total_hobby_minutes += duration_minutes or 0

    stats.current_momentum_days = int(momentum_state.momentum_days)
    if momentum_state.momentum_days > stats.longest_momentum:
        stats.longest_momentum = int(momentum_state.momentum_days)

    # 7. Complete linked quest once (or update legacy template quests)
    completed_titles: list[str] = []
    quest_bonus_xp = 0
    if target_quest is not None:
        bonus_xp = await quest_service.mark_linked_quest_complete(
            db, user, target_quest, activity, today=today
        )
        quest_bonus_xp = max(0, bonus_xp)
        if bonus_xp >= 0 and target_quest.completed:
            title = (
                (target_quest.payload or {}).get("title")
                or (target_quest.template.title if target_quest.template else "Quest")
            )
            completed_titles.append(title)
    elif not create_separate:
        completed_quests = await quest_service.update_quest_progress(
            db, user.id, activity, today=today
        )
        for q in completed_quests:
            user.total_xp += q.xp_earned
            quest_bonus_xp += int(q.xp_earned or 0)
            if q.template and q.template.attribute_reward:
                attrs = dict(user.attributes)
                for attr_name, gain in q.template.attribute_reward.items():
                    attrs[attr_name] = attrs.get(attr_name, 0) + gain
                user.attributes = attrs
            completed_titles.append(
                q.template.title if q.template else ((q.payload or {}).get("title") or "Quest")
            )

    daily_bonus = await quest_service.check_daily_completion_bonus(
        db, user.id, today=today
    )
    user.total_xp += daily_bonus

    user.level = level_from_xp(user.total_xp)
    user.rank = determine_rank(user.level, user.attributes).rank.value

    # 8. Check achievements
    earned = await achievement_service.check_achievements(
        db, user, today=today, tz_name=tz_name
    )
    if earned:
        user.level = level_from_xp(user.total_xp)
        user.rank = determine_rank(user.level, user.attributes).rank.value

    achievements_xp = sum(int(a.xp_reward or 0) for a in earned)
    total_xp_gained = xp_result.total_xp + quest_bonus_xp + daily_bonus + achievements_xp

    return ActivityResult(
        activity=activity,
        new_total_xp=user.total_xp,
        new_level=user.level,
        new_rank=user.rank,
        level_up=user.level > old_level,
        rank_up=user.rank != old_rank,
        new_momentum_days=momentum_state.momentum_days,
        new_momentum_multiplier=momentum_state.multiplier,
        new_attributes=dict(user.attributes),
        achievements_earned=earned,
        quests_completed=completed_titles,
        daily_bonus_xp=daily_bonus,
        quest_bonus_xp=quest_bonus_xp,
        achievements_xp=achievements_xp,
        total_xp_gained=total_xp_gained,
        linked_quest_id=target_quest.id if target_quest else None,
    )


async def preview_activity(
    user: User,
    category: str,
    count: int,
    duration_minutes: int | None = None,
    difficulty: str | None = None,
) -> xp_engine.XPResult:
    """Preview XP without saving. Uses current momentum."""
    cat = Category(category)
    diff = Difficulty(difficulty) if difficulty else None
    multiplier = momentum_service.get_multiplier(user.momentum_days)

    return xp_engine.calculate_xp(
        category=cat,
        count=count,
        momentum_multiplier=multiplier,
        duration_minutes=duration_minutes,
        difficulty=diff,
    )


async def _get_or_create_stats(db: AsyncSession, user_id: str) -> UserStats:
    result = await db.execute(
        select(UserStats).where(UserStats.user_id == user_id)
    )
    stats = result.scalar_one_or_none()
    if stats is None:
        stats = UserStats(user_id=user_id)
        db.add(stats)
        await db.flush()
    return stats
