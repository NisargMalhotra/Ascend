"""ASCEND Quest Service — Personalized daily, gym, hobby, and frontier quests.

Guarantees:
- Only tagged quests matching user preferences are ever generated or returned.
- Partial completion (e.g. 50% -> 100%) pays strictly the delta using distinct
  append-only xp_ledger source_type keys (quest_partial:{pct}, activity_topup:{pct},
  quest_bonus) so uq_xp_ledger_user_source is never violated and repeats at 100%
  pay 0 XP.
- One workout/task counts once whether completed via Quest card or Add Activity.
- Daily completion bonus (+200 XP) fires only if >= 1 non-rest daily quest existed.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import and_, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.game_config import (
    Category,
    DAILY_COMPLETION_BONUS_XP,
    Difficulty,
    FRONTIER_MAX_ACTIVE,
    FRONTIER_QUEST_LIBRARY,
    FrontierQuestConfig,
    TOPIC_NO_REPEAT_DAYS,
)
from app.models.achievement import AchievementDef
from app.models.activity import Activity, XPLedger
from app.models.profile import ExerciseLog, UserProfile
from app.models.quest import QuestTemplate, UserQuest
from app.models.user import User, UserStats
from app.services import achievement_service, momentum as momentum_service, xp_engine
from app.services.gym_generator import generate_gym_quest
from app.services.level_system import determine_rank, level_from_xp
from app.services.quest_engine import (
    TimeBudget,
    allocate_daily_time_budget,
    filter_quest_templates_for_profile,
    get_eligible_frontier_templates,
    pick_academic_quest,
    pick_hobby_quest,
)
from app.services.timezone_utils import rest_weekdays_from_split, weekday_key

_SECTION_TO_CATEGORY: dict[str, str] = {
    "GYM": "FITNESS",
    "ACADEMICS": "STUDY",
    "HOBBIES": "HOBBY",
}


def compute_quest_xp_breakdown(
    user: User,
    quest: UserQuest,
    linked_activity_xp: int = 0,
) -> dict[str, int]:
    """Compute server-authoritative real XP breakdown for a quest card.

    Daily quests earn activity XP + quest bonus. Frontier quests earn per-milestone
    XP + completion bonus. Rest days earn 0 XP.
    """
    payload = quest.payload or {}
    if payload.get("is_rest_day"):
        return {
            "estimated_activity_xp": 0,
            "quest_bonus_xp": 0,
            "estimated_total_xp": 0,
            "milestone_xp_total": 0,
            "completion_bonus_xp": 0,
            "activity_xp_earned": 0,
            "total_xp_earned": 0,
        }

    if quest.section == "FRONTIER" or quest.quest_type == "FRONTIER":
        milestones = quest.milestone_state or []
        ms_total = sum(int(m.get("xp_reward") or 0) for m in milestones)
        comp_bonus = int(payload.get("xp_reward") or 0)
        total = ms_total + comp_bonus
        return {
            "estimated_activity_xp": 0,
            "quest_bonus_xp": total,
            "estimated_total_xp": total,
            "milestone_xp_total": ms_total,
            "completion_bonus_xp": comp_bonus,
            "activity_xp_earned": 0,
            "total_xp_earned": int(quest.xp_earned or 0),
        }

    section = quest.section or "ACADEMICS"
    category_str = (
        payload.get("category")
        or (quest.template.category if quest.template else None)
        or _SECTION_TO_CATEGORY.get(section, "STUDY")
    )
    cat = Category(category_str)
    diff_raw = payload.get("difficulty_tag") or (
        quest.template.difficulty_tag if quest.template else None
    )
    diff = Difficulty(diff_raw) if diff_raw in ("EASY", "MEDIUM", "HARD") else None
    est_minutes = (
        payload.get("estimated_minutes")
        or (quest.template.target_minutes if quest.template else None)
        or 30
    )
    est_count = max(
        1,
        int(
            payload.get("target_count")
            or (quest.template.target_count if quest.template else None)
            or quest.target
            or 1
        ),
    )
    mult = momentum_service.get_multiplier(user.momentum_days)
    act_preview = xp_engine.calculate_xp(
        category=cat,
        count=est_count,
        momentum_multiplier=mult,
        duration_minutes=int(est_minutes),
        difficulty=diff,
    )
    bonus = int(
        payload.get("xp_reward")
        or (quest.template.xp_reward if quest.template else 0)
    )
    act_earned = int(linked_activity_xp or 0)
    quest_earned = int(quest.xp_earned or 0)
    return {
        "estimated_activity_xp": act_preview.total_xp,
        "quest_bonus_xp": bonus,
        "estimated_total_xp": act_preview.total_xp + bonus,
        "milestone_xp_total": 0,
        "completion_bonus_xp": bonus,
        "activity_xp_earned": act_earned,
        "total_xp_earned": act_earned + quest_earned,
    }


async def load_linked_activity_xp_map(
    db: AsyncSession,
    quests: list[UserQuest],
) -> dict[str, int]:
    """Fetch total_xp_earned for all activities linked to the supplied quests."""
    act_ids = list({q.linked_activity_id for q in quests if q.linked_activity_id})
    if not act_ids:
        return {}
    res = await db.execute(
        select(Activity.id, Activity.total_xp_earned).where(Activity.id.in_(act_ids))
    )
    return {row[0]: int(row[1] or 0) for row in res.all()}


@dataclass
class QuestCompletionOutcome:
    quest: UserQuest
    already_completed: bool
    xp_delta: int
    activity_xp_delta: int
    quest_bonus_delta: int
    daily_bonus_xp: int
    new_total_xp: int
    new_level: int
    new_rank: str
    level_up: bool
    rank_up: bool
    achievements_earned: list[AchievementDef]


def _naive_utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _frontier_map() -> dict[str, FrontierQuestConfig]:
    return {fq.key: fq for fq in FRONTIER_QUEST_LIBRARY}


async def _recent_exercise_logs(
    db: AsyncSession,
    user_id: str,
) -> dict[str, list[dict[str, Any]]]:
    """Return latest logged sets_data per exercise_key."""
    result = await db.execute(
        select(ExerciseLog)
        .where(ExerciseLog.user_id == user_id)
        .order_by(desc(ExerciseLog.logged_date), desc(ExerciseLog.created_at))
    )
    latest: dict[str, list[dict[str, Any]]] = {}
    for row in result.scalars().all():
        if row.exercise_key not in latest:
            latest[row.exercise_key] = list(row.sets_data or [])
    return latest


async def _recent_topic_tags(
    db: AsyncSession,
    user_id: str,
    section: str,
    local_date: date,
) -> set[str]:
    cutoff = local_date - timedelta(days=TOPIC_NO_REPEAT_DAYS)
    result = await db.execute(
        select(UserQuest.topic_tag).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.section == section,
                UserQuest.assigned_date >= cutoff,
                UserQuest.assigned_date < local_date,
                UserQuest.topic_tag.is_not(None),
                UserQuest.status != "EXPIRED",
            )
        )
    )
    return {tag for tag in result.scalars().all() if tag}


async def _get_or_create_stats(db: AsyncSession, user_id: str) -> UserStats:
    result = await db.execute(select(UserStats).where(UserStats.user_id == user_id))
    stats = result.scalar_one_or_none()
    if stats is None:
        stats = UserStats(user_id=user_id)
        db.add(stats)
        await db.flush()
    return stats


async def invalidate_unstarted_today_quests(
    db: AsyncSession,
    user_id: str,
    local_date: date,
) -> int:
    """Expire unstarted daily quests for today after preferences change.

    Completed, started, or partially-completed quests (and all XP history) are
    never touched.
    """
    result = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.quest_type == "DAILY",
                UserQuest.assigned_date == local_date,
                UserQuest.status == "ACTIVE",
                UserQuest.completed == False,
                UserQuest.started_at.is_(None),
                UserQuest.completion_ratio == 0.0,
                UserQuest.linked_activity_id.is_(None),
            )
        )
    )
    count = 0
    for q in result.scalars().all():
        q.status = "EXPIRED"
        count += 1
    await db.flush()
    return count


async def ensure_today_quests(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
    local_date: date,
) -> tuple[list[UserQuest], TimeBudget]:
    """Idempotently generate today's Gym, Academics, and Hobbies quests."""
    day_key = weekday_key(local_date)
    is_rest = profile.weekly_split.get(day_key, "rest") == "rest"
    has_academics = len(profile.academic_subjects or []) > 0
    has_hobbies = len(profile.hobbies or []) > 0

    budget = allocate_daily_time_budget(
        daily_time_minutes=profile.daily_time_minutes,
        gym_session_minutes=profile.gym_session_minutes,
        has_gym_today=not is_rest,
        has_academics=has_academics,
        has_hobbies=has_hobbies,
    )

    existing_res = await db.execute(
        select(UserQuest)
        .options(selectinload(UserQuest.template))
        .where(
            and_(
                UserQuest.user_id == user.id,
                UserQuest.quest_type == "DAILY",
                UserQuest.assigned_date == local_date,
                UserQuest.section.in_(("GYM", "ACADEMICS", "HOBBIES")),
                UserQuest.status != "EXPIRED",
            )
        )
    )
    existing = list(existing_res.scalars().all())
    by_section = {q.section: q for q in existing if q.section}

    # 1. Gym (or Rest Day recovery card)
    if "GYM" not in by_section:
        logs = await _recent_exercise_logs(db, user.id) if not is_rest else {}
        gym_note = next((n for n in budget.notes if "Gym" in n or "Tight" in n), None)
        gym_payload = generate_gym_quest(
            user_id=user.id,
            weekly_split=profile.weekly_split,
            local_date=local_date,
            experience=profile.gym_experience,
            gym_goal=profile.gym_goal,
            equipment=profile.equipment or ["bodyweight"],
            injuries=profile.injuries or [],
            allocated_minutes=budget.allocated["GYM"] if not is_rest else 0,
            recent_logs_by_exercise=logs,
            budget_note=gym_note,
        )
        gym_quest = UserQuest(
            user_id=user.id,
            template_id=None,
            quest_type="DAILY",
            section="GYM",
            topic_tag=gym_payload["topic_tag"],
            progress=0,
            target=max(1, len(gym_payload["exercises"])) if not gym_payload["is_rest_day"] else 1,
            completed=False,
            xp_earned=0,
            assigned_date=local_date,
            due_date=local_date,
            status="ACTIVE",
            completion_ratio=0.0,
            xp_awarded=False,
            payload=gym_payload,
        )
        db.add(gym_quest)
        by_section["GYM"] = gym_quest

    # 2. Academics
    if "ACADEMICS" not in by_section and has_academics and budget.allocated["ACADEMICS"] > 0:
        recent_acad = await _recent_topic_tags(db, user.id, "ACADEMICS", local_date)
        acad_payload = pick_academic_quest(
            user_id=user.id,
            academic_subjects=profile.academic_subjects,
            dislikes=profile.dislikes or [],
            local_date=local_date,
            allocated_minutes=budget.allocated["ACADEMICS"],
            recent_topic_tags=recent_acad,
        )
        if acad_payload:
            acad_quest = UserQuest(
                user_id=user.id,
                template_id=None,
                quest_type="DAILY",
                section="ACADEMICS",
                topic_tag=acad_payload["topic_tag"],
                progress=0,
                target=int(acad_payload.get("target_count") or 1),
                completed=False,
                xp_earned=0,
                assigned_date=local_date,
                due_date=local_date,
                status="ACTIVE",
                completion_ratio=0.0,
                xp_awarded=False,
                payload=acad_payload,
            )
            db.add(acad_quest)
            by_section["ACADEMICS"] = acad_quest

    # 3. Hobbies
    if "HOBBIES" not in by_section and has_hobbies and budget.allocated["HOBBIES"] > 0:
        recent_hobby = await _recent_topic_tags(db, user.id, "HOBBIES", local_date)
        hobby_payload = pick_hobby_quest(
            user_id=user.id,
            hobbies=profile.hobbies,
            dislikes=profile.dislikes or [],
            local_date=local_date,
            allocated_minutes=budget.allocated["HOBBIES"],
            recent_topic_tags=recent_hobby,
        )
        if hobby_payload:
            hobby_quest = UserQuest(
                user_id=user.id,
                template_id=None,
                quest_type="DAILY",
                section="HOBBIES",
                topic_tag=hobby_payload["topic_tag"],
                progress=0,
                target=int(hobby_payload.get("target_count") or 1),
                completed=False,
                xp_earned=0,
                assigned_date=local_date,
                due_date=local_date,
                status="ACTIVE",
                completion_ratio=0.0,
                xp_awarded=False,
                payload=hobby_payload,
            )
            db.add(hobby_quest)
            by_section["HOBBIES"] = hobby_quest

    await db.flush()
    ordered = [by_section[s] for s in ("GYM", "ACADEMICS", "HOBBIES") if s in by_section]
    return ordered, budget


