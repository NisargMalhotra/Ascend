from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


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


class UserQuestResponse(BaseModel):
    """An active quest assigned to the user."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    quest_type: str
    progress: int
    target: int
    completed: bool
    xp_earned: int
    assigned_date: date
    due_date: date
    completed_at: datetime | None
    template: QuestTemplateResponse | None = None


class AcceptQuestRequest(BaseModel):
    template_id: str
