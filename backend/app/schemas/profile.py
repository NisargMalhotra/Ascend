"""Pydantic schemas for onboarding catalog and user preferences."""

from __future__ import annotations

import re
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.game_config import (
    DEFAULT_THEME,
    DEFAULT_WEEKLY_SPLIT,
    VALID_SPLIT_KEYS,
    WEEKDAYS,
)

LEVEL_LITERAL = Literal["beginner", "intermediate", "advanced"]
GYM_GOAL_LITERAL = Literal[
    "strength", "hypertrophy", "fat_loss", "endurance", "general_fitness"
]
THEME_LITERAL = Literal[
    "abyssal_aether",
    "crimson_eclipse",
    "jade_tempest",
    "ivory_cobalt_crest",
    "astral_airy_blue",
    "iron_bastion_lava",
    "petal_horizon_sakura",
]


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", value.strip().lower()).strip("_")
    return slug


def _dedupe_tags(tags: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in tags:
        cleaned = _slugify(raw)
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            result.append(cleaned)
    return result


class SubjectPreference(BaseModel):
    key: str = Field(..., min_length=1, max_length=80)
    label: str = Field(..., min_length=1, max_length=100)
    is_custom: bool = False
    current_level: LEVEL_LITERAL = "beginner"
    goal: str = Field("", max_length=250)
    target: str = Field("", max_length=150)

    @field_validator("key")
    @classmethod
    def clean_key(cls, v: str) -> str:
        slug = _slugify(v)
        if not slug:
            raise ValueError("Subject key cannot be empty.")
        return slug

    @field_validator("label", "goal", "target")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()

    @model_validator(mode="after")
    def validate_custom_fields(self) -> "SubjectPreference":
        if self.is_custom and not self.goal:
            raise ValueError(
                f"Custom subject '{self.label}' requires a clear goal so quests stay concrete."
            )
        return self


class HobbyPreference(BaseModel):
    key: str = Field(..., min_length=1, max_length=80)
    label: str = Field(..., min_length=1, max_length=100)
    is_custom: bool = False
    current_level: LEVEL_LITERAL = "beginner"
    goal: str = Field("", max_length=250)

    @field_validator("key")
    @classmethod
    def clean_key(cls, v: str) -> str:
        slug = _slugify(v)
        if not slug:
            raise ValueError("Hobby key cannot be empty.")
        return slug

    @field_validator("label", "goal")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()

    @model_validator(mode="after")
    def validate_custom_fields(self) -> "HobbyPreference":
        if self.is_custom and not self.goal:
            raise ValueError(
                f"Custom hobby '{self.label}' requires a clear goal so quests stay concrete."
            )
        return self


class UserPreferencesUpdate(BaseModel):
    timezone: str = Field("UTC", max_length=64)
    goals: list[str] = Field(default_factory=list)
    identity_target: str = Field("", max_length=300)
    academic_subjects: list[SubjectPreference] = Field(default_factory=list)
    gym_experience: LEVEL_LITERAL = "beginner"
    gym_goal: GYM_GOAL_LITERAL = "general_fitness"
    equipment: list[str] = Field(default_factory=list)
    gym_days_per_week: int = Field(5, ge=1, le=7)
    gym_session_minutes: int = Field(45, ge=15, le=180)
    injuries: list[str] = Field(default_factory=list)
    weekly_split: dict[str, str] = Field(
        default_factory=lambda: dict(DEFAULT_WEEKLY_SPLIT)
    )
    hobbies: list[HobbyPreference] = Field(default_factory=list)
    curiosities: list[str] = Field(default_factory=list)
    dislikes: list[str] = Field(default_factory=list)
    daily_time_minutes: int = Field(90, ge=15, le=600)
    theme: THEME_LITERAL | None = None

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, v: str) -> str:
        tz = v.strip()
        try:
            ZoneInfo(tz)
        except (ZoneInfoNotFoundError, KeyError, ValueError):
            raise ValueError(f"Unknown IANA timezone: '{tz}'.")
        return tz

    @field_validator("identity_target")
    @classmethod
    def strip_identity(cls, v: str) -> str:
        return v.strip()

    @field_validator("goals", "equipment", "injuries", "curiosities", "dislikes")
    @classmethod
    def normalize_lists(cls, v: list[str]) -> list[str]:
        return _dedupe_tags(v)

    @field_validator("weekly_split")
    @classmethod
    def validate_split(cls, v: dict[str, str]) -> dict[str, str]:
        normalized: dict[str, str] = {}
        for day in WEEKDAYS:
            val = v.get(day)
            if val is None or val not in VALID_SPLIT_KEYS:
                raise ValueError(
                    f"Invalid or missing split for '{day}'. Got '{val}'."
                )
            normalized[day] = val
        return normalized

    @model_validator(mode="after")
    def validate_consistency(self) -> "UserPreferencesUpdate":
        # Dedupe academic subjects and hobbies by key
        seen_subj: set[str] = set()
        unique_subj: list[SubjectPreference] = []
        for s in self.academic_subjects:
            if s.key not in seen_subj:
                seen_subj.add(s.key)
                unique_subj.append(s)
        self.academic_subjects = unique_subj

        seen_hobby: set[str] = set()
        unique_hobby: list[HobbyPreference] = []
        for h in self.hobbies:
            if h.key not in seen_hobby:
                seen_hobby.add(h.key)
                unique_hobby.append(h)
        self.hobbies = unique_hobby

        dislike_set = set(self.dislikes)
        conflict_hobbies = [h.label for h in self.hobbies if h.key in dislike_set]
        if conflict_hobbies:
            raise ValueError(
                f"Items cannot be in both hobbies and dislikes: {', '.join(conflict_hobbies)}."
            )
        conflict_curiosities = [c for c in self.curiosities if c in dislike_set]
        if conflict_curiosities:
            raise ValueError(
                f"Items cannot be in both curiosities and dislikes: {', '.join(conflict_curiosities)}."
            )

        if not self.equipment:
            self.equipment = ["bodyweight"]

        non_rest_days = sum(1 for d in WEEKDAYS if self.weekly_split[d] != "rest")
        if non_rest_days > 0 and self.gym_session_minutes > self.daily_time_minutes:
            raise ValueError(
                "Gym session length cannot exceed your daily time available."
            )

        return self


class UserPreferencesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    onboarding_completed: bool
    timezone: str
    goals: list[str]
    identity_target: str
    academic_subjects: list[SubjectPreference]
    gym_experience: str
    gym_goal: str
    equipment: list[str]
    gym_days_per_week: int
    gym_session_minutes: int
    injuries: list[str]
    weekly_split: dict[str, str]
    hobbies: list[HobbyPreference]
    curiosities: list[str]
    dislikes: list[str]
    daily_time_minutes: int
    theme: str = DEFAULT_THEME


class ThemeUpdate(BaseModel):
    theme: THEME_LITERAL


class ThemeResponse(BaseModel):
    theme: THEME_LITERAL


class OptionItem(BaseModel):
    key: str
    label: str


class OnboardingCatalogResponse(BaseModel):
    goals: list[OptionItem]
    academic_subjects: list[OptionItem]
    gym_experience: list[OptionItem]
    gym_goals: list[OptionItem]
    equipment: list[OptionItem]
    injuries: list[OptionItem]
    split_options: list[OptionItem]
    default_weekly_split: dict[str, str]
    hobbies: list[OptionItem]
    curiosities: list[OptionItem]
    dislikes: list[OptionItem]
    experience_levels: list[OptionItem]
    safety_note: str