async def mark_linked_quest_complete(
    db: AsyncSession,
    user: User,
    quest: UserQuest,
    activity: Activity,
    today: date,
) -> int:
    """Award remaining quest bonus once when linked via Add Activity."""
    if quest.xp_awarded or quest.completed:
        return 0

    payload = quest.payload or {}
    full_bonus = int(
        payload.get("xp_reward")
        or (quest.template.xp_reward if quest.template else 0)
    )
    bonus_delta = max(0, full_bonus - quest.xp_earned)

    quest.linked_activity_id = activity.id
    quest.progress = quest.target
    quest.completion_ratio = 1.0
    quest.completed = True
    quest.status = "COMPLETED"
    quest.xp_awarded = True
    quest.started_at = quest.started_at or _naive_utc_now()
    quest.completed_at = _naive_utc_now()

    if bonus_delta > 0:
        quest.xp_earned += bonus_delta
        user.total_xp += bonus_delta
        db.add(
            XPLedger(
                user_id=user.id,
                source_type="quest_bonus",
                source_id=quest.id,
                xp_amount=bonus_delta,
                description=f"Quest completed: {payload.get('title') or (quest.template.title if quest.template else 'Quest')}",
            )
        )

    if quest.template and quest.template.attribute_reward:
        attrs = dict(user.attributes)
        for attr_name, gain in quest.template.attribute_reward.items():
            attrs[attr_name] = attrs.get(attr_name, 0) + gain
        user.attributes = attrs

    await db.flush()
    return bonus_delta


