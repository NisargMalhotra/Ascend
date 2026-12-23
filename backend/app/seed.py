"""ASCEND Seed Script — Populates the database with demo data.

Run with: python -m app.seed

Creates a demo user (Nisarg) with rich activity history spanning 30 days,
quest templates, achievement definitions, and enough progression data
to make the dashboard look alive immediately.
"""

from __future__ import annotations

import asyncio
import uuid
import random
from datetime import date, timedelta, datetime, timezone

from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session, engine, Base
from app.models import *  # noqa: F401, F403
from app.models.user import User, UserStats
from app.models.profile import UserProfile
from app.models.activity import Activity, XPLedger
from app.models.quest import QuestTemplate
from app.models.achievement import AchievementDef, UserAchievement
from app.game_config import (
    DEFAULT_DEMO_PROFILE,
    QUEST_TEMPLATES,
    STARTER_ACHIEVEMENTS,
    Category,
    Difficulty,
)
from app.services.xp_engine import calculate_xp
from app.services.level_system import level_from_xp, determine_rank
from app.services.momentum import get_multiplier

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ── Demo activity patterns ──────────────────────────────────────────────

DEMO_ACTIVITIES = [
    # (category, activity_name, count_range, duration_range, difficulty, probability)
    ("STUDY", "DSA", (1, 3), (60, 120), "MEDIUM", 0.7),
    ("STUDY", "DSA", (1, 2), (45, 90), "HARD", 0.3),
    ("STUDY", "DSA", (2, 5), (30, 60), "EASY", 0.4),
    ("STUDY", "System Design", (1, 1), (60, 90), "HARD", 0.2),
    ("STUDY", "Web Development", (1, 1), (45, 90), "MEDIUM", 0.3),
    ("STUDY", "ML/AI", (1, 1), (60, 120), "HARD", 0.15),
    ("STUDY", "Reading", (10, 30), (30, 60), None, 0.3),
    ("FITNESS", "Push Day", (1, 1), (45, 75), "MEDIUM", 0.3),
    ("FITNESS", "Pull Day", (1, 1), (45, 75), "MEDIUM", 0.3),
    ("FITNESS", "Leg Day", (1, 1), (50, 80), "HARD", 0.2),
    ("FITNESS", "Running", (1, 1), (20, 45), "EASY", 0.25),
    ("FITNESS", "Full Body", (1, 1), (60, 90), "HARD", 0.15),
    ("HOBBY", "Guitar Practice", (1, 1), (30, 60), None, 0.4),
    ("HOBBY", "Guitar - Scales", (1, 1), (20, 40), "EASY", 0.2),
    ("HOBBY", "Drawing", (1, 1), (30, 60), "MEDIUM", 0.15),
    ("HOBBY", "Photography", (1, 1), (45, 90), None, 0.1),
]


async def seed_quest_templates(db: AsyncSession) -> list[QuestTemplate]:
    """Seed quest templates from game config."""
    templates = []
    for qt in QUEST_TEMPLATES:
        template = QuestTemplate(
            quest_type=qt.quest_type,
            title=qt.title,
            description=qt.description,
            category=qt.category,
            activity_match=qt.activity_match,
            target_count=qt.target_count,
            target_minutes=qt.target_minutes,
            xp_reward=qt.xp_reward,
            attribute_reward=qt.attribute_reward,
            difficulty_tag=qt.difficulty_tag,
            is_active=False,  # Legacy untagged templates are retired
        )
        db.add(template)
        templates.append(template)
    await db.flush()
    print(f"  [OK] Seeded {len(templates)} quest templates")
    return templates


async def seed_achievements(db: AsyncSession) -> list[AchievementDef]:
    """Seed achievement definitions from game config."""
    defs = []
    for ac in STARTER_ACHIEVEMENTS:
        achievement = AchievementDef(
            key=ac.key,
            title=ac.title,
            description=ac.description,
            icon=ac.icon,
            xp_reward=ac.xp_reward,
            condition=ac.condition,
        )
        db.add(achievement)
        defs.append(achievement)
    await db.flush()
    print(f"  [OK] Seeded {len(defs)} achievement definitions")
    return defs


