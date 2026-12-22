"""Activities router — log activities (with dedupe/ambiguity guard), preview XP, list history."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.activity import Activity
from app.models.user import User
from app.schemas.activity import (
    AchievementEarned,
    ActivityCreate,
    ActivityLogResult,
    ActivityPreview,
    ActivityPreviewResponse,
    ActivityResponse,
)
from app.services import activity_service
from app.services.activity_service import QuestMatchAmbiguousError

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityLogResult, status_code=201)
async def log_activity(
    body: ActivityCreate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Log a new activity and get full progression update.

    If the activity ambiguously matches an open daily quest and neither
    link_quest_id nor create_separate is specified, returns 409 with
    code='QUEST_MATCH_AMBIGUOUS' and candidate quests for user confirmation.
    """
    exercise_logs = (
        [el.model_dump() for el in body.exercise_logs]
        if body.exercise_logs
        else None
    )
    try:
        result = await activity_service.log_activity(
            db=db,
            user=user,
            category=body.category,
            activity_name=body.activity_name,
            count=body.count,
            duration_minutes=body.duration_minutes,
            difficulty=body.difficulty,
            activity_date=body.activity_date,
            link_quest_id=body.link_quest_id,
            create_separate=body.create_separate,
            exercise_logs=exercise_logs,
        )
    except QuestMatchAmbiguousError as exc:
        return JSONResponse(
            status_code=409,
            content={
                "detail": exc.message,
                "code": "QUEST_MATCH_AMBIGUOUS",
                "candidates": exc.candidates,
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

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
        quest_bonus_xp=result.quest_bonus_xp,
        daily_bonus_xp=result.daily_bonus_xp,
        achievements_xp=result.achievements_xp,
        total_xp_gained=result.total_xp_gained,
        linked_quest_id=result.linked_quest_id,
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