async def complete_quest_progress(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
    quest_id: str,
    completion_ratio: float | None = None,
    completed_exercises: list[str] | None = None,
    sets_data: list[dict[str, Any]] | None = None,
    duration_minutes: int | None = None,
) -> QuestCompletionOutcome:
    """Complete a daily quest fully or partially with idempotent delta XP payouts.

    Handles 50% -> 100% cleanly using unique append-only source_type keys:
      - activity delta:  source_type='activity_topup:{pct}', source_id=quest.id
      - partial bonus:   source_type='quest_partial:{pct}',  source_id=quest.id
      - final bonus:     source_type='quest_bonus',          source_id=quest.id
    Repeating at <= current completion_ratio (or after xp_awarded=True) returns
    0 XP delta with no new ledger row.
    """
    # Lock User FIRST then UserQuest (consistent deadlock-free order on Postgres)
    user_lock_res = await db.execute(
        select(User)
        .where(User.id == user.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    user = user_lock_res.scalar_one()

    res = await db.execute(
        select(UserQuest)
        .options(selectinload(UserQuest.template))
        .where(and_(UserQuest.id == quest_id, UserQuest.user_id == user.id))
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    quest = res.scalar_one_or_none()
    if quest is None:
        raise ValueError("Quest not found.")
    if quest.status in ("SWAPPED", "EXPIRED"):
        raise ValueError("Quest is no longer active.")
    payload = quest.payload or {}
    if payload.get("is_rest_day"):
        raise ValueError("Rest days do not award workout XP and never reduce momentum.")

    old_level = user.level
    old_rank = user.rank

    # Compute requested cumulative completion ratio
    exercises = payload.get("exercises") or []
    merged_exercises: list[str] = list(quest.completed_exercises or [])
    if completed_exercises:
        valid_keys = {e["key"] for e in exercises} if exercises else set()
        for ex_key in completed_exercises:
            if (not valid_keys or ex_key in valid_keys) and ex_key not in merged_exercises:
                merged_exercises.append(ex_key)

    if completion_ratio is not None:
        new_ratio = max(0.0, min(1.0, float(completion_ratio)))
    elif exercises and merged_exercises:
        new_ratio = min(1.0, len(merged_exercises) / max(1, len(exercises)))
    else:
        new_ratio = 1.0

    prev_ratio = float(quest.completion_ratio or 0.0)
    if quest.xp_awarded or new_ratio <= prev_ratio:
        return QuestCompletionOutcome(
            quest=quest,
            already_completed=True,
            xp_delta=0,
            activity_xp_delta=0,
            quest_bonus_delta=0,
            daily_bonus_xp=0,
            new_total_xp=user.total_xp,
            new_level=user.level,
            new_rank=user.rank,
            level_up=False,
            rank_up=False,
            achievements_earned=[],
        )

    today = quest.assigned_date
    section = quest.section or "ACADEMICS"
    category_str = payload.get("category") or _SECTION_TO_CATEGORY.get(section, "STUDY")
    cat = Category(category_str)
    diff_raw = payload.get("difficulty_tag")
    diff = Difficulty(diff_raw) if diff_raw in ("EASY", "MEDIUM", "HARD") else None
    activity_name = str(payload.get("activity_name") or payload.get("title") or "Quest Activity")[:100]

    full_minutes = int(duration_minutes or payload.get("estimated_minutes") or 30)
    full_count = max(1, int(payload.get("target_count") or quest.target or 1))
    full_bonus = int(payload.get("xp_reward") or (quest.template.xp_reward if quest.template else 0))

    # Momentum update respects user rest days
    rest_days = rest_weekdays_from_split(profile.weekly_split)
    mom = momentum_service.update_momentum(
        current_momentum=user.momentum_days,
        last_activity_date=user.last_activity_date,
        today=today,
        rest_weekdays=rest_days,
    )

    # Calculate cumulative Activity XP target for new_ratio
    cum_minutes = max(1, round(full_minutes * new_ratio))
    cum_count = max(1, round(full_count * new_ratio))
    cum_xp = xp_engine.calculate_xp(
        category=cat,
        count=cum_count,
        momentum_multiplier=mom.multiplier,
        duration_minutes=cum_minutes,
        difficulty=diff,
    )

    pct = min(100, max(1, round(new_ratio * 100)))
    is_final = pct >= 100

    # Create or top up linked Activity row so one workout/task counts once
    linked_activity: Activity | None = None
    if quest.linked_activity_id:
        act_res = await db.execute(
            select(Activity).where(Activity.id == quest.linked_activity_id)
        )
        linked_activity = act_res.scalar_one_or_none()

    prev_act_xp = linked_activity.total_xp_earned if linked_activity else 0
    prev_act_minutes = (linked_activity.duration_minutes or 0) if linked_activity else 0
    prev_act_count = linked_activity.count if linked_activity else 0
    prev_attrs = dict(linked_activity.attribute_gains) if linked_activity else {}

    activity_xp_delta = max(0, cum_xp.total_xp - prev_act_xp)
    minutes_delta = max(0, cum_minutes - prev_act_minutes)
    count_delta = max(0, cum_count - prev_act_count)

    if linked_activity is None:
        linked_activity = Activity(
            user_id=user.id,
            category=category_str,
            activity_name=activity_name,
            count=cum_count,
            duration_minutes=cum_minutes,
            difficulty=diff_raw if diff else None,
            base_xp=cum_xp.base_xp,
            momentum_multiplier=mom.multiplier,
            total_xp_earned=cum_xp.total_xp,
            attribute_gains=cum_xp.attribute_gains,
            dedupe_key=f"quest:{quest.id}",
            activity_date=today,
        )
        db.add(linked_activity)
        await db.flush()
        quest.linked_activity_id = linked_activity.id
    else:
        linked_activity.count = max(linked_activity.count, cum_count)
        linked_activity.duration_minutes = max(linked_activity.duration_minutes or 0, cum_minutes)
        linked_activity.base_xp = max(linked_activity.base_xp, cum_xp.base_xp)
        linked_activity.momentum_multiplier = mom.multiplier
        linked_activity.total_xp_earned = max(linked_activity.total_xp_earned, cum_xp.total_xp)
        linked_activity.attribute_gains = cum_xp.attribute_gains

    if activity_xp_delta > 0:
        db.add(
            XPLedger(
                user_id=user.id,
                source_type=f"activity_topup:{pct}",
                source_id=quest.id,
                xp_amount=activity_xp_delta,
                description=f"{activity_name} ({pct}%)",
            )
        )

    # Save exercise sets logs for progressive overload
    if sets_data and section == "GYM":
        for entry in sets_data:
            ex_key = str(entry.get("exercise_key", "")).strip()
            ex_name = str(entry.get("exercise_name", ex_key)).strip()
            rows = entry.get("sets_data") or []
            if ex_key and rows:
                db.add(
                    ExerciseLog(
                        user_id=user.id,
                        activity_id=linked_activity.id,
                        user_quest_id=quest.id,
                        exercise_key=ex_key,
                        exercise_name=ex_name,
                        sets_data=rows,
                        logged_date=today,
                    )
                )

    # Quest bonus delta using distinct ledger source_type
    target_bonus = full_bonus if is_final else round(full_bonus * new_ratio)
    quest_bonus_delta = max(0, target_bonus - quest.xp_earned)
    if quest_bonus_delta > 0:
        source_type = "quest_bonus" if is_final else f"quest_partial:{pct}"
        db.add(
            XPLedger(
                user_id=user.id,
                source_type=source_type,
                source_id=quest.id,
                xp_amount=quest_bonus_delta,
                description=f"Quest {'completed' if is_final else f'{pct}% done'}: {payload.get('title') or 'Quest'}",
            )
        )
        quest.xp_earned += quest_bonus_delta

    # Apply deltas to User + UserStats
    user.total_xp += activity_xp_delta + quest_bonus_delta
    user.momentum_days = mom.momentum_days
    if user.last_activity_date is None or today > user.last_activity_date:
        user.last_activity_date = today

    attrs = dict(user.attributes)
    for attr_name, cum_gain in cum_xp.attribute_gains.items():
        gain_delta = max(0, cum_gain - int(prev_attrs.get(attr_name, 0)))
        if gain_delta > 0:
            attrs[attr_name] = attrs.get(attr_name, 0) + gain_delta
    user.attributes = attrs

    stats = await _get_or_create_stats(db, user.id)
    if category_str == "STUDY":
        stats.total_study_minutes += minutes_delta
        if "dsa" in activity_name.lower():
            stats.dsa_problems_solved += count_delta
    elif category_str == "FITNESS":
        # Count one gym session only on first entry
        if prev_act_count == 0 and count_delta > 0:
            stats.total_gym_sessions += 1
    elif category_str == "HOBBY":
        stats.total_hobby_minutes += minutes_delta

    stats.current_momentum_days = int(mom.momentum_days)
    if mom.momentum_days > stats.longest_momentum:
        stats.longest_momentum = int(mom.momentum_days)

    # Update quest state
    now_ts = _naive_utc_now()
    quest.started_at = quest.started_at or now_ts
    quest.completed_exercises = merged_exercises if exercises else None
    quest.completion_ratio = 1.0 if is_final else new_ratio
    quest.progress = quest.target if is_final else min(quest.target - 1, max(1, round(quest.target * new_ratio))) if quest.target > 1 else (1 if is_final else 0)
    if is_final:
        quest.completed = True
        quest.xp_awarded = True
        quest.status = "COMPLETED"
        quest.completed_at = now_ts

    # Daily bonus (only if >= 1 non-rest daily quest existed & all complete)
    daily_bonus = await check_daily_completion_bonus(db, user.id, today=today)
    user.total_xp += daily_bonus

    user.level = level_from_xp(user.total_xp)
    user.rank = determine_rank(user.level, user.attributes).rank.value

    earned = await achievement_service.check_achievements(
        db, user, today=today, tz_name=profile.timezone
    )
    if earned:
        user.level = level_from_xp(user.total_xp)
        user.rank = determine_rank(user.level, user.attributes).rank.value

    await db.flush()
    return QuestCompletionOutcome(
        quest=quest,
        already_completed=False,
        xp_delta=activity_xp_delta + quest_bonus_delta + daily_bonus,
        activity_xp_delta=activity_xp_delta,
        quest_bonus_delta=quest_bonus_delta,
        daily_bonus_xp=daily_bonus,
        new_total_xp=user.total_xp,
        new_level=user.level,
        new_rank=user.rank,
        level_up=user.level > old_level,
        rank_up=user.rank != old_rank,
        achievements_earned=earned,
    )


# ── Frontier Quests (2–4 weeks, max 2 active, milestones, swap before start) ─

async def _user_frontier_context(
    db: AsyncSession,
    user_id: str,
    profile: UserProfile,
) -> tuple[set[str], set[str], set[str]]:
    current_tags = {
        s.get("key", "") for s in (profile.academic_subjects or [])
    } | {h.get("key", "") for h in (profile.hobbies or [])}
    current_tags.discard("")

    act_res = await db.execute(
        select(Activity.activity_name).where(Activity.user_id == user_id).distinct()
    )
    practiced_names = {row for row in act_res.scalars().all() if row}

    q_res = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.section == "FRONTIER",
                UserQuest.status.in_(("ACTIVE", "COMPLETED")),
            )
        )
    )
    excluded_keys = {
        str((q.payload or {}).get("frontier_key"))
        for q in q_res.scalars().all()
        if (q.payload or {}).get("frontier_key")
    }
    return current_tags, practiced_names, excluded_keys


