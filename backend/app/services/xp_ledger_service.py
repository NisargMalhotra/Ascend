"""Single source of truth for ledger-based daily XP totals.

All "Today's XP" and daily XP history calculations read directly from
`xp_ledger` converted to the user's local timezone so dashboard, progress
charts, and achievements always agree.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import XPLedger
from app.services.timezone_utils import (
    local_day_utc_bounds,
    user_local_today,
    utc_naive_to_local_date,
)


async def get_local_day_xp(
    db: AsyncSession,
    user_id: str,
    tz_name: str | None,
    local_date: date | None = None,
) -> int:
    """Return total XP earned in the user's local day across ALL xp_ledger rows.

    Includes activities, partial/full quest bonuses, daily completion bonus,
    frontier milestones, and achievements.
    """
    await db.flush()
    target_date = local_date or user_local_today(tz_name)
    start_utc, end_utc = local_day_utc_bounds(tz_name, target_date)
    result = await db.execute(
        select(func.coalesce(func.sum(XPLedger.xp_amount), 0)).where(
            and_(
                XPLedger.user_id == user_id,
                XPLedger.created_at >= start_utc,
                XPLedger.created_at < end_utc,
            )
        )
    )
    return int(result.scalar() or 0)


async def get_local_xp_history(
    db: AsyncSession,
    user_id: str,
    tz_name: str | None,
    days: int,
    local_today: date | None = None,
) -> list[tuple[date, int]]:
    """Return daily XP totals for [today - days, today] from xp_ledger in local time."""
    await db.flush()
    today = local_today or user_local_today(tz_name)
    start_date = today - timedelta(days=days)
    start_utc, _ = local_day_utc_bounds(tz_name, start_date)
    _, end_utc = local_day_utc_bounds(tz_name, today)

    result = await db.execute(
        select(XPLedger.created_at, XPLedger.xp_amount).where(
            and_(
                XPLedger.user_id == user_id,
                XPLedger.created_at >= start_utc,
                XPLedger.created_at < end_utc,
            )
        )
    )
    xp_by_date: dict[date, int] = {}
    for created_at, xp_amount in result.all():
        if created_at is None:
            continue
        d = utc_naive_to_local_date(created_at, tz_name)
        xp_by_date[d] = xp_by_date.get(d, 0) + int(xp_amount or 0)

    points: list[tuple[date, int]] = []
    cur = start_date
    while cur <= today:
        points.append((cur, xp_by_date.get(cur, 0)))
        cur += timedelta(days=1)
    return points
