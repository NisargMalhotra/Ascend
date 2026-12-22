"""ASCEND Achievement Service — Evaluates and awards achievements.

After each activity, checks all unearned achievements against current player
state. Awards any that are newly satisfied.
"""

from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.achievement import AchievementDef, UserAchievement
from app.models.activity import Activity, XPLedger
from app.models.user import User


async def check_achievements(
    db: AsyncSession,
    user: User,
    today: date | None = None,
) -> list[AchievementDef]:
    """Check all unearned achievements and award any that are now satisfied.

    Returns list of newly earned achievement definitions.
    """
    today = today or date.today()
    newly_earned: list[AchievementDef] = []

    # Get IDs of already earned achievements
    earned_result = await db.execute(
        select(UserAchievement.achievement_id).where(
            UserAchievement.user_id == user.id
        )
    )
    earned_ids = set(earned_result.scalars().all())

    # Get all achievement definitions
    all_defs_result = await db.execute(select(AchievementDef))
    all_defs = list(all_defs_result.scalars().all())

    for achievement in all_defs:
        if achievement.id in earned_ids:
            continue

        if await _evaluate_condition(db, user, achievement.condition, today):
            # Award it
            user_achievement = UserAchievement(
                user_id=user.id,
                achievement_id=achievement.id,
            )
            db.add(user_achievement)

            # XP ledger entry
            ledger = XPLedger(
                user_id=user.id,
                source_type="achievement",
                source_id=achievement.id,
                xp_amount=achievement.xp_reward,
                description=f"Achievement: {achievement.title}",
            )
            db.add(ledger)

            # Add XP to user
            user.total_xp += achievement.xp_reward

            newly_earned.append(achievement)

    return newly_earned


async def get_user_achievements(
    db: AsyncSession,
    user_id: str,
) -> list[UserAchievement]:
    """Get all achievements earned by a user."""
    result = await db.execute(
        select(UserAchievement)
        .options(selectinload(UserAchievement.achievement_def))
        .where(UserAchievement.user_id == user_id)
        .order_by(UserAchievement.earned_at.desc())
    )
    return list(result.scalars().all())


async def _evaluate_condition(
    db: AsyncSession,
    user: User,
    condition: dict,
    today: date,
) -> bool:
    """Evaluate an achievement condition against current state."""
    ctype = condition.get("type")
    threshold = condition.get("threshold", 0)

    if ctype == "activity_count":
        result = await db.execute(
            select(func.count()).select_from(Activity).where(
                Activity.user_id == user.id
            )
        )
        count = result.scalar() or 0
        return count >= threshold

    elif ctype == "momentum_days":
        return user.momentum_days >= threshold

    elif ctype == "level":
        return user.level >= threshold

    elif ctype == "category_count":
        category = condition.get("category", "")
        result = await db.execute(
            select(func.count()).select_from(Activity).where(
                and_(Activity.user_id == user.id, Activity.category == category)
            )
        )
        count = result.scalar() or 0
        return count >= threshold

    elif ctype == "dsa_problems":
        from app.models.user import UserStats
        result = await db.execute(
            select(UserStats).where(UserStats.user_id == user.id)
        )
        stats = result.scalar_one_or_none()
        if stats:
            return stats.dsa_problems_solved >= threshold
        return False

    elif ctype == "rank":
        target_rank = condition.get("rank", "")
        rank_order = ["E", "D", "C", "B", "A", "S", "SS"]
        if user.rank in rank_order and target_rank in rank_order:
            return rank_order.index(user.rank) >= rank_order.index(target_rank)
        return False

    elif ctype == "daily_all_categories":
        result = await db.execute(
            select(func.count(func.distinct(Activity.category))).where(
                and_(
                    Activity.user_id == user.id,
                    Activity.activity_date == today,
                )
            )
        )
        distinct_categories = result.scalar() or 0
        return distinct_categories >= 3

    elif ctype == "daily_xp":
        from app.models.quest import UserQuest
        act_result = await db.execute(
            select(func.coalesce(func.sum(Activity.total_xp_earned), 0)).where(
                and_(
                    Activity.user_id == user.id,
                    Activity.activity_date == today,
                )
            )
        )
        quest_result = await db.execute(
            select(func.coalesce(func.sum(UserQuest.xp_earned), 0)).where(
                and_(
                    UserQuest.user_id == user.id,
                    UserQuest.assigned_date == today,
                    UserQuest.status != "EXPIRED",
                )
            )
        )
        daily_xp = (act_result.scalar() or 0) + (quest_result.scalar() or 0)
        return daily_xp >= threshold

    return False
