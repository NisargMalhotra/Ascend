"""personalization and onboarding schema

Revision ID: b7e4c1a9f203
Revises: ead562f06187
Create Date: 2026-12-23 02:50:00.000000

"""
from __future__ import annotations

import json
import uuid
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.game_config import DEFAULT_DEMO_PROFILE, DEFAULT_TIMEZONE, DEFAULT_WEEKLY_SPLIT

# revision identifiers, used by Alembic.
revision: str = "b7e4c1a9f203"
down_revision: Union[str, None] = "ead562f06187"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. user_profiles table
    op.create_table(
        "user_profiles",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("onboarding_completed", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("timezone", sa.String(length=64), server_default=DEFAULT_TIMEZONE, nullable=False),
        sa.Column("goals", sa.JSON(), nullable=False),
        sa.Column("identity_target", sa.String(length=300), server_default="", nullable=False),
        sa.Column("academic_subjects", sa.JSON(), nullable=False),
        sa.Column("gym_experience", sa.String(length=20), server_default="beginner", nullable=False),
        sa.Column("gym_goal", sa.String(length=40), server_default="general_fitness", nullable=False),
        sa.Column("equipment", sa.JSON(), nullable=False),
        sa.Column("gym_days_per_week", sa.Integer(), server_default="5", nullable=False),
        sa.Column("gym_session_minutes", sa.Integer(), server_default="45", nullable=False),
        sa.Column("injuries", sa.JSON(), nullable=False),
        sa.Column("weekly_split", sa.JSON(), nullable=False),
        sa.Column("hobbies", sa.JSON(), nullable=False),
        sa.Column("curiosities", sa.JSON(), nullable=False),
        sa.Column("dislikes", sa.JSON(), nullable=False),
        sa.Column("daily_time_minutes", sa.Integer(), server_default="90", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_user_profiles_user_id"), "user_profiles", ["user_id"], unique=True)

    # 2. activities.dedupe_key + partial unique index
    op.add_column("activities", sa.Column("dedupe_key", sa.String(length=120), nullable=True))
    op.create_index(
        "uq_activities_user_dedupe_key",
        "activities",
        ["user_id", "dedupe_key"],
        unique=True,
        postgresql_where=sa.text("dedupe_key IS NOT NULL"),
    )

    # 3. xp_ledger partial unique index (prevents double-awarding quest/milestone/achievement XP)
    op.create_index(
        "uq_xp_ledger_user_source",
        "xp_ledger",
        ["user_id", "source_type", "source_id"],
        unique=True,
        postgresql_where=sa.text("source_id IS NOT NULL"),
    )

    # 4. quest_templates personalization columns
    op.add_column("quest_templates", sa.Column("section", sa.String(length=20), nullable=True))
    op.add_column("quest_templates", sa.Column("topic_tag", sa.String(length=100), nullable=True))
    op.add_column("quest_templates", sa.Column("required_tags", sa.JSON(), nullable=True))
    op.add_column("quest_templates", sa.Column("excluded_tags", sa.JSON(), nullable=True))
    op.add_column("quest_templates", sa.Column("experience_levels", sa.JSON(), nullable=True))
    op.add_column("quest_templates", sa.Column("duration_days", sa.Integer(), nullable=True))
    op.add_column("quest_templates", sa.Column("details", sa.JSON(), nullable=True))
    op.create_index(op.f("ix_quest_templates_topic_tag"), "quest_templates", ["topic_tag"], unique=False)

    # 5. user_quests personalization, partial completion, and dedupe columns
    op.alter_column("user_quests", "template_id", existing_type=sa.String(length=36), nullable=True)
    op.add_column("user_quests", sa.Column("section", sa.String(length=20), nullable=True))
    op.add_column("user_quests", sa.Column("topic_tag", sa.String(length=100), nullable=True))
    op.add_column("user_quests", sa.Column("status", sa.String(length=20), server_default="ACTIVE", nullable=False))
    op.add_column("user_quests", sa.Column("completion_ratio", sa.Float(), server_default="0", nullable=False))
    op.add_column("user_quests", sa.Column("xp_awarded", sa.Boolean(), server_default="false", nullable=False))
    op.add_column("user_quests", sa.Column("started_at", sa.DateTime(), nullable=True))
    op.add_column("user_quests", sa.Column("payload", sa.JSON(), nullable=True))
    op.add_column("user_quests", sa.Column("milestone_state", sa.JSON(), nullable=True))
    op.add_column("user_quests", sa.Column("completed_exercises", sa.JSON(), nullable=True))
    op.add_column("user_quests", sa.Column("linked_activity_id", sa.String(length=36), nullable=True))
    op.create_index(op.f("ix_user_quests_topic_tag"), "user_quests", ["topic_tag"], unique=False)
    op.create_unique_constraint("uq_user_quests_linked_activity_id", "user_quests", ["linked_activity_id"])
    op.create_foreign_key(
        "fk_user_quests_linked_activity_id",
        "user_quests",
        "activities",
        ["linked_activity_id"],
        ["id"],
    )

    # 6. exercise_logs table for gym progressive overload
    op.create_table(
        "exercise_logs",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("activity_id", sa.String(length=36), nullable=False),
        sa.Column("user_quest_id", sa.String(length=36), nullable=True),
        sa.Column("exercise_key", sa.String(length=100), nullable=False),
        sa.Column("exercise_name", sa.String(length=150), nullable=False),
        sa.Column("sets_data", sa.JSON(), nullable=False),
        sa.Column("logged_date", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["activity_id"], ["activities.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["user_quest_id"], ["user_quests.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_exercise_logs_activity_id"), "exercise_logs", ["activity_id"], unique=False)
    op.create_index(op.f("ix_exercise_logs_exercise_key"), "exercise_logs", ["exercise_key"], unique=False)
    op.create_index(op.f("ix_exercise_logs_logged_date"), "exercise_logs", ["logged_date"], unique=False)
    op.create_index(op.f("ix_exercise_logs_user_id"), "exercise_logs", ["user_id"], unique=False)
    op.create_index(op.f("ix_exercise_logs_user_quest_id"), "exercise_logs", ["user_quest_id"], unique=False)

    # 7. Data migration: retire the 14 legacy untagged quest templates (rows kept for history)
    conn = op.get_bind()
    conn.execute(sa.text("UPDATE quest_templates SET is_active = false WHERE section IS NULL"))

    # 8. Data migration: backfill user_profiles (Nisarg completed, other users like Sung un-onboarded)
    users = conn.execute(sa.text("SELECT id, email FROM users")).fetchall()
    demo_email = DEFAULT_DEMO_PROFILE["email"].strip().lower()
    insert_stmt = sa.text(
        """
        INSERT INTO user_profiles (
            id, user_id, onboarding_completed, timezone, goals, identity_target,
            academic_subjects, gym_experience, gym_goal, equipment,
            gym_days_per_week, gym_session_minutes, injuries, weekly_split,
            hobbies, curiosities, dislikes, daily_time_minutes
        ) VALUES (
            :id, :user_id, :onboarding_completed, :timezone, CAST(:goals AS json), :identity_target,
            CAST(:academic_subjects AS json), :gym_experience, :gym_goal, CAST(:equipment AS json),
            :gym_days_per_week, :gym_session_minutes, CAST(:injuries AS json), CAST(:weekly_split AS json),
            CAST(:hobbies AS json), CAST(:curiosities AS json), CAST(:dislikes AS json), :daily_time_minutes
        )
        """
    )

    for user_id, email in users:
        if email.strip().lower() == demo_email:
            conn.execute(
                insert_stmt,
                {
                    "id": str(uuid.uuid4()),
                    "user_id": user_id,
                    "onboarding_completed": DEFAULT_DEMO_PROFILE["onboarding_completed"],
                    "timezone": DEFAULT_DEMO_PROFILE["timezone"],
                    "goals": json.dumps(DEFAULT_DEMO_PROFILE["goals"]),
                    "identity_target": DEFAULT_DEMO_PROFILE["identity_target"],
                    "academic_subjects": json.dumps(DEFAULT_DEMO_PROFILE["academic_subjects"]),
                    "gym_experience": DEFAULT_DEMO_PROFILE["gym_experience"],
                    "gym_goal": DEFAULT_DEMO_PROFILE["gym_goal"],
                    "equipment": json.dumps(DEFAULT_DEMO_PROFILE["equipment"]),
                    "gym_days_per_week": DEFAULT_DEMO_PROFILE["gym_days_per_week"],
                    "gym_session_minutes": DEFAULT_DEMO_PROFILE["gym_session_minutes"],
                    "injuries": json.dumps(DEFAULT_DEMO_PROFILE["injuries"]),
                    "weekly_split": json.dumps(DEFAULT_DEMO_PROFILE["weekly_split"]),
                    "hobbies": json.dumps(DEFAULT_DEMO_PROFILE["hobbies"]),
                    "curiosities": json.dumps(DEFAULT_DEMO_PROFILE["curiosities"]),
                    "dislikes": json.dumps(DEFAULT_DEMO_PROFILE["dislikes"]),
                    "daily_time_minutes": DEFAULT_DEMO_PROFILE["daily_time_minutes"],
                },
            )
        else:
            conn.execute(
                insert_stmt,
                {
                    "id": str(uuid.uuid4()),
                    "user_id": user_id,
                    "onboarding_completed": False,
                    "timezone": DEFAULT_TIMEZONE,
                    "goals": json.dumps([]),
                    "identity_target": "",
                    "academic_subjects": json.dumps([]),
                    "gym_experience": "beginner",
                    "gym_goal": "general_fitness",
                    "equipment": json.dumps(["bodyweight"]),
                    "gym_days_per_week": 5,
                    "gym_session_minutes": 45,
                    "injuries": json.dumps([]),
                    "weekly_split": json.dumps(DEFAULT_WEEKLY_SPLIT),
                    "hobbies": json.dumps([]),
                    "curiosities": json.dumps([]),
                    "dislikes": json.dumps([]),
                    "daily_time_minutes": 90,
                },
            )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("UPDATE quest_templates SET is_active = true WHERE section IS NULL"))

    op.drop_index(op.f("ix_exercise_logs_user_quest_id"), table_name="exercise_logs")
    op.drop_index(op.f("ix_exercise_logs_user_id"), table_name="exercise_logs")
    op.drop_index(op.f("ix_exercise_logs_logged_date"), table_name="exercise_logs")
    op.drop_index(op.f("ix_exercise_logs_exercise_key"), table_name="exercise_logs")
    op.drop_index(op.f("ix_exercise_logs_activity_id"), table_name="exercise_logs")
    op.drop_table("exercise_logs")

    op.drop_constraint("fk_user_quests_linked_activity_id", "user_quests", type_="foreignkey")
    op.drop_constraint("uq_user_quests_linked_activity_id", "user_quests", type_="unique")
    op.drop_index(op.f("ix_user_quests_topic_tag"), table_name="user_quests")
    op.drop_column("user_quests", "linked_activity_id")
    op.drop_column("user_quests", "completed_exercises")
    op.drop_column("user_quests", "milestone_state")
    op.drop_column("user_quests", "payload")
    op.drop_column("user_quests", "started_at")
    op.drop_column("user_quests", "xp_awarded")
    op.drop_column("user_quests", "completion_ratio")
    op.drop_column("user_quests", "status")
    op.drop_column("user_quests", "topic_tag")
    op.drop_column("user_quests", "section")
    op.alter_column("user_quests", "template_id", existing_type=sa.String(length=36), nullable=False)

    op.drop_index(op.f("ix_quest_templates_topic_tag"), table_name="quest_templates")
    op.drop_column("quest_templates", "details")
    op.drop_column("quest_templates", "duration_days")
    op.drop_column("quest_templates", "experience_levels")
    op.drop_column("quest_templates", "excluded_tags")
    op.drop_column("quest_templates", "required_tags")
    op.drop_column("quest_templates", "topic_tag")
    op.drop_column("quest_templates", "section")

    op.drop_index("uq_xp_ledger_user_source", table_name="xp_ledger")
    op.drop_index("uq_activities_user_dedupe_key", table_name="activities")
    op.drop_column("activities", "dedupe_key")

    op.drop_index(op.f("ix_user_profiles_user_id"), table_name="user_profiles")
    op.drop_table("user_profiles")
