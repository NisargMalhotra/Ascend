from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel


class PlayerStatsResponse(BaseModel):
    """Full player state for the dashboard."""

    id: str
    username: str
    email: str
    level: int
    total_xp: int
    current_level_xp: int
    xp_for_next_level: int
    progress_pct: float
    rank: str
    promoted_early: bool
    momentum_days: float
    momentum_multiplier: float
    momentum_tier: str
    next_tier_days: int | None
    attributes: dict[str, int]
    today_xp: int
    quote: dict[str, str]
    onboarding_completed: bool = False
    timezone: str = "UTC"
    theme: str = "abyssal_aether"


class XPHistoryPoint(BaseModel):
    date: date
    xp: int


class CategoryBreakdown(BaseModel):
    category: str
    total_minutes: int
    total_count: int
    total_xp: int


class TimelineEvent(BaseModel):
    event_type: str
    description: str
    date: date
    xp: int | None = None
    level: int | None = None


class ProgressSummary(BaseModel):
    total_study_minutes: int
    total_gym_sessions: int
    total_hobby_minutes: int
    dsa_problems_solved: int
    longest_momentum: int
    current_momentum_days: int
    total_activities: int
    total_xp: int
    level: int
    rank: str
    days_active: int


class SectionProgressResponse(BaseModel):
    section: str
    total_sessions: int
    total_minutes: int
    total_xp: int
    completed_quests: int
    recent_topics: list[str] = []
    exercise_prs: list[dict] = []
    breakdown: list[dict] = []
