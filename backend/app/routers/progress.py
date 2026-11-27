"""Progress router — XP history, category breakdown, timeline, summary."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, and_, desc, cast, Date
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User, UserStats
from app.models.activity import Activity, XPLedger
from app.schemas.progression import (
    CategoryBreakdown,
    ProgressSummary,
    TimelineEvent,
    XPHistoryPoint,
)

router = APIRouter(prefix="/progress", tags=["progress"])


@router.get("/xp-history", response_model=list[XPHistoryPoint])
async def xp_history(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(30, ge=7, le=365),
) -> list[XPHistoryPoint]:
    """XP earned per day for the last N days."""
    start_date = date.today() - timedelta(days=days)

    result = await db.execute(
        select(
            Activity.activity_date,
            func.sum(Activity.total_xp_earned).label("xp"),
        )
        .where(
            and_(
                Activity.user_id == user.id,
                Activity.activity_date >= start_date,
            )
        )
        .group_by(Activity.activity_date)
        .order_by(Activity.activity_date)
    )
    rows = result.all()

    # Fill in zero-XP days for a complete chart
    xp_by_date: dict[date, int] = {row[0]: row[1] for row in rows}
    points: list[XPHistoryPoint] = []
    current = start_date
    today = date.today()
    while current <= today:
        points.append(XPHistoryPoint(date=current, xp=xp_by_date.get(current, 0)))
        current += timedelta(days=1)

    return points


@router.get("/category-breakdown", response_model=list[CategoryBreakdown])
async def category_breakdown(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[CategoryBreakdown]:
    """Time and XP per category (all time)."""
    result = await db.execute(
        select(
            Activity.category,
            func.coalesce(func.sum(Activity.duration_minutes), 0).label("total_minutes"),
            func.sum(Activity.count).label("total_count"),
            func.sum(Activity.total_xp_earned).label("total_xp"),
        )
        .where(Activity.user_id == user.id)
        .group_by(Activity.category)
    )
    rows = result.all()
    return [
        CategoryBreakdown(
            category=row[0],
            total_minutes=row[1],
            total_count=row[2],
            total_xp=row[3],
        )
        for row in rows
    ]


@router.get("/timeline", response_model=list[TimelineEvent])
async def timeline(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(20, ge=1, le=100),
) -> list[TimelineEvent]:
    """Major milestones — level-ups, achievements, quest completions."""
    events: list[TimelineEvent] = []

    # Get XP ledger for milestones
    result = await db.execute(
        select(XPLedger)
        .where(
            and_(
                XPLedger.user_id == user.id,
                XPLedger.source_type.in_(["achievement", "quest_bonus", "daily_completion"]),
            )
        )
        .order_by(desc(XPLedger.created_at))
        .limit(limit)
    )
    ledger_entries = result.scalars().all()

    for entry in ledger_entries:
        event_type = {
            "achievement": "achievement",
            "quest_bonus": "quest_complete",
            "daily_completion": "daily_bonus",
        }.get(entry.source_type, "other")

        events.append(TimelineEvent(
            event_type=event_type,
            description=entry.description,
            date=entry.created_at.date() if entry.created_at else date.today(),
            xp=entry.xp_amount,
        ))

    return events


@router.get("/summary", response_model=ProgressSummary)
async def progress_summary(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ProgressSummary:
    """Aggregate stats for the progress page."""
    # Get user stats
    stats_result = await db.execute(
        select(UserStats).where(UserStats.user_id == user.id)
    )
    stats = stats_result.scalar_one_or_none()

    # Count total activities and distinct active days
    count_result = await db.execute(
        select(
            func.count().label("total"),
            func.count(func.distinct(Activity.activity_date)).label("days"),
        ).where(Activity.user_id == user.id)
    )
    counts = count_result.one()

    return ProgressSummary(
        total_study_minutes=stats.total_study_minutes if stats else 0,
        total_gym_sessions=stats.total_gym_sessions if stats else 0,
        total_hobby_minutes=stats.total_hobby_minutes if stats else 0,
        dsa_problems_solved=stats.dsa_problems_solved if stats else 0,
        longest_momentum=stats.longest_momentum if stats else 0,
        current_momentum_days=stats.current_momentum_days if stats else 0,
        total_activities=counts[0],
        total_xp=user.total_xp,
        level=user.level,
        rank=user.rank,
        days_active=counts[1],
    )
