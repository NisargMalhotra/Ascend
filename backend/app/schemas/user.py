from __future__ import annotations

from pydantic import BaseModel, ConfigDict, EmailStr


class UserRegister(BaseModel):
    email: str
    username: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    username: str
    level: int
    total_xp: int
    rank: str
    momentum_days: float
    attributes: dict[str, int]
