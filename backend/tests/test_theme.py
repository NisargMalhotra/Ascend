"""Unit tests for the theme preference field and validation."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.game_config import DEFAULT_THEME, DEFAULT_WEEKLY_SPLIT, VALID_THEMES
from app.schemas.profile import ThemeUpdate, UserPreferencesUpdate


class TestThemeSchema:
    def test_valid_themes_list_has_all_seven(self) -> None:
        assert DEFAULT_THEME == "abyssal_aether"
        assert set(VALID_THEMES) == {
            "abyssal_aether",
            "crimson_eclipse",
            "jade_tempest",
            "ivory_cobalt_crest",
            "astral_airy_blue",
            "iron_bastion_lava",
            "petal_horizon_sakura",
        }
        for key in VALID_THEMES:
            assert ThemeUpdate(theme=key).theme == key  # type: ignore[arg-type]

    def test_rejects_dropped_or_unknown_themes(self) -> None:
        for bad in ("ivory_gilded_herald", "neon_pink", "", "ABYSSAL_AETHER"):
            with pytest.raises(ValidationError):
                ThemeUpdate(theme=bad)  # type: ignore[arg-type]

    def test_preferences_update_allows_omitted_theme(self) -> None:
        prefs = UserPreferencesUpdate(
            timezone="UTC",
            weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
        )
        assert prefs.theme is None

    def test_preferences_update_accepts_valid_theme(self) -> None:
        prefs = UserPreferencesUpdate(
            timezone="UTC",
            weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
            theme="iron_bastion_lava",
        )
        assert prefs.theme == "iron_bastion_lava"

    def test_preferences_update_rejects_invalid_theme(self) -> None:
        with pytest.raises(ValidationError):
            UserPreferencesUpdate(
                timezone="UTC",
                weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
                theme="ivory_gilded_herald",  # type: ignore[arg-type]
            )
