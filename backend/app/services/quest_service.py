"""ASCEND Quest Service — Quest pool, acceptance, tracking, and completion.

Users pick quests from a pool of available templates. Quests are auto-tracked
when matching activities are logged. Completing all daily quests gives a bonus.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.game_config import DAILY_COMPLETION_BONUS_XP
from app.models.quest import QuestTemplate, UserQuest
from app.models.activity import Activity, XPLedger


async def get_available_quests(
    db: AsyncSession,
    user_id: str,
    quest_type: str = "DAILY",
    today: date | None = None,
) -> list[QuestTemplate]:
    """Get quest templates available for user to pick (not already accepted today/this week)."""
    today = today or date.today()

    # Get IDs of templates already accepted by this user for the current period
    if quest_type == "DAILY":
        period_start = today
    else:  # WEEKLY
        period_start = today - timedelta(days=today.weekday())  # Monday

    accepted_subq = select(UserQuest.template_id).where(
        and_(
            UserQuest.user_id == user_id,
            UserQuest.quest_type == quest_type,
            UserQuest.assigned_date >= period_start,
        )
    )

    result = await db.execute(
        select(QuestTemplate).where(
            and_(
                QuestTemplate.quest_type == quest_type,
                QuestTemplate.is_active == True,
                QuestTemplate.id.notin_(accepted_subq),
            )
        )
    )
    return list(result.scalars().all())


async def accept_quest(
    db: AsyncSession,
    user_id: str,
    template_id: str,
    today: date | None = None,
) -> UserQuest:
    """User accepts a quest from the pool."""
    today = today or date.today()

    # Get the template
    result = await db.execute(
        select(QuestTemplate).where(QuestTemplate.id == template_id)
    )
    template = result.scalar_one_or_none()
    if template is None:
        raise ValueError("Quest template not found")

    # Set due date
    if template.quest_type == "DAILY":
        due_date = today
    else:  # WEEKLY
        due_date = today + timedelta(days=(6 - today.weekday()))  # Sunday

    # Determine target
    target = template.target_count or 1

    user_quest = UserQuest(
        user_id=user_id,
        template_id=template_id,
        quest_type=template.quest_type,
        progress=0,
        target=target,
        assigned_date=today,
        due_date=due_date,
    )
    db.add(user_quest)
    await db.flush()

    # Eagerly load the template relationship
    await db.refresh(user_quest, attribute_names=["template"])
    return user_quest


async def get_active_quests(
    db: AsyncSession,
    user_id: str,
    quest_type: str | None = None,
    today: date | None = None,
) -> list[UserQuest]:
    """Get user's active (accepted, not yet expired) quests."""
    today = today or date.today()

    conditions = [
        UserQuest.user_id == user_id,
        UserQuest.due_date >= today,
    ]
    if quest_type:
        conditions.append(UserQuest.quest_type == quest_type)

    result = await db.execute(
        select(UserQuest)
        .options(selectinload(UserQuest.template))
        .where(and_(*conditions))
        .order_by(UserQuest.assigned_date.desc())
    )
    return list(result.scalars().all())


async def update_quest_progress(
    db: AsyncSession,
    user_id: str,
    activity: Activity,
    today: date | None = None,
) -> list[UserQuest]:
    """Update progress on active quests that match the logged activity.

    Returns list of quests that were completed by this activity.
    """
    today = today or date.today()
    completed_quests: list[UserQuest] = []

    # Get all active, incomplete quests for this user
    active_quests = await get_active_quests(db, user_id, today=today)

    for quest in active_quests:
        if quest.completed:
            continue

        template = quest.template

        # Check if activity matches this quest
        if not _activity_matches_quest(activity, template):
            continue

        # Update progress
        if template.target_minutes and activity.duration_minutes:
            # Time-based: add minutes toward target
            # Convert minutes to equivalent "count" for progress tracking
            quest.progress = min(quest.target, quest.progress + 1)
        elif template.target_count:
            quest.progress = min(quest.target, quest.progress + activity.count)
        else:
            quest.progress = min(quest.target, quest.progress + 1)

        # Check completion
        if quest.progress >= quest.target:
            quest.completed = True
            quest.completed_at = datetime.now(timezone.utc)
            quest.xp_earned = template.xp_reward
            completed_quests.append(quest)

            # Add XP ledger entry for quest completion
            ledger = XPLedger(
                user_id=user_id,
                source_type="quest_bonus",
                source_id=quest.id,
                xp_amount=template.xp_reward,
                description=f"Quest completed: {template.title}",
            )
            db.add(ledger)

    return completed_quests


async def check_daily_completion_bonus(
    db: AsyncSession,
    user_id: str,
    today: date | None = None,
) -> int:
    """Check if all daily quests are completed and award bonus if so.

    Returns bonus XP awarded (0 if not all complete or no daily quests).
    """
    today = today or date.today()

    # Get all daily quests for today
    result = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.quest_type == "DAILY",
                UserQuest.assigned_date == today,
            )
        )
    )
    daily_quests = list(result.scalars().all())

    if not daily_quests:
        return 0

    if all(q.completed for q in daily_quests):
        # Check if bonus already awarded today
        existing = await db.execute(
            select(XPLedger).where(
                and_(
                    XPLedger.user_id == user_id,
                    XPLedger.source_type == "daily_completion",
                    func.date(XPLedger.created_at) == today,
                )
            )
        )
        if existing.scalar_one_or_none() is not None:
            return 0

        ledger = XPLedger(
            user_id=user_id,
            source_type="daily_completion",
            source_id=None,
            xp_amount=DAILY_COMPLETION_BONUS_XP,
            description="All daily quests completed!",
        )
        db.add(ledger)
        return DAILY_COMPLETION_BONUS_XP

    return 0


def _activity_matches_quest(activity: Activity, template: QuestTemplate) -> bool:
    """Check if a logged activity counts toward a quest."""
    # Category must match
    if activity.category != template.category:
        return False

    # If template specifies an activity_match, the activity name must contain it
    if template.activity_match:
        if template.activity_match.lower() not in activity.activity_name.lower():
            return False

    # Time-based quests: activity must have duration >= target
    if template.target_minutes and not activity.duration_minutes:
        return False
    if template.target_minutes and activity.duration_minutes:
        if activity.duration_minutes < template.target_minutes:
            return False

    return True