async def get_frontier_overview(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
) -> tuple[list[UserQuest], list[FrontierQuestConfig]]:
    active_res = await db.execute(
        select(UserQuest)
        .where(
            and_(
                UserQuest.user_id == user.id,
                UserQuest.section == "FRONTIER",
                UserQuest.status == "ACTIVE",
            )
        )
        .order_by(UserQuest.assigned_date.desc())
    )
    active = list(active_res.scalars().all())
    current_tags, practiced_names, excluded_keys = await _user_frontier_context(db, user.id, profile)
    eligible = get_eligible_frontier_templates(
        goals=profile.goals or [],
        curiosities=profile.curiosities or [],
        dislikes=profile.dislikes or [],
        current_subjects_and_hobbies=current_tags,
        practiced_activity_names=practiced_names,
        excluded_keys=excluded_keys,
    )
    return active, eligible


async def accept_frontier_quest(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
    frontier_key: str,
    local_date: date,
) -> UserQuest:
    active, eligible = await get_frontier_overview(db, user, profile)
    if len(active) >= FRONTIER_MAX_ACTIVE:
        raise ValueError(f"You can have at most {FRONTIER_MAX_ACTIVE} active Frontier quests.")
    chosen = next((fq for fq in eligible if fq.key == frontier_key), None)
    if chosen is None:
        raise ValueError("Frontier quest is not eligible for your profile or already used.")

    milestones = [
        {
            "index": idx,
            "title": ms.title,
            "expected_output": ms.expected_output,
            "done_criteria": ms.done_criteria,
            "xp_reward": ms.xp_reward,
            "completed": False,
            "completed_at": None,
        }
        for idx, ms in enumerate(chosen.milestones)
    ]
    quest = UserQuest(
        user_id=user.id,
        template_id=None,
        quest_type="FRONTIER",
        section="FRONTIER",
        topic_tag=f"frontier:{chosen.topic_tag}",
        progress=0,
        target=len(milestones),
        completed=False,
        xp_earned=0,
        assigned_date=local_date,
        due_date=local_date + timedelta(days=chosen.duration_days),
        status="ACTIVE",
        completion_ratio=0.0,
        xp_awarded=False,
        started_at=None,
        milestone_state=milestones,
        payload={
            "frontier_key": chosen.key,
            "title": chosen.title,
            "description": chosen.description,
            "category": chosen.category,
            "topic_tag": chosen.topic_tag,
            "duration_days": chosen.duration_days,
            "xp_reward": chosen.xp_reward,
            "attribute_reward": dict(chosen.attribute_reward),
        },
    )
    db.add(quest)
    await db.flush()
    return quest


