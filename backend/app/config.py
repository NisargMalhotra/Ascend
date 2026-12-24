from pydantic import field_validator
from pydantic_settings import BaseSettings

_DISALLOWED_JWT_SECRETS = {
    "",
    "dev-secret-change-in-production",
    "change-me",
    "change-me-to-a-random-64-char-string",
    "your-secret-key",
}


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    DATABASE_URL: str = "postgresql+asyncpg://ascend:ascend_secret@localhost:5432/ascend_db"
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    DEBUG: bool = False
    CORS_ORIGINS: str = "http://localhost:3000"

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_jwt_secret(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned.lower() in _DISALLOWED_JWT_SECRETS or len(cleaned) < 16:
            raise ValueError(
                "JWT_SECRET_KEY must be set to a strong random secret (at least 16 characters)."
            )
        return cleaned

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
