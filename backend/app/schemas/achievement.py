from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AchievementDefResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    key: str
    title: str
    description: str
    icon: str
    xp_reward: int


class UserAchievementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    earned_at: datetime
    achievement_def: AchievementDefResponse