async def swap_frontier_quest(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
    quest_id: str,
    new_frontier_key: str,
    local_date: date,
) -> UserQuest:
    res = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.id == quest_id,
                UserQuest.user_id == user.id,
                UserQuest.section == "FRONTIER",
                UserQuest.status == "ACTIVE",
            )
        )
    )
    old_quest = res.scalar_one_or_none()
    if old_quest is None:
        raise ValueError("Active Frontier quest not found.")
    if old_quest.started_at is not None or old_quest.progress > 0 or old_quest.xp_earned > 0:
        raise ValueError("Cannot swap a Frontier quest after starting it.")

    current_tags, practiced_names, excluded_keys = await _user_frontier_context(db, user.id, profile)
    old_key = str((old_quest.payload or {}).get("frontier_key") or "")
    excluded_keys.add(old_key)
    eligible = get_eligible_frontier_templates(
        goals=profile.goals or [],
        curiosities=profile.curiosities or [],
        dislikes=profile.dislikes or [],
        current_subjects_and_hobbies=current_tags,
        practiced_activity_names=practiced_names,
        excluded_keys=excluded_keys,
    )
    chosen = next((fq for fq in eligible if fq.key == new_frontier_key), None)
    if chosen is None:
        raise ValueError("Replacement Frontier quest is not eligible for your profile.")

    old_quest.status = "SWAPPED"
    await db.flush()
    return await accept_frontier_quest(db, user, profile, chosen.key, local_date)


