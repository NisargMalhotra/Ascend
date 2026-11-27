"""Quests router — available pool, accept, active quests."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.quest import (
    AcceptQuestRequest,
    QuestTemplateResponse,
    UserQuestResponse,
)
from app.services import quest_service

router = APIRouter(prefix="/quests", tags=["quests"])


@router.get("/available", response_model=list[QuestTemplateResponse])
async def get_available_quests(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    quest_type: str = Query("DAILY", pattern="^(DAILY|WEEKLY)$"),
) -> list[QuestTemplateResponse]:
    """Get quests available for the user to pick from the pool.

    Quests already accepted for today (daily) or this week (weekly) are excluded.
    Higher XP and harder difficulty quests are highlighted by the frontend.
    """
    templates = await quest_service.get_available_quests(
        db, user.id, quest_type=quest_type
    )
    return [QuestTemplateResponse.model_validate(t) for t in templates]


@router.post("/accept", response_model=UserQuestResponse, status_code=201)
async def accept_quest(
    body: AcceptQuestRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserQuestResponse:
    """Accept a quest from the available pool."""
    try:
        user_quest = await quest_service.accept_quest(
            db, user.id, body.template_id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return UserQuestResponse.model_validate(user_quest)


@router.get("/active", response_model=list[UserQuestResponse])
async def get_active_quests(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    quest_type: str | None = Query(None, pattern="^(DAILY|WEEKLY)$"),
) -> list[UserQuestResponse]:
    """Get user's currently active quests."""
    quests = await quest_service.get_active_quests(
        db, user.id, quest_type=quest_type
    )
    return [UserQuestResponse.model_validate(q) for q in quests]
