"""Profile router — player stats, achievements, onboarding catalog & preferences."""

from __future__ import annotations

import random
from datetime import datetime
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.game_config import (
    ACADEMIC_SUBJECT_OPTIONS,
    CURIOSITY_OPTIONS,
    DEFAULT_THEME,
    DEFAULT_TIMEZONE,
    DEFAULT_WEEKLY_SPLIT,
    DISLIKE_OPTIONS,
    EQUIPMENT_OPTIONS,
    EXPERIENCE_LEVEL_OPTIONS,
    GOAL_OPTIONS,
    GYM_GOAL_OPTIONS,
    GYM_INJURY_SAFETY_NOTE,
    HOBBY_OPTIONS,
    INJURY_OPTIONS,
    MOTIVATIONAL_QUOTES,
    SPLIT_OPTIONS,
)
from app.models.activity import Activity
from app.models.profile import UserProfile
from app.models.user import User
from app.schemas.achievement import UserAchievementResponse
from app.schemas.profile import (
    OnboardingCatalogResponse,
    OptionItem,
    ThemeResponse,
    ThemeUpdate,
    UserPreferencesResponse,
    UserPreferencesUpdate,
)
from app.schemas.progression import PlayerStatsResponse
from app.services import achievement_service, quest_service
from app.services.level_system import determine_rank, get_level_info
from app.services.momentum import get_current_state
from app.services.timezone_utils import user_local_today
from app.services.xp_ledger_service import get_local_day_xp

router = APIRouter(prefix="/player", tags=["player"])
preferences_router = APIRouter(prefix="/profile", tags=["profile"])


def _user_today(tz_name: str):
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo(DEFAULT_TIMEZONE)
    return datetime.now(tz).date()


def _profile_to_response(profile: UserProfile | None) -> UserPreferencesResponse:
    if profile is None:
        return UserPreferencesResponse(
            onboarding_completed=False,
            timezone=DEFAULT_TIMEZONE,
            goals=[],
            identity_target="",
            academic_subjects=[],
            gym_experience="beginner",
            gym_goal="general_fitness",
            equipment=["bodyweight"],
            gym_days_per_week=5,
            gym_session_minutes=45,
            injuries=[],
            weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
            hobbies=[],
            curiosities=[],
            dislikes=[],
            daily_time_minutes=90,
            theme=DEFAULT_THEME,
        )
    return UserPreferencesResponse.model_validate(profile)


@router.get("/stats", response_model=PlayerStatsResponse)
async def player_stats(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> PlayerStatsResponse:
    """Full player state for the dashboard."""
    profile_res = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user.id)
    )
    profile = profile_res.scalar_one_or_none()
    tz_name = profile.timezone if profile else DEFAULT_TIMEZONE
    today = _user_today(tz_name)

    level_info = get_level_info(user.total_xp)
    rank_info = determine_rank(level_info.level, user.attributes)
    momentum_state = get_current_state(user.momentum_days)

    today_xp = await get_local_day_xp(db, user.id, tz_name, local_date=today)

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
        onboarding_completed=bool(profile and profile.onboarding_completed),
        timezone=tz_name,
        theme=profile.theme if profile else DEFAULT_THEME,
    )


@router.get("/achievements", response_model=list[UserAchievementResponse])
async def player_achievements(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[UserAchievementResponse]:
    """List all achievements earned by the player."""
    achievements = await achievement_service.get_user_achievements(db, user.id)
    return [UserAchievementResponse.model_validate(a) for a in achievements]


@preferences_router.get("/catalog", response_model=OnboardingCatalogResponse)
async def get_onboarding_catalog(
    user: Annotated[User, Depends(get_current_user)],
) -> OnboardingCatalogResponse:
    """Return curated onboarding option lists and defaults."""
    _ = user  # Authenticated endpoint
    return OnboardingCatalogResponse(
        goals=[OptionItem(**item) for item in GOAL_OPTIONS],
        academic_subjects=[OptionItem(**item) for item in ACADEMIC_SUBJECT_OPTIONS],
        gym_experience=[OptionItem(**item) for item in EXPERIENCE_LEVEL_OPTIONS],
        gym_goals=[OptionItem(**item) for item in GYM_GOAL_OPTIONS],
        equipment=[OptionItem(**item) for item in EQUIPMENT_OPTIONS],
        injuries=[OptionItem(**item) for item in INJURY_OPTIONS],
        split_options=[OptionItem(**item) for item in SPLIT_OPTIONS],
        default_weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
        hobbies=[OptionItem(**item) for item in HOBBY_OPTIONS],
        curiosities=[OptionItem(**item) for item in CURIOSITY_OPTIONS],
        dislikes=[OptionItem(**item) for item in DISLIKE_OPTIONS],
        experience_levels=[OptionItem(**item) for item in EXPERIENCE_LEVEL_OPTIONS],
        safety_note=GYM_INJURY_SAFETY_NOTE,
    )


@preferences_router.get("/preferences", response_model=UserPreferencesResponse)
async def get_preferences(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserPreferencesResponse:
    """Get the authenticated user's onboarding answers and preferences."""
    result = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    return _profile_to_response(profile)


@preferences_router.put("/preferences", response_model=UserPreferencesResponse)
async def update_preferences(
    body: UserPreferencesUpdate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserPreferencesResponse:
    """Save or update user onboarding preferences.

    Never modifies or deletes XP history, activities, or achievements.
    """
    result = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        profile = UserProfile(user_id=user.id)
        db.add(profile)

    profile.onboarding_completed = True
    profile.timezone = body.timezone
    profile.goals = body.goals
    profile.identity_target = body.identity_target
    profile.academic_subjects = [s.model_dump() for s in body.academic_subjects]
    profile.gym_experience = body.gym_experience
    profile.gym_goal = body.gym_goal
    profile.equipment = body.equipment
    profile.gym_days_per_week = body.gym_days_per_week
    profile.gym_session_minutes = body.gym_session_minutes
    profile.injuries = body.injuries
    profile.weekly_split = dict(body.weekly_split)
    profile.hobbies = [h.model_dump() for h in body.hobbies]
    profile.curiosities = body.curiosities
    profile.dislikes = body.dislikes
    profile.daily_time_minutes = body.daily_time_minutes
    if body.theme is not None:
        profile.theme = body.theme

    await db.flush()
    # Refresh unstarted daily quests for today so new preferences take effect right away
    local_today = user_local_today(profile.timezone)
    await quest_service.invalidate_unstarted_today_quests(db, user.id, local_today)
    return _profile_to_response(profile)


@preferences_router.patch("/theme", response_model=ThemeResponse)
async def update_theme(
    body: ThemeUpdate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ThemeResponse:
    """Persist only the user's selected UI theme without touching quests or onboarding."""
    result = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user.id)
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        profile = UserProfile(user_id=user.id, theme=body.theme)
        db.add(profile)
    else:
        profile.theme = body.theme
    await db.flush()
    return ThemeResponse(theme=body.theme)