async def seed_demo_user(
    db: AsyncSession,
    achievement_defs: list[AchievementDef],
) -> None:
    """Create a demo user with 30 days of activity history."""

    # Create user
    user = User(
        email="nisarg@ascend.dev",
        username="Nisarg",
        hashed_password=pwd_context.hash("ascend123"),
        level=1,
        total_xp=0,
        rank="E",
        momentum_days=0.0,
        attributes={
            "INT": 0, "STR": 0, "DEX": 0,
            "FOCUS": 0, "CREATIVITY": 0, "VITALITY": 0,
        },
    )
    db.add(user)
    await db.flush()

    stats = UserStats(user_id=user.id)
    db.add(stats)
    profile = UserProfile(
        user_id=user.id,
        onboarding_completed=DEFAULT_DEMO_PROFILE["onboarding_completed"],
        timezone=DEFAULT_DEMO_PROFILE["timezone"],
        goals=DEFAULT_DEMO_PROFILE["goals"],
        identity_target=DEFAULT_DEMO_PROFILE["identity_target"],
        academic_subjects=DEFAULT_DEMO_PROFILE["academic_subjects"],
        gym_experience=DEFAULT_DEMO_PROFILE["gym_experience"],
        gym_goal=DEFAULT_DEMO_PROFILE["gym_goal"],
        equipment=DEFAULT_DEMO_PROFILE["equipment"],
        gym_days_per_week=DEFAULT_DEMO_PROFILE["gym_days_per_week"],
        gym_session_minutes=DEFAULT_DEMO_PROFILE["gym_session_minutes"],
        injuries=DEFAULT_DEMO_PROFILE["injuries"],
        weekly_split=dict(DEFAULT_DEMO_PROFILE["weekly_split"]),
        hobbies=DEFAULT_DEMO_PROFILE["hobbies"],
        curiosities=DEFAULT_DEMO_PROFILE["curiosities"],
        dislikes=DEFAULT_DEMO_PROFILE["dislikes"],
        daily_time_minutes=DEFAULT_DEMO_PROFILE["daily_time_minutes"],
    )
    db.add(profile)
    await db.flush()

    print(f"  [OK] Created demo user: {user.username} ({user.email})")
    print(f"    Password: ascend123")

    # Generate 30 days of activity history
    today = date.today()
    total_xp = 0
    momentum_days = 0.0
    last_activity_date: date | None = None
    attributes = dict(user.attributes)
    dsa_count = 0
    activity_count = 0

    for day_offset in range(30, -1, -1):
        activity_date = today - timedelta(days=day_offset)

        # 80% chance of being active on any given day
        if random.random() > 0.80 and day_offset > 0:
            # Missed day — decay momentum
            if last_activity_date:
                missed = (activity_date - last_activity_date).days - 1
                if missed > 0:
                    momentum_days = max(0.0, momentum_days - missed)
            continue

        # Update momentum for this day
        if last_activity_date is None:
            momentum_days = 1.0
        else:
            days_since = (activity_date - last_activity_date).days
            if days_since == 1:
                momentum_days += 1
            elif days_since > 1:
                missed = days_since - 1
                momentum_days = max(0.0, momentum_days - missed) + 1

        multiplier = get_multiplier(momentum_days)

        # Generate 1-4 activities per active day
        num_activities = random.randint(1, 4)
        day_activities = random.sample(
            DEMO_ACTIVITIES,
            min(num_activities, len(DEMO_ACTIVITIES)),
        )

        for cat, name, count_range, dur_range, diff, _ in day_activities:
            count = random.randint(*count_range)
            duration = random.randint(*dur_range)
            category = Category(cat)
            difficulty = Difficulty(diff) if diff else None

            xp_result = calculate_xp(
                category=category,
                count=count,
                momentum_multiplier=multiplier,
                duration_minutes=duration,
                difficulty=difficulty,
            )

            activity = Activity(
                user_id=user.id,
                category=cat,
                activity_name=name,
                count=count,
                duration_minutes=duration,
                difficulty=diff,
                base_xp=xp_result.base_xp,
                momentum_multiplier=multiplier,
                total_xp_earned=xp_result.total_xp,
                attribute_gains=xp_result.attribute_gains,
                activity_date=activity_date,
            )
            db.add(activity)

            # XP Ledger
            ledger = XPLedger(
                user_id=user.id,
                source_type="activity",
                source_id=activity.id,
                xp_amount=xp_result.total_xp,
                description=f"{name} ({cat})",
                created_at=datetime.combine(activity_date, datetime.min.time()),
            )
            db.add(ledger)

            total_xp += xp_result.total_xp
            activity_count += 1

            # Update attributes
            for attr_name, gain in xp_result.attribute_gains.items():
                attributes[attr_name] = attributes.get(attr_name, 0) + gain

            # Update stats
            if cat == "STUDY":
                stats.total_study_minutes += duration
                if "dsa" in name.lower():
                    stats.dsa_problems_solved += count
                    dsa_count += count
            elif cat == "FITNESS":
                stats.total_gym_sessions += count
            elif cat == "HOBBY":
                stats.total_hobby_minutes += duration

        last_activity_date = activity_date

    # Finalize user state
    user.total_xp = total_xp
    user.level = level_from_xp(total_xp)
    rank_info = determine_rank(user.level, attributes)
    user.rank = rank_info.rank.value
    user.momentum_days = momentum_days
    user.last_activity_date = last_activity_date
    user.attributes = attributes

    stats.current_momentum_days = int(momentum_days)
    stats.longest_momentum = max(stats.longest_momentum, int(momentum_days))

    await db.flush()

    # Award applicable achievements
    earned_count = 0
    for ach_def in achievement_defs:
        condition = ach_def.condition
        should_award = False
        ctype = condition.get("type")

        if ctype == "activity_count" and activity_count >= condition.get("threshold", 0):
            should_award = True
        elif ctype == "momentum_days" and momentum_days >= condition.get("threshold", 0):
            should_award = True
        elif ctype == "level" and user.level >= condition.get("threshold", 0):
            should_award = True
        elif ctype == "category_count":
            should_award = True  # We have activities in all categories
        elif ctype == "dsa_problems" and dsa_count >= condition.get("threshold", 0):
            should_award = True
        elif ctype == "rank":
            rank_order = ["E", "D", "C", "B", "A", "S", "SS"]
            target = condition.get("rank", "")
            if target in rank_order and user.rank in rank_order:
                if rank_order.index(user.rank) >= rank_order.index(target):
                    should_award = True

        if should_award:
            ua = UserAchievement(
                user_id=user.id,
                achievement_id=ach_def.id,
            )
            db.add(ua)
            user.total_xp += ach_def.xp_reward
            earned_count += 1

    # Recalculate after achievement XP
    user.level = level_from_xp(user.total_xp)
    rank_info = determine_rank(user.level, user.attributes)
    user.rank = rank_info.rank.value

    print(f"  [OK] Generated {activity_count} activities over 30 days")
    print(f"  [OK] Awarded {earned_count} achievements")
    print(f"  [OK] Final state: Level {user.level} | {user.rank} Rank | {user.total_xp:,} XP")
    print(f"  [OK] Momentum: {momentum_days:.0f} days")
    print(f"  [OK] Attributes: {attributes}")


async def main() -> None:
    """Run the seed script."""
    print("\nASCEND — Seeding Database\n")

    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("  [OK] Tables created")

    async with async_session() as db:
        # Check if already seeded
        result = await db.execute(select(User).limit(1))
        if result.scalar_one_or_none():
            print("  [!] Database already has data. Skipping seed.")
            print("  (Drop tables first if you want to re-seed)")
            return

        templates = await seed_quest_templates(db)
        achievement_defs = await seed_achievements(db)
        await seed_demo_user(db, achievement_defs)
        await db.commit()

    print("\n[OK] Seed complete! Login with: nisarg@ascend.dev / ascend123\n")


if __name__ == "__main__":
    asyncio.run(main())
