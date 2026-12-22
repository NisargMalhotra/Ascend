"""ASCEND — FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, activities, quests, progress, profile

app = FastAPI(
    title="ASCEND",
    description="Turn your real life into progression.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Register routers under /api/v1 ──
app.include_router(auth.router, prefix="/api/v1")
app.include_router(activities.router, prefix="/api/v1")
app.include_router(quests.router, prefix="/api/v1")
app.include_router(progress.router, prefix="/api/v1")
app.include_router(profile.router, prefix="/api/v1")
app.include_router(profile.preferences_router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    return {"status": "alive", "app": "ASCEND"}
