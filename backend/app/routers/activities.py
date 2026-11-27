"""Activities router — log activities, preview XP, list history."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.models.activity import Activity
from app.schemas.activity import (
    ActivityCreate,
    ActivityLogResult,
    ActivityPreview,
    ActivityPreviewResponse,
    ActivityResponse,
    AchievementEarned,
)
from app.services import activity_service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityLogResult, status_code=201)
async def log_activity(
    body: ActivityCreate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ActivityLogResult:
    """Log a new activity and get full progression update."""
    result = await activity_service.log_activity(
        db=db,
        user=user,
        category=body.category,
        activity_name=body.activity_name,
        count=body.count,
        duration_minutes=body.duration_minutes,
        difficulty=body.difficulty,
        activity_date=body.activity_date,
    )

    return ActivityLogResult(
        activity=ActivityResponse.model_validate(result.activity),
        new_total_xp=result.new_total_xp,
        new_level=result.new_level,
        new_rank=result.new_rank,
        level_up=result.level_up,
        rank_up=result.rank_up,
        new_momentum_days=result.new_momentum_days,
        new_momentum_multiplier=result.new_momentum_multiplier,
        new_attributes=result.new_attributes,
        achievements_earned=[
            AchievementEarned(
                key=a.key, title=a.title, icon=a.icon, xp_reward=a.xp_reward
            )
            for a in result.achievements_earned
        ],
        quests_completed=result.quests_completed,
    )


@router.post("/preview", response_model=ActivityPreviewResponse)
async def preview_xp(
    body: ActivityPreview,
    user: Annotated[User, Depends(get_current_user)],
) -> ActivityPreviewResponse:
    """Preview XP and attribute gains without saving."""
    result = await activity_service.preview_activity(
        user=user,
        category=body.category,
        count=body.count,
        duration_minutes=body.duration_minutes,
        difficulty=body.difficulty,
    )
    return ActivityPreviewResponse(
        base_xp=result.base_xp,
        momentum_multiplier=result.momentum_multiplier,
        total_xp=result.total_xp,
        attribute_gains=result.attribute_gains,
    )


@router.get("", response_model=list[ActivityResponse])
async def list_activities(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    category: str | None = None,
) -> list[ActivityResponse]:
    """List user's activity history, newest first."""
    query = (
        select(Activity)
        .where(Activity.user_id == user.id)
        .order_by(desc(Activity.created_at))
        .limit(limit)
        .offset(offset)
    )
    if category:
        query = query.where(Activity.category == category)

    result = await db.execute(query)
    activities = result.scalars().all()
    return [ActivityResponse.model_validate(a) for a in activities]
