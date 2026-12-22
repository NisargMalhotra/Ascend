from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ExerciseSetInput(BaseModel):
    reps: int = Field(..., ge=1)
    weight_kg: float | None = Field(None, ge=0)
    rir: float | None = Field(None, ge=0, le=10)


class ExerciseLogInput(BaseModel):
    exercise_key: str = Field(..., min_length=1, max_length=100)
    exercise_name: str = Field(..., min_length=1, max_length=150)
    sets_data: list[ExerciseSetInput] = Field(default_factory=list)


class ActivityCreate(BaseModel):
    """Request to log a new activity. Count is always required, duration is optional."""

    category: str = Field(..., pattern="^(STUDY|FITNESS|HOBBY)$")
    activity_name: str = Field(..., min_length=1, max_length=100)
    count: int = Field(..., ge=1, description="Number of items completed (problems, sessions, etc.)")
    duration_minutes: int | None = Field(None, ge=1, description="Optional duration in minutes")
    difficulty: str | None = Field(None, pattern="^(EASY|MEDIUM|HARD)$")
    activity_date: date | None = Field(None, description="Defaults to user's local today")
    link_quest_id: str | None = Field(None, description="Explicitly link this activity to an open quest")
    create_separate: bool = Field(False, description="Force logging separately from any open quest")
    exercise_logs: list[ExerciseLogInput] | None = None


class ActivityPreview(BaseModel):
    """Preview XP and attribute gains without saving."""

    category: str = Field(..., pattern="^(STUDY|FITNESS|HOBBY)$")
    count: int = Field(..., ge=1)
    duration_minutes: int | None = Field(None, ge=1)
    difficulty: str | None = Field(None, pattern="^(EASY|MEDIUM|HARD)$")


class ActivityPreviewResponse(BaseModel):
    base_xp: int
    momentum_multiplier: float
    total_xp: int
    attribute_gains: dict[str, int]


class ActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    category: str
    activity_name: str
    count: int
    duration_minutes: int | None
    difficulty: str | None
    base_xp: int
    momentum_multiplier: float
    total_xp_earned: int
    attribute_gains: dict[str, int]
    activity_date: date


class AchievementEarned(BaseModel):
    key: str
    title: str
    icon: str
    xp_reward: int


class ActivityLogResult(BaseModel):
    """Full result of logging an activity, including progression updates."""

    activity: ActivityResponse
    new_total_xp: int
    new_level: int
    new_rank: str
    level_up: bool
    rank_up: bool
    new_momentum_days: float
    new_momentum_multiplier: float
    new_attributes: dict[str, int]
    achievements_earned: list[AchievementEarned] = []
    quests_completed: list[str] = []
    quest_bonus_xp: int = 0
    daily_bonus_xp: int = 0
    achievements_xp: int = 0
    total_xp_gained: int = 0
    linked_quest_id: str | None = None
