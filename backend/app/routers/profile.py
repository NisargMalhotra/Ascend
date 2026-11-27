"""Profile router — player stats, achievements."""

from __future__ import annotations

import random
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.game_config import MOTIVATIONAL_QUOTES
from app.models.user import User
from app.models.activity import Activity
from app.schemas.achievement import UserAchievementResponse
from app.schemas.progression import PlayerStatsResponse
from app.services.level_system import get_level_info, determine_rank
from app.services.momentum import get_current_state
from app.services import achievement_service

router = APIRouter(prefix="/player", tags=["player"])


@router.get("/stats", response_model=PlayerStatsResponse)
async def player_stats(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> PlayerStatsResponse:
    """Full player state for the dashboard."""
    from datetime import date

    level_info = get_level_info(user.total_xp)
    rank_info = determine_rank(user.level, user.attributes)
    momentum_state = get_current_state(user.momentum_days)

    # Today's XP
    today = date.today()
    result = await db.execute(
        select(func.coalesce(func.sum(Activity.total_xp_earned), 0)).where(
            and_(
                Activity.user_id == user.id,
                Activity.activity_date == today,
            )
        )
    )
    today_xp = result.scalar() or 0

    quote = random.choice(MOTIVATIONAL_QUOTES)

    return PlayerStatsResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        level=level_info.level,
        total_xp=user.total_xp,
        current_level_xp=level_info.current_level_xp,
        xp_for_next_level=level_info.xp_for_next_level,
        progress_pct=level_info.progress_pct,
        rank=rank_info.rank.value,
        promoted_early=rank_info.promoted_early,
        momentum_days=momentum_state.momentum_days,
        momentum_multiplier=momentum_state.multiplier,
        momentum_tier=momentum_state.tier_name,
        next_tier_days=momentum_state.next_tier_days,
        attributes=user.attributes,
        today_xp=today_xp,
        quote=quote,
    )


@router.get("/achievements", response_model=list[UserAchievementResponse])
async def player_achievements(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[UserAchievementResponse]:
    """List all achievements earned by the player."""
    achievements = await achievement_service.get_user_achievements(db, user.id)
    return [UserAchievementResponse.model_validate(a) for a in achievements]
