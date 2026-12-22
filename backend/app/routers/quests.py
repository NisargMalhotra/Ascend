"""Quests router — personalized daily sections, completion, and frontier quests."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.game_config import DAILY_COMPLETION_BONUS_XP, FRONTIER_MAX_ACTIVE
from app.models.activity import XPLedger
from app.models.profile import UserProfile
from app.models.user import User
from app.schemas.activity import AchievementEarned
from app.schemas.quest import (
    AcceptFrontierRequest,
    AcceptQuestRequest,
    FrontierMilestoneResponse,
    FrontierOverviewResponse,
    FrontierTemplateResponse,
    QuestCompleteRequest,
    QuestCompleteResponse,
    QuestTemplateResponse,
    SwapFrontierRequest,
    TimeBudgetResponse,
    TodayQuestsResponse,
    UserQuestResponse,
)
from app.services import quest_service
from app.services.timezone_utils import user_local_today, weekday_key

router = APIRouter(prefix="/quests", tags=["quests"])


async def _serialize_quests(
    db: AsyncSession,
    user: User,
    quests: list,
) -> list[UserQuestResponse]:
    act_xp_map = await quest_service.load_linked_activity_xp_map(db, quests)
    items: list[UserQuestResponse] = []
    for q in quests:
        resp = UserQuestResponse.model_validate(q)
        bd = quest_service.compute_quest_xp_breakdown(
            user, q, linked_activity_xp=act_xp_map.get(q.linked_activity_id or "", 0)
        )
        items.append(resp.model_copy(update=bd))
    return items


async def _serialize_quest(
    db: AsyncSession,
    user: User,
    quest,
) -> UserQuestResponse:
    return (await _serialize_quests(db, user, [quest]))[0]


async def _require_profile(db: AsyncSession, user_id: str) -> UserProfile:
    res = await db.execute(select(UserProfile).where(UserProfile.user_id == user_id))
    profile = res.scalar_one_or_none()
    if profile is None or not profile.onboarding_completed:
        raise HTTPException(
            status_code=400,
            detail="Please complete onboarding before generating personalized quests.",
        )
    return profile


@router.get("/today", response_model=TodayQuestsResponse)
async def get_today_quests(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    section: str | None = Query(None, pattern="^(GYM|ACADEMICS|HOBBIES|FRONTIER)$"),
) -> TodayQuestsResponse:
    """Get or idempotently generate today's personalized quests in the user's timezone."""
    profile = await _require_profile(db, user.id)
    local_date = user_local_today(profile.timezone)
    day_key = weekday_key(local_date)
    is_rest = profile.weekly_split.get(day_key, "rest") == "rest"

    quests, budget = await quest_service.ensure_today_quests(db, user, profile, local_date)
    total_est = sum(int((q.payload or {}).get("estimated_minutes") or 0) for q in quests)

    bonus_res = await db.execute(
        select(XPLedger).where(
            and_(
                XPLedger.user_id == user.id,
                XPLedger.source_type == "daily_completion",
                XPLedger.source_id == local_date.isoformat(),
            )
        )
    )
    bonus_earned = bonus_res.scalar_one_or_none() is not None

    if section == "FRONTIER":
        active_frontier, _ = await quest_service.get_frontier_overview(db, user, profile)
        filtered = active_frontier
    elif section:
        filtered = [q for q in quests if q.section == section]
    else:
        filtered = quests

    return TodayQuestsResponse(
        local_date=local_date,
        timezone=profile.timezone,
        weekday=day_key,
        is_rest_day=is_rest,
        quests=await _serialize_quests(db, user, filtered),
        time_budget=TimeBudgetResponse(
            daily_time_minutes=budget.daily_time_minutes,
            allocated=budget.allocated,
            total_estimated_minutes=total_est,
            notes=budget.notes,
        ),
        daily_bonus_xp=DAILY_COMPLETION_BONUS_XP,
        daily_bonus_earned=bonus_earned,
    )


@router.post("/{quest_id}/complete", response_model=QuestCompleteResponse)
async def complete_quest(
    quest_id: str,
    body: QuestCompleteRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> QuestCompleteResponse:
    """Complete a quest fully or partially (proportional XP, idempotent delta payouts)."""
    profile = await _require_profile(db, user.id)
    sets_data = (
        [entry.model_dump() for entry in body.sets_data]
        if body.sets_data
        else None
    )
    try:
        outcome = await quest_service.complete_quest_progress(
            db=db,
            user=user,
            profile=profile,
            quest_id=quest_id,
            completion_ratio=body.completion_ratio,
            completed_exercises=body.completed_exercises,
            sets_data=sets_data,
            duration_minutes=body.duration_minutes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    ach_xp = sum(int(a.xp_reward or 0) for a in outcome.achievements_earned)
    quest_total = outcome.activity_xp_delta + outcome.quest_bonus_delta
    return QuestCompleteResponse(
        quest=await _serialize_quest(db, user, outcome.quest),
        already_completed=outcome.already_completed,
        xp_delta=outcome.xp_delta,
        activity_xp_delta=outcome.activity_xp_delta,
        quest_bonus_delta=outcome.quest_bonus_delta,
        quest_total_xp=quest_total,
        daily_bonus_xp=outcome.daily_bonus_xp,
        achievements_xp=ach_xp,
        total_xp_gained=quest_total + outcome.daily_bonus_xp + ach_xp,
        new_total_xp=outcome.new_total_xp,
        new_level=outcome.new_level,
        new_rank=outcome.new_rank,
        level_up=outcome.level_up,
        rank_up=outcome.rank_up,
        achievements_earned=[
            AchievementEarned(
                key=a.key, title=a.title, icon=a.icon, xp_reward=a.xp_reward
            )
            for a in outcome.achievements_earned
        ],
    )


@router.get("/frontier/available", response_model=FrontierOverviewResponse)
async def frontier_overview(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> FrontierOverviewResponse:
    """List active Frontier quests (max 2) and novel eligible Frontier options."""
    profile = await _require_profile(db, user.id)
    active, eligible = await quest_service.get_frontier_overview(db, user, profile)
    return FrontierOverviewResponse(
        max_active=FRONTIER_MAX_ACTIVE,
        active=await _serialize_quests(db, user, active),
        available=[
            FrontierTemplateResponse(
                key=fq.key,
                title=fq.title,
                description=fq.description,
                category=fq.category,
                topic_tag=fq.topic_tag,
                duration_days=fq.duration_days,
                xp_reward=fq.xp_reward,
                milestone_xp_total=sum(m.xp_reward for m in fq.milestones),
                total_xp=fq.xp_reward + sum(m.xp_reward for m in fq.milestones),
                attribute_reward=dict(fq.attribute_reward),
                milestones=[
                    FrontierMilestoneResponse(
                        title=m.title,
                        expected_output=m.expected_output,
                        done_criteria=m.done_criteria,
                        xp_reward=m.xp_reward,
                    )
                    for m in fq.milestones
                ],
            )
            for fq in eligible
        ],
    )


@router.post("/frontier/accept", response_model=UserQuestResponse, status_code=201)
async def accept_frontier(
    body: AcceptFrontierRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserQuestResponse:
    profile = await _require_profile(db, user.id)
    local_date = user_local_today(profile.timezone)
    try:
        quest = await quest_service.accept_frontier_quest(
            db, user, profile, body.frontier_key, local_date
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return await _serialize_quest(db, user, quest)


@router.post(
    "/frontier/{quest_id}/milestone/{milestone_index}/complete",
    response_model=QuestCompleteResponse,
)
async def complete_frontier_milestone(
    quest_id: str,
    milestone_index: int,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> QuestCompleteResponse:
    profile = await _require_profile(db, user.id)
    local_date = user_local_today(profile.timezone)
    try:
        outcome = await quest_service.complete_frontier_milestone(
            db, user, profile, quest_id, milestone_index, local_date
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    ach_xp = sum(int(a.xp_reward or 0) for a in outcome.achievements_earned)
    quest_total = outcome.activity_xp_delta + outcome.quest_bonus_delta
    return QuestCompleteResponse(
        quest=await _serialize_quest(db, user, outcome.quest),
        already_completed=outcome.already_completed,
        xp_delta=outcome.xp_delta,
        activity_xp_delta=outcome.activity_xp_delta,
        quest_bonus_delta=outcome.quest_bonus_delta,
        quest_total_xp=quest_total,
        daily_bonus_xp=outcome.daily_bonus_xp,
        achievements_xp=ach_xp,
        total_xp_gained=quest_total + outcome.daily_bonus_xp + ach_xp,
        new_total_xp=outcome.new_total_xp,
        new_level=outcome.new_level,
        new_rank=outcome.new_rank,
        level_up=outcome.level_up,
        rank_up=outcome.rank_up,
        achievements_earned=[
            AchievementEarned(
                key=a.key, title=a.title, icon=a.icon, xp_reward=a.xp_reward
            )
            for a in outcome.achievements_earned
        ],
    )


@router.post("/frontier/{quest_id}/swap", response_model=UserQuestResponse)
async def swap_frontier(
    quest_id: str,
    body: SwapFrontierRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserQuestResponse:
    profile = await _require_profile(db, user.id)
    local_date = user_local_today(profile.timezone)
    try:
        quest = await quest_service.swap_frontier_quest(
            db, user, profile, quest_id, body.new_frontier_key, local_date
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return await _serialize_quest(db, user, quest)


# ── Legacy / Pool endpoints (strictly preference-filtered) ──────────────────

@router.get("/available", response_model=list[QuestTemplateResponse])
async def get_available_quests(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    quest_type: str = Query("DAILY", pattern="^(DAILY|WEEKLY)$"),
) -> list[QuestTemplateResponse]:
    prof_res = await db.execute(select(UserProfile).where(UserProfile.user_id == user.id))
    profile = prof_res.scalar_one_or_none()
    today = user_local_today(profile.timezone if profile else "UTC")
    templates = await quest_service.get_available_quests(
        db, user.id, quest_type=quest_type, today=today
    )
    return [QuestTemplateResponse.model_validate(t) for t in templates]


@router.post("/accept", response_model=UserQuestResponse, status_code=201)
async def accept_quest(
    body: AcceptQuestRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserQuestResponse:
    prof_res = await db.execute(select(UserProfile).where(UserProfile.user_id == user.id))
    profile = prof_res.scalar_one_or_none()
    today = user_local_today(profile.timezone if profile else "UTC")
    try:
        user_quest = await quest_service.accept_quest(
            db, user.id, body.template_id, today=today
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return await _serialize_quest(db, user, user_quest)


@router.get("/active", response_model=list[UserQuestResponse])
async def get_active_quests(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    quest_type: str | None = Query(None, pattern="^(DAILY|WEEKLY|FRONTIER)$"),
) -> list[UserQuestResponse]:
    prof_res = await db.execute(select(UserProfile).where(UserProfile.user_id == user.id))
    profile = prof_res.scalar_one_or_none()
    today = user_local_today(profile.timezone if profile else "UTC")
    quests = await quest_service.get_active_quests(
        db, user.id, quest_type=quest_type, today=today
    )
    return await _serialize_quests(db, user, quests)
