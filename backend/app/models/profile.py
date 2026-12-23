"""SQLAlchemy models for user onboarding preferences and gym exercise logs."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.game_config import DEFAULT_THEME, DEFAULT_TIMEZONE, DEFAULT_WEEKLY_SPLIT

if TYPE_CHECKING:
    from app.models.activity import Activity
    from app.models.quest import UserQuest
    from app.models.user import User


class UserProfile(Base):
    """Onboarding answers and personalization preferences for a user."""

    __tablename__ = "user_profiles"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), unique=True, index=True
    )
    onboarding_completed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    timezone: Mapped[str] = mapped_column(
        String(64), default=DEFAULT_TIMEZONE, server_default=DEFAULT_TIMEZONE
    )
    theme: Mapped[str] = mapped_column(
        String(32), default=DEFAULT_THEME, server_default=DEFAULT_THEME
    )

    # Identity & Goals
    goals: Mapped[list[str]] = mapped_column(JSON, default=list)
    identity_target: Mapped[str] = mapped_column(
        String(300), default="", server_default=""
    )

    # Academics: list of {key, label, is_custom, current_level, goal, target}
    academic_subjects: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, default=list
    )

    # Gym profile & split
    gym_experience: Mapped[str] = mapped_column(
        String(20), default="beginner", server_default="beginner"
    )
    gym_goal: Mapped[str] = mapped_column(
        String(40), default="general_fitness", server_default="general_fitness"
    )
    equipment: Mapped[list[str]] = mapped_column(JSON, default=list)
    gym_days_per_week: Mapped[int] = mapped_column(
        Integer, default=5, server_default="5"
    )
    gym_session_minutes: Mapped[int] = mapped_column(
        Integer, default=45, server_default="45"
    )
    injuries: Mapped[list[str]] = mapped_column(JSON, default=list)
    weekly_split: Mapped[dict[str, str]] = mapped_column(
        JSON, default=lambda: dict(DEFAULT_WEEKLY_SPLIT)
    )

    # Hobbies: list of {key, label, is_custom, current_level, goal}
    hobbies: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    curiosities: Mapped[list[str]] = mapped_column(JSON, default=list)
    dislikes: Mapped[list[str]] = mapped_column(JSON, default=list)

    # Daily budget across all non-frontier daily quests
    daily_time_minutes: Mapped[int] = mapped_column(
        Integer, default=90, server_default="90"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    user: Mapped["User"] = relationship(back_populates="profile")


class ExerciseLog(Base):
    """Per-exercise sets/reps/weight log used for progressive overload."""

    __tablename__ = "exercise_logs"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), index=True
    )
    activity_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("activities.id"), index=True
    )
    user_quest_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("user_quests.id"), nullable=True, index=True
    )
    exercise_key: Mapped[str] = mapped_column(String(100), index=True)
    exercise_name: Mapped[str] = mapped_column(String(150))
    # List of {reps: int, weight_kg: float | None, rir: float | None}
    sets_data: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    logged_date: Mapped[date] = mapped_column(Date, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now()
    )

    # Relationships
    user: Mapped["User"] = relationship()
    activity: Mapped["Activity"] = relationship()
    user_quest: Mapped["UserQuest | None"] = relationship()
