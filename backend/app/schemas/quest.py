from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.activity import AchievementEarned, ExerciseLogInput


class QuestTemplateResponse(BaseModel):
    """A quest available in the pool for the user to pick."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    quest_type: str
    title: str
    description: str
    category: str
    target_count: int | None
    target_minutes: int | None
    xp_reward: int
    attribute_reward: dict[str, int] | None
    difficulty_tag: str | None
    section: str | None = None
    topic_tag: str | None = None


class UserQuestResponse(BaseModel):
    """An active, completed, or personalized quest assigned to the user."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    quest_type: str
    section: str | None = None
    topic_tag: str | None = None
    status: str = "ACTIVE"
    progress: int
    target: int
    completed: bool
    completion_ratio: float = 0.0
    xp_earned: int
    xp_awarded: bool = False
    assigned_date: date
    due_date: date
    started_at: datetime | None = None
    completed_at: datetime | None = None
    payload: dict[str, Any] | None = None
    milestone_state: list[dict[str, Any]] | None = None
    completed_exercises: list[str] | None = None
    linked_activity_id: str | None = None
    template: QuestTemplateResponse | None = None
    # Server-calculated real XP breakdown (never guessed on the frontend)
    estimated_activity_xp: int = 0
    quest_bonus_xp: int = 0
    estimated_total_xp: int = 0
    milestone_xp_total: int = 0
    completion_bonus_xp: int = 0
    activity_xp_earned: int = 0
    total_xp_earned: int = 0


class AcceptQuestRequest(BaseModel):
    template_id: str


class TimeBudgetResponse(BaseModel):
    daily_time_minutes: int
    allocated: dict[str, int]
    total_estimated_minutes: int
    notes: list[str] = []


class TodayQuestsResponse(BaseModel):
    local_date: date
    timezone: str
    weekday: str
    is_rest_day: bool
    quests: list[UserQuestResponse]
    time_budget: TimeBudgetResponse
    daily_bonus_xp: int
    daily_bonus_earned: bool


class QuestCompleteRequest(BaseModel):
    completion_ratio: float | None = Field(None, gt=0.0, le=1.0)
    completed_exercises: list[str] | None = None
    sets_data: list[ExerciseLogInput] | None = None
    duration_minutes: int | None = Field(None, ge=1)


class QuestCompleteResponse(BaseModel):
    quest: UserQuestResponse
    already_completed: bool
    xp_delta: int
    activity_xp_delta: int
    quest_bonus_delta: int
    quest_total_xp: int = 0
    daily_bonus_xp: int
    achievements_xp: int = 0
    total_xp_gained: int = 0
    new_total_xp: int
    new_level: int
    new_rank: str
    level_up: bool
    rank_up: bool
    achievements_earned: list[AchievementEarned] = []


class FrontierMilestoneResponse(BaseModel):
    title: str
    expected_output: str
    done_criteria: str
    xp_reward: int


class FrontierTemplateResponse(BaseModel):
    key: str
    title: str
    description: str
    category: str
    topic_tag: str
    duration_days: int
    xp_reward: int
    milestone_xp_total: int = 0
    total_xp: int = 0
    attribute_reward: dict[str, int]
    milestones: list[FrontierMilestoneResponse]


class FrontierOverviewResponse(BaseModel):
    max_active: int
    active: list[UserQuestResponse]
    available: list[FrontierTemplateResponse]


class AcceptFrontierRequest(BaseModel):
    frontier_key: str


class SwapFrontierRequest(BaseModel):
    new_frontier_key: str
