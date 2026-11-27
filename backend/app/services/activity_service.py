"""ASCEND Activity Service — Orchestrates activity logging and all side effects.

This is the main entry point for logging activities. It coordinates:
XP calculation → momentum update → record creation → user state update →
quest progress → achievement checks → response assembly.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from dataclasses import dataclass

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.game_config import Category, Difficulty
from app.models.user import User, UserStats
from app.models.activity import Activity, XPLedger
from app.models.achievement import AchievementDef
from app.services import xp_engine, momentum as momentum_service
from app.services.level_system import level_from_xp, get_level_info, determine_rank
from app.services import quest_service, achievement_service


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


async def log_activity(
    db: AsyncSession,
    user: User,
    category: str,
    activity_name: str,
    count: int,
    duration_minutes: int | None = None,
    difficulty: str | None = None,
    activity_date: date | None = None,
) -> ActivityResult:
    """Log an activity and process all game effects."""
    today = activity_date or date.today()
    old_level = user.level
    old_rank = user.rank

    # 1. Update momentum
    cat = Category(category)
    diff = Difficulty(difficulty) if difficulty else None

    momentum_state = momentum_service.update_momentum(
        current_momentum=user.momentum_days,
        last_activity_date=user.last_activity_date,
        today=today,
    )

    # 2. Calculate XP
    xp_result = xp_engine.calculate_xp(
        category=cat,
        count=count,
        momentum_multiplier=momentum_state.multiplier,
        duration_minutes=duration_minutes,
        difficulty=diff,
    )

    # 3. Create activity record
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
        activity_date=today,
    )
    db.add(activity)
    await db.flush()  # Get the activity ID

    # 4. XP ledger entry
    ledger = XPLedger(
        user_id=user.id,
        source_type="activity",
        source_id=activity.id,
        xp_amount=xp_result.total_xp,
        description=f"{activity_name} ({category})",
    )
    db.add(ledger)

    # 5. Update user state
    user.total_xp += xp_result.total_xp
    user.momentum_days = momentum_state.momentum_days
    user.last_activity_date = today

    # Update attributes
    attrs = dict(user.attributes)  # Copy to trigger change detection
    for attr_name, gain in xp_result.attribute_gains.items():
        attrs[attr_name] = attrs.get(attr_name, 0) + gain
    user.attributes = attrs

    # Recalculate level and rank
    new_level = level_from_xp(user.total_xp)
    user.level = new_level
    rank_info = determine_rank(new_level, user.attributes)
    user.rank = rank_info.rank.value

    # 6. Update UserStats
    stats = await _get_or_create_stats(db, user.id)
    if category == "STUDY":
        stats.total_study_minutes += (duration_minutes or 0)
        if "dsa" in activity_name.lower():
            stats.dsa_problems_solved += count
    elif category == "FITNESS":
        stats.total_gym_sessions += count
    elif category == "HOBBY":
        stats.total_hobby_minutes += (duration_minutes or 0)

    stats.current_momentum_days = int(momentum_state.momentum_days)
    if momentum_state.momentum_days > stats.longest_momentum:
        stats.longest_momentum = int(momentum_state.momentum_days)

    # 7. Update quest progress
    completed_quests = await quest_service.update_quest_progress(
        db, user.id, activity, today=today
    )
    quest_xp = sum(q.xp_earned for q in completed_quests)
    user.total_xp += quest_xp

    # Apply attribute rewards from completed quests
    for q in completed_quests:
        if q.template.attribute_reward:
            attrs = dict(user.attributes)
            for attr_name, gain in q.template.attribute_reward.items():
                attrs[attr_name] = attrs.get(attr_name, 0) + gain
            user.attributes = attrs

    # Check daily completion bonus
    daily_bonus = await quest_service.check_daily_completion_bonus(
        db, user.id, today=today
    )
    user.total_xp += daily_bonus

    # Recalculate level/rank after quest/bonus XP
    if quest_xp > 0 or daily_bonus > 0:
        user.level = level_from_xp(user.total_xp)
        rank_info = determine_rank(user.level, user.attributes)
        user.rank = rank_info.rank.value

    # 8. Check achievements
    earned = await achievement_service.check_achievements(db, user, today=today)
    # Recalculate one more time if achievement XP was added
    if earned:
        user.level = level_from_xp(user.total_xp)
        rank_info = determine_rank(user.level, user.attributes)
        user.rank = rank_info.rank.value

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
        quests_completed=[q.template.title for q in completed_quests],
        daily_bonus_xp=daily_bonus,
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
    """Get or create the UserStats row for a user."""
    result = await db.execute(
        select(UserStats).where(UserStats.user_id == user_id)
    )
    stats = result.scalar_one_or_none()
    if stats is None:
        stats = UserStats(user_id=user_id)
        db.add(stats)
        await db.flush()
    return stats
