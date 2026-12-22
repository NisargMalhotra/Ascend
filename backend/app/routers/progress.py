"""Progress router — XP history, category breakdown, timeline, summary, per-section views."""

from __future__ import annotations

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.activity import Activity, XPLedger
from app.models.profile import ExerciseLog, UserProfile
from app.models.quest import UserQuest
from app.models.user import User, UserStats
from app.schemas.progression import (
    CategoryBreakdown,
    ProgressSummary,
    SectionProgressResponse,
    TimelineEvent,
    XPHistoryPoint,
)
from app.services.timezone_utils import user_local_today

router = APIRouter(prefix="/progress", tags=["progress"])

_SECTION_TO_CAT = {
    "GYM": "FITNESS",
    "ACADEMICS": "STUDY",
    "HOBBIES": "HOBBY",
}


async def _local_today(db: AsyncSession, user_id: str):
    res = await db.execute(select(UserProfile.timezone).where(UserProfile.user_id == user_id))
    tz = res.scalar_one_or_none() or "UTC"
    return user_local_today(tz)


@router.get("/xp-history", response_model=list[XPHistoryPoint])
async def xp_history(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(30, ge=7, le=365),
) -> list[XPHistoryPoint]:
    """XP earned per day for the last N days in user's local timezone."""
    today = await _local_today(db, user.id)
    start_date = today - timedelta(days=days)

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

    xp_by_date = {row[0]: row[1] for row in rows}
    points: list[XPHistoryPoint] = []
    current = start_date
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
    return [
        CategoryBreakdown(
            category=row[0],
            total_minutes=row[1],
            total_count=row[2],
            total_xp=row[3],
        )
        for row in result.all()
    ]


@router.get("/section/{section}", response_model=SectionProgressResponse)
async def section_progress(
    section: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> SectionProgressResponse:
    """Dedicated progress view for GYM, ACADEMICS, or HOBBIES."""
    sec = section.upper()
    if sec not in _SECTION_TO_CAT:
        raise HTTPException(status_code=400, detail="Section must be GYM, ACADEMICS, or HOBBIES.")
    category = _SECTION_TO_CAT[sec]

    agg_res = await db.execute(
        select(
            func.count().label("sessions"),
            func.coalesce(func.sum(Activity.duration_minutes), 0).label("minutes"),
            func.coalesce(func.sum(Activity.total_xp_earned), 0).label("xp"),
        ).where(and_(Activity.user_id == user.id, Activity.category == category))
    )
    sessions, minutes, xp = agg_res.one()

    done_res = await db.execute(
        select(func.count())
        .select_from(UserQuest)
        .where(
            and_(
                UserQuest.user_id == user.id,
                UserQuest.section == sec,
                UserQuest.completed == True,
            )
        )
    )
    completed_quests = done_res.scalar() or 0

    topics_res = await db.execute(
        select(UserQuest.topic_tag)
        .where(
            and_(
                UserQuest.user_id == user.id,
                UserQuest.section == sec,
                UserQuest.topic_tag.is_not(None),
                UserQuest.status != "EXPIRED",
            )
        )
        .order_by(desc(UserQuest.assigned_date))
        .limit(10)
    )
    recent_topics = list(dict.fromkeys([t for t in topics_res.scalars().all() if t]))

    bd_res = await db.execute(
        select(
            Activity.activity_name,
            func.sum(Activity.count).label("count"),
            func.coalesce(func.sum(Activity.duration_minutes), 0).label("minutes"),
            func.coalesce(func.sum(Activity.total_xp_earned), 0).label("xp"),
        )
        .where(and_(Activity.user_id == user.id, Activity.category == category))
        .group_by(Activity.activity_name)
        .order_by(desc("xp"))
        .limit(12)
    )
    breakdown = [
        {"name": r[0], "count": int(r[1]), "minutes": int(r[2]), "xp": int(r[3])}
        for r in bd_res.all()
    ]

    exercise_prs: list[dict] = []
    if sec == "GYM":
        log_res = await db.execute(
            select(ExerciseLog)
            .where(ExerciseLog.user_id == user.id)
            .order_by(desc(ExerciseLog.logged_date), desc(ExerciseLog.created_at))
        )
        best_by_ex: dict[str, dict] = {}
        for row in log_res.scalars().all():
            sets = row.sets_data or []
            max_w = max((float(s["weight_kg"]) for s in sets if s.get("weight_kg") is not None), default=None)
            max_r = max((int(s.get("reps") or 0) for s in sets), default=0)
            entry = best_by_ex.get(row.exercise_key)
            if entry is None:
                best_by_ex[row.exercise_key] = {
                    "exercise_key": row.exercise_key,
                    "exercise_name": row.exercise_name,
                    "best_weight_kg": max_w,
                    "best_reps": max_r,
                    "last_logged": row.logged_date.isoformat(),
                    "sessions": 1,
                }
            else:
                entry["sessions"] += 1
                if max_w is not None and (entry["best_weight_kg"] is None or max_w > entry["best_weight_kg"]):
                    entry["best_weight_kg"] = max_w
                if max_r > entry["best_reps"]:
                    entry["best_reps"] = max_r
        exercise_prs = list(best_by_ex.values())

    return SectionProgressResponse(
        section=sec,
        total_sessions=int(sessions or 0),
        total_minutes=int(minutes or 0),
        total_xp=int(xp or 0),
        completed_quests=int(completed_quests),
        recent_topics=recent_topics,
        exercise_prs=exercise_prs,
        breakdown=breakdown,
    )


@router.get("/timeline", response_model=list[TimelineEvent])
async def timeline(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(20, ge=1, le=100),
) -> list[TimelineEvent]:
    """Major milestones — level-ups, achievements, quest completions."""
    today = await _local_today(db, user.id)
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
    events: list[TimelineEvent] = []
    for entry in result.scalars().all():
        event_type = {
            "achievement": "achievement",
            "quest_bonus": "quest_complete",
            "daily_completion": "daily_bonus",
        }.get(entry.source_type, "other")
        events.append(
            TimelineEvent(
                event_type=event_type,
                description=entry.description,
                date=entry.created_at.date() if entry.created_at else today,
                xp=entry.xp_amount,
            )
        )
    return events


@router.get("/summary", response_model=ProgressSummary)
async def progress_summary(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ProgressSummary:
    """Aggregate stats for the progress page."""
    stats_result = await db.execute(
        select(UserStats).where(UserStats.user_id == user.id)
    )
    stats = stats_result.scalar_one_or_none()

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
