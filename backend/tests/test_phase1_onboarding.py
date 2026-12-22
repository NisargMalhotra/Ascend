"""Phase 1 unit tests — onboarding validation and user schema rules."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.game_config import DEFAULT_WEEKLY_SPLIT
from app.schemas.profile import (
    HobbyPreference,
    SubjectPreference,
    UserPreferencesUpdate,
)
from app.schemas.user import UserLogin, UserRegister


class TestUserAuthSchemas:
    def test_register_normalizes_email_and_username(self) -> None:
        u = UserRegister(
            email="  Test.User@Example.COM ",
            username="  Arjun  ",
            password="secretpassword",
            timezone="Asia/Kolkata",
        )
        assert u.email == "test.user@example.com"
        assert u.username == "Arjun"

    def test_register_rejects_invalid_email(self) -> None:
        with pytest.raises(ValidationError):
            UserRegister(email="not-an-email", username="Arjun", password="secretpassword")

    def test_register_rejects_short_password(self) -> None:
        with pytest.raises(ValidationError):
            UserRegister(email="a@b.com", username="Arjun", password="123")

    def test_login_normalizes_email(self) -> None:
        login = UserLogin(email="  Nisarg@ASCEND.dev ", password="x")
        assert login.email == "nisarg@ascend.dev"


class TestPreferencesSchemas:
    def test_valid_preferences_accepts_curated_and_custom_with_goal(self) -> None:
        prefs = UserPreferencesUpdate(
            timezone="Asia/Kolkata",
            goals=["software_engineer"],
            identity_target="Strong engineer",
            academic_subjects=[
                SubjectPreference(key="dsa", label="DSA"),
                SubjectPreference(
                    key="compiler_design",
                    label="Compiler Design",
                    is_custom=True,
                    current_level="beginner",
                    goal="Build a tiny lexer and parser in Python",
                ),
            ],
            gym_experience="beginner",
            gym_goal="strength",
            equipment=[],  # Defaults to bodyweight
            gym_days_per_week=4,
            gym_session_minutes=45,
            injuries=["knee"],
            weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
            hobbies=[
                HobbyPreference(
                    key="origami",
                    label="Origami",
                    is_custom=True,
                    current_level="beginner",
                    goal="Fold 5 intermediate geometric models cleanly",
                )
            ],
            curiosities=["chess"],
            dislikes=["guitar"],
            daily_time_minutes=120,
        )
        assert prefs.equipment == ["bodyweight"]
        assert prefs.academic_subjects[1].is_custom is True
        assert prefs.hobbies[0].goal.startswith("Fold 5")

    def test_custom_subject_requires_goal(self) -> None:
        with pytest.raises(ValidationError, match="requires a clear goal"):
            SubjectPreference(
                key="compiler_design",
                label="Compiler Design",
                is_custom=True,
                current_level="beginner",
                goal="   ",
            )

    def test_custom_hobby_requires_goal(self) -> None:
        with pytest.raises(ValidationError, match="requires a clear goal"):
            HobbyPreference(
                key="origami",
                label="Origami",
                is_custom=True,
                current_level="beginner",
                goal="",
            )

    def test_rejects_invalid_timezone(self) -> None:
        with pytest.raises(ValidationError, match="Unknown IANA timezone"):
            UserPreferencesUpdate(timezone="Mars/Olympus_Mons")

    def test_rejects_missing_or_invalid_split_day(self) -> None:
        bad_split = dict(DEFAULT_WEEKLY_SPLIT)
        bad_split["mon"] = "flying"
        with pytest.raises(ValidationError, match="Invalid or missing split"):
            UserPreferencesUpdate(weekly_split=bad_split)

    def test_rejects_dislike_conflict_with_hobby(self) -> None:
        with pytest.raises(ValidationError, match="both hobbies and dislikes"):
            UserPreferencesUpdate(
                hobbies=[HobbyPreference(key="guitar", label="Guitar")],
                dislikes=["guitar"],
            )

    def test_rejects_dislike_conflict_with_curiosity(self) -> None:
        with pytest.raises(ValidationError, match="both curiosities and dislikes"):
            UserPreferencesUpdate(
                curiosities=["chess"],
                dislikes=["chess"],
            )

    def test_rejects_gym_session_longer_than_daily_budget(self) -> None:
        with pytest.raises(ValidationError, match="cannot exceed your daily time"):
            UserPreferencesUpdate(
                gym_session_minutes=60,
                daily_time_minutes=45,
                weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
            )
