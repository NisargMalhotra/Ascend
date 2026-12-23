"""Auth router — register, login, me."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from passlib.context import CryptContext
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.game_config import DEFAULT_THEME, DEFAULT_TIMEZONE, DEFAULT_WEEKLY_SPLIT
from app.models.profile import UserProfile
from app.models.user import User, UserStats
from app.schemas.user import TokenResponse, UserRegister, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _create_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": user_id, "exp": expire},
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def _safe_timezone(tz: str | None) -> str:
    if not tz:
        return DEFAULT_TIMEZONE
    candidate = tz.strip()
    try:
        ZoneInfo(candidate)
        return candidate
    except (ZoneInfoNotFoundError, KeyError, ValueError):
        return DEFAULT_TIMEZONE


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(
    body: UserRegister,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """Create a new account, stats row, un-onboarded profile, and return JWT."""
    normalized_email = body.email.strip().lower()
    existing = await db.execute(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=normalized_email,
        username=body.username.strip(),
        hashed_password=pwd_context.hash(body.password),
    )
    db.add(user)
    await db.flush()

    stats = UserStats(user_id=user.id)
    profile = UserProfile(
        user_id=user.id,
        onboarding_completed=False,
        timezone=_safe_timezone(body.timezone),
        weekly_split=dict(DEFAULT_WEEKLY_SPLIT),
        equipment=["bodyweight"],
    )
    db.add(stats)
    db.add(profile)

    token = _create_token(user.id)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """Authenticate and return JWT. Uses OAuth2 form (username=email)."""
    normalized_email = form.username.strip().lower()
    result = await db.execute(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    user = result.scalar_one_or_none()

    if not user or not pwd_context.verify(form.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = _create_token(user.id)
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserResponse)
async def me(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserResponse:
    """Get the current authenticated user including onboarding status."""
    profile_result = await db.execute(
        select(UserProfile).where(UserProfile.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()
    return UserResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        level=user.level,
        total_xp=user.total_xp,
        rank=user.rank,
        momentum_days=user.momentum_days,
        attributes=user.attributes,
        onboarding_completed=bool(profile and profile.onboarding_completed),
        timezone=profile.timezone if profile else DEFAULT_TIMEZONE,
        theme=profile.theme if profile else DEFAULT_THEME,
    )
