"""Quick DB check script."""
import asyncio
from app.database import async_session
from sqlalchemy import text

async def check():
    async with async_session() as db:
        r = await db.execute(text("SELECT username, level, rank, total_xp, momentum_days FROM users"))
        for row in r.all():
            print(f"User: {row[0]} | Level {row[1]} | {row[2]} Rank | {row[3]} XP | {row[4]} momentum")
        r2 = await db.execute(text("SELECT count(*) FROM activities"))
        print(f"Activities: {r2.scalar()}")
        r3 = await db.execute(text("SELECT count(*) FROM user_achievements"))
        print(f"Achievements earned: {r3.scalar()}")
        r4 = await db.execute(text("SELECT count(*) FROM quest_templates"))
        print(f"Quest templates: {r4.scalar()}")
        r5 = await db.execute(text("SELECT count(*) FROM achievements_def"))
        print(f"Achievement defs: {r5.scalar()}")

asyncio.run(check())