async def complete_frontier_milestone(
    db: AsyncSession,
    user: User,
    profile: UserProfile,
    quest_id: str,
    milestone_index: int,
    local_date: date,
) -> QuestCompletionOutcome:
    # Lock User FIRST then UserQuest (consistent deadlock-free order on Postgres)
    user_lock_res = await db.execute(
        select(User)
        .where(User.id == user.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    user = user_lock_res.scalar_one()

    res = await db.execute(
        select(UserQuest)
        .where(
            and_(
                UserQuest.id == quest_id,
                UserQuest.user_id == user.id,
                UserQuest.section == "FRONTIER",
                UserQuest.status == "ACTIVE",
            )
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    quest = res.scalar_one_or_none()
    if quest is None:
        raise ValueError("Active Frontier quest not found.")

    milestones = [dict(m) for m in (quest.milestone_state or [])]
    if milestone_index < 0 or milestone_index >= len(milestones):
        raise ValueError("Invalid milestone index.")

    old_level = user.level
    old_rank = user.rank

    if milestones[milestone_index].get("completed"):
        return QuestCompletionOutcome(
            quest=quest,
            already_completed=True,
            xp_delta=0,
            activity_xp_delta=0,
            quest_bonus_delta=0,
            daily_bonus_xp=0,
            new_total_xp=user.total_xp,
            new_level=user.level,
            new_rank=user.rank,
            level_up=False,
            rank_up=False,
            achievements_earned=[],
        )

    now_ts = _naive_utc_now()
    milestones[milestone_index]["completed"] = True
    milestones[milestone_index]["completed_at"] = now_ts.isoformat()
    ms_xp = int(milestones[milestone_index].get("xp_reward") or 0)

    db.add(
        XPLedger(
            user_id=user.id,
            source_type=f"frontier_ms:{milestone_index}",
            source_id=quest.id,
            xp_amount=ms_xp,
            description=f"Frontier milestone: {milestones[milestone_index]['title']}",
        )
    )
    user.total_xp += ms_xp
    quest.xp_earned += ms_xp
    quest.started_at = quest.started_at or now_ts
    quest.milestone_state = milestones
    done_count = sum(1 for m in milestones if m.get("completed"))
    quest.progress = done_count
    quest.completion_ratio = done_count / max(1, len(milestones))

    bonus_xp = 0
    payload = quest.payload or {}
    if done_count == len(milestones) and not quest.xp_awarded:
        bonus_xp = int(payload.get("xp_reward") or 0)
        if bonus_xp > 0:
            db.add(
                XPLedger(
                    user_id=user.id,
                    source_type="quest_bonus",
                    source_id=quest.id,
                    xp_amount=bonus_xp,
                    description=f"Frontier completed: {payload.get('title') or 'Frontier'}",
                )
            )
            user.total_xp += bonus_xp
            quest.xp_earned += bonus_xp

        attr_rewards = payload.get("attribute_reward") or {}
        if attr_rewards:
            attrs = dict(user.attributes)
            for attr_name, gain in attr_rewards.items():
                attrs[attr_name] = attrs.get(attr_name, 0) + int(gain)
            user.attributes = attrs

        quest.completed = True
        quest.xp_awarded = True
        quest.status = "COMPLETED"
        quest.completed_at = now_ts

    # Update momentum gently on milestone progress
    rest_days = rest_weekdays_from_split(profile.weekly_split)
    mom = momentum_service.update_momentum(
        current_momentum=user.momentum_days,
        last_activity_date=user.last_activity_date,
        today=local_date,
        rest_weekdays=rest_days,
    )
    user.momentum_days = mom.momentum_days
    if user.last_activity_date is None or local_date > user.last_activity_date:
        user.last_activity_date = local_date

    user.level = level_from_xp(user.total_xp)
    user.rank = determine_rank(user.level, user.attributes).rank.value

    earned = await achievement_service.check_achievements(
        db, user, today=local_date, tz_name=profile.timezone
    )
    if earned:
        user.level = level_from_xp(user.total_xp)
        user.rank = determine_rank(user.level, user.attributes).rank.value

    await db.flush()
    return QuestCompletionOutcome(
        quest=quest,
        already_completed=False,
        xp_delta=ms_xp + bonus_xp,
        activity_xp_delta=0,
        quest_bonus_delta=ms_xp + bonus_xp,
        daily_bonus_xp=0,
        new_total_xp=user.total_xp,
        new_level=user.level,
        new_rank=user.rank,
        level_up=user.level > old_level,
        rank_up=user.rank != old_rank,
        achievements_earned=earned,
    )


# ── Legacy / Pool Helpers (strictly preference-filtered, no untagged quests) ─

async def get_available_quests(
    db: AsyncSession,
    user_id: str,
    quest_type: str = "DAILY",
    today: date | None = None,
) -> list[QuestTemplate]:
    today = today or date.today()
    period_start = today if quest_type == "DAILY" else today - timedelta(days=today.weekday())

    accepted_subq = select(UserQuest.template_id).where(
        and_(
            UserQuest.user_id == user_id,
            UserQuest.quest_type == quest_type,
            UserQuest.assigned_date >= period_start,
            UserQuest.template_id.is_not(None),
        )
    )
    result = await db.execute(
        select(QuestTemplate).where(
            and_(
                QuestTemplate.quest_type == quest_type,
                QuestTemplate.is_active == True,
                QuestTemplate.section.is_not(None),
                QuestTemplate.id.notin_(accepted_subq),
            )
        )
    )
    templates = list(result.scalars().all())
    prof_res = await db.execute(select(UserProfile).where(UserProfile.user_id == user_id))
    profile = prof_res.scalar_one_or_none()
    if profile is None:
        return []
    allowed_tags = (
        {s.get("key", "") for s in (profile.academic_subjects or [])}
        | {h.get("key", "") for h in (profile.hobbies or [])}
        | set(profile.goals or [])
        | set(profile.curiosities or [])
    )
    return filter_quest_templates_for_profile(
        templates, allowed_tags, set(profile.dislikes or [])
    )


async def accept_quest(
    db: AsyncSession,
    user_id: str,
    template_id: str,
    today: date | None = None,
) -> UserQuest:
    today = today or date.today()
    result = await db.execute(
        select(QuestTemplate).where(
            and_(
                QuestTemplate.id == template_id,
                QuestTemplate.is_active == True,
                QuestTemplate.section.is_not(None),
            )
        )
    )
    template = result.scalar_one_or_none()
    if template is None:
        raise ValueError("Quest template not found or retired.")

    period_start = today if template.quest_type == "DAILY" else today - timedelta(days=today.weekday())
    dup = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.template_id == template_id,
                UserQuest.assigned_date >= period_start,
            )
        )
    )
    if dup.scalar_one_or_none() is not None:
        raise ValueError("Quest already accepted for this period.")

    due_date = today if template.quest_type == "DAILY" else today + timedelta(days=(6 - today.weekday()))
    user_quest = UserQuest(
        user_id=user_id,
        template_id=template_id,
        quest_type=template.quest_type,
        section=template.section,
        topic_tag=template.topic_tag,
        progress=0,
        target=template.target_count or 1,
        assigned_date=today,
        due_date=due_date,
        status="ACTIVE",
    )
    db.add(user_quest)
    await db.flush()
    await db.refresh(user_quest, attribute_names=["template"])
    return user_quest


async def get_active_quests(
    db: AsyncSession,
    user_id: str,
    quest_type: str | None = None,
    today: date | None = None,
) -> list[UserQuest]:
    today = today or date.today()
    conditions = [
        UserQuest.user_id == user_id,
        UserQuest.due_date >= today,
        UserQuest.status.in_(("ACTIVE", "COMPLETED")),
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
    """Update legacy template-backed quests matching an unlinked activity."""
    today = today or date.today()
    completed_quests: list[UserQuest] = []
    # Also match user_quest date when updating progress for a user's activity
    # Only consider daily quests with legacy template attached (new quests use explicit link)
    active_quests = await get_active_quests(db, user_id, today=today)

    for quest in active_quests:
        if quest.completed or quest.xp_awarded or quest.template is None:
            continue
        template = quest.template
        if not _activity_matches_quest(activity, template):
            continue

        if template.target_minutes and activity.duration_minutes:
            quest.progress = min(quest.target, quest.progress + activity.duration_minutes)
        elif template.target_count:
            quest.progress = min(quest.target, quest.progress + activity.count)
        else:
            quest.progress = min(quest.target, quest.progress + 1)

        if quest.progress >= quest.target:
            quest.completed = True
            quest.xp_awarded = True
            quest.status = "COMPLETED"
            quest.completion_ratio = 1.0
            quest.completed_at = _naive_utc_now()
            quest.xp_earned = template.xp_reward
            completed_quests.append(quest)

            db.add(
                XPLedger(
                    user_id=user_id,
                    source_type="quest_bonus",
                    source_id=quest.id,
                    xp_amount=template.xp_reward,
                    description=f"Quest completed: {template.title}",
                )
            )
    return completed_quests


async def check_daily_completion_bonus(
    db: AsyncSession,
    user_id: str,
    today: date | None = None,
) -> int:
    """Award +200 XP once per day only if >= 1 non-rest daily quest existed and all are complete."""
    today = today or date.today()
    result = await db.execute(
        select(UserQuest).where(
            and_(
                UserQuest.user_id == user_id,
                UserQuest.quest_type == "DAILY",
                UserQuest.assigned_date == today,
                UserQuest.status.in_(("ACTIVE", "COMPLETED")),
            )
        )
    )
    daily_quests = [
        q for q in result.scalars().all() if not (q.payload or {}).get("is_rest_day")
    ]
    if not daily_quests:
        return 0

    if all(q.completed for q in daily_quests):
        day_key = today.isoformat()
        existing = await db.execute(
            select(XPLedger).where(
                and_(
                    XPLedger.user_id == user_id,
                    XPLedger.source_type == "daily_completion",
                    XPLedger.source_id == day_key,
                )
            )
        )
        if existing.scalar_one_or_none() is not None:
            return 0

        db.add(
            XPLedger(
                user_id=user_id,
                source_type="daily_completion",
                source_id=day_key,
                xp_amount=DAILY_COMPLETION_BONUS_XP,
                description=f"All daily quests completed ({day_key})!",
            )
        )
        return DAILY_COMPLETION_BONUS_XP

    return 0


def _activity_matches_quest(activity: Activity, template: QuestTemplate) -> bool:
    if activity.category != template.category:
        return False
    if template.activity_match and template.activity_match.lower() not in activity.activity_name.lower():
        return False
    if template.target_minutes and (
        not activity.duration_minutes or activity.duration_minutes < template.target_minutes
    ):
        return False
    return True
