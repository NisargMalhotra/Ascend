"""Timezone helpers for user-local dates and weekday split lookup."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.game_config import DEFAULT_TIMEZONE, WEEKDAYS


def get_zoneinfo(tz_name: str | None) -> ZoneInfo:
    """Resolve an IANA timezone name safely, falling back to DEFAULT_TIMEZONE."""
    candidate = (tz_name or DEFAULT_TIMEZONE).strip()
    try:
        return ZoneInfo(candidate)
    except (ZoneInfoNotFoundError, KeyError, ValueError):
        return ZoneInfo(DEFAULT_TIMEZONE)


def user_local_today(
    tz_name: str | None,
    now_utc: datetime | None = None,
) -> date:
    """Return today's calendar date in the user's local timezone."""
    current = now_utc or datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    return current.astimezone(get_zoneinfo(tz_name)).date()


def weekday_key(d: date) -> str:
    """Map a date to 'mon'..'sun' matching weekly_split keys."""
    return WEEKDAYS[d.weekday()]


def rest_weekdays_from_split(weekly_split: dict[str, str] | None) -> set[int]:
    """Return Python weekday ints (0=Mon..6=Sun) configured as 'rest'."""
    if not weekly_split:
        return set()
    return {
        idx
        for idx, key in enumerate(WEEKDAYS)
        if weekly_split.get(key) == "rest"
    }


def local_day_utc_bounds(tz_name: str | None, local_date: date) -> tuple[datetime, datetime]:
    """Return [start_utc_naive, end_utc_naive) matching the user's local calendar day."""
    tz = get_zoneinfo(tz_name)
    start_local = datetime.combine(local_date, time.min, tzinfo=tz)
    end_local = datetime.combine(local_date + timedelta(days=1), time.min, tzinfo=tz)
    start_utc = start_local.astimezone(timezone.utc).replace(tzinfo=None)
    end_utc = end_local.astimezone(timezone.utc).replace(tzinfo=None)
    return start_utc, end_utc


def utc_naive_to_local_date(dt: datetime, tz_name: str | None) -> date:
    """Convert a UTC timestamp (naive or aware) into the user's local calendar date."""
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    return aware.astimezone(get_zoneinfo(tz_name)).date()
