from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.activity import Activity
    from app.models.user import User


class QuestTemplate(Base):
    """Template definition for daily, weekly, and frontier quests."""

    __tablename__ = "quest_templates"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    quest_type: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(String(500))
    category: Mapped[str] = mapped_column(String(50))
    activity_match: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    target_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    target_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    xp_reward: Mapped[int] = mapped_column(Integer)
    attribute_reward: Mapped[dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    difficulty_tag: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Personalization metadata (nullable so legacy rows stay intact)
    section: Mapped[str | None] = mapped_column(String(20), nullable=True)
    topic_tag: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    required_tags: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    excluded_tags: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    experience_levels: Mapped[list[str] | None] = mapped_column(
        JSON, nullable=True
    )
    duration_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    # Relationships
    user_quests: Mapped[list["UserQuest"]] = relationship(
        back_populates="template", cascade="all, delete-orphan"
    )


class UserQuest(Base):
    """Assigned quest instance for a specific user."""

    __tablename__ = "user_quests"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), index=True
    )
    template_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("quest_templates.id"), nullable=True, index=True
    )
    quest_type: Mapped[str] = mapped_column(String(20))
    progress: Mapped[int] = mapped_column(Integer, default=0)
    target: Mapped[int] = mapped_column(Integer)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0)
    assigned_date: Mapped[date] = mapped_column(Date)
    due_date: Mapped[date] = mapped_column(Date)
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )

    # Personalization, partial completion, and dedupe fields
    section: Mapped[str | None] = mapped_column(String(20), nullable=True)
    topic_tag: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    status: Mapped[str] = mapped_column(
        String(20), default="ACTIVE", server_default="ACTIVE"
    )
    completion_ratio: Mapped[float] = mapped_column(
        Float, default=0.0, server_default="0"
    )
    xp_awarded: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    milestone_state: Mapped[list[dict[str, Any]] | None] = mapped_column(
        JSON, nullable=True
    )
    completed_exercises: Mapped[list[str] | None] = mapped_column(
        JSON, nullable=True
    )
    linked_activity_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("activities.id"), nullable=True, unique=True
    )

    # Relationships
    user: Mapped["User"] = relationship(back_populates="quests")
    template: Mapped["QuestTemplate | None"] = relationship(
        back_populates="user_quests"
    )
    linked_activity: Mapped["Activity | None"] = relationship()
