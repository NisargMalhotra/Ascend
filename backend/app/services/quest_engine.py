"""Rule-based personalization engine for Academics, Hobbies, Frontier, and Time Budget.

Pure functions (no DB access): enforces strict preference filtering (no guitar
unless user picked guitar, never show dislikes), 7-day topic rotation, concrete
custom-entry generation, daily time budgeting, and Frontier novelty checks.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import date
from typing import Any

from app.game_config import (
    ACADEMIC_TOPIC_LIBRARY,
    CUSTOM_HOBBY_ANGLES,
    CUSTOM_SUBJECT_ANGLES,
    FRONTIER_QUEST_LIBRARY,
    HOBBY_TOPIC_LIBRARY,
    MIN_GYM_MINUTES_WHEN_SQUEEZED,
    MIN_SECTION_MINUTES,
    TIME_SPLIT_WEIGHTS,
    FrontierQuestConfig,
    TopicQuestConfig,
)


@dataclass(frozen=True)
class TimeBudget:
    daily_time_minutes: int
    allocated: dict[str, int]  # keys: GYM, ACADEMICS, HOBBIES
    notes: list[str]


def _stable_index(seed_text: str, length: int) -> int:
    if length <= 0:
        return 0
    digest = hashlib.sha256(seed_text.encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % length


def allocate_daily_time_budget(
    daily_time_minutes: int,
    gym_session_minutes: int,
    has_gym_today: bool,
    has_academics: bool,
    has_hobbies: bool,
) -> TimeBudget:
    """Split daily_time_minutes cleanly across active sections so none disappears silently."""
    notes: list[str] = []
    allocated = {"GYM": 0, "ACADEMICS": 0, "HOBBIES": 0}
    other_active = [
        sec for sec, active in (("ACADEMICS", has_academics), ("HOBBIES", has_hobbies)) if active
    ]

    if not has_gym_today and not other_active:
        return TimeBudget(daily_time_minutes, allocated, notes)

    if has_gym_today:
        if not other_active:
            allocated["GYM"] = min(daily_time_minutes, gym_session_minutes)
            if gym_session_minutes > daily_time_minutes:
                notes.append(
                    f"Gym trimmed from {gym_session_minutes} to {allocated['GYM']} min to fit daily budget."
                )
            return TimeBudget(daily_time_minutes, allocated, notes)

        reserved_other = MIN_SECTION_MINUTES * len(other_active)
        if daily_time_minutes <= reserved_other + MIN_GYM_MINUTES_WHEN_SQUEEZED:
            # Extremely tight day: share evenly without silently dropping any section
            active_count = 1 + len(other_active)
            per_section = max(10, daily_time_minutes // active_count)
            allocated["GYM"] = per_section
            for sec in other_active:
                allocated[sec] = per_section
            notes.append(
                f"Tight {daily_time_minutes} min daily budget split across {active_count} active sections."
            )
            return TimeBudget(daily_time_minutes, allocated, notes)

        max_gym = daily_time_minutes - reserved_other
        allocated["GYM"] = min(gym_session_minutes, max_gym)
        if allocated["GYM"] < gym_session_minutes:
            notes.append(
                f"Gym trimmed from {gym_session_minutes} to {allocated['GYM']} min to preserve time for {', '.join(s.title() for s in other_active)}."
            )

    remaining = max(0, daily_time_minutes - allocated["GYM"])
    if len(other_active) == 1:
        allocated[other_active[0]] = remaining
    elif len(other_active) == 2:
        acad_share = round(remaining * TIME_SPLIT_WEIGHTS["ACADEMICS"])
        acad_share = max(MIN_SECTION_MINUTES, min(remaining - MIN_SECTION_MINUTES, acad_share))
        hobby_share = remaining - acad_share
        allocated["ACADEMICS"] = acad_share
        allocated["HOBBIES"] = hobby_share

    return TimeBudget(daily_time_minutes, allocated, notes)


def _pick_from_topic_library(
    section: str,
    user_id: str,
    selected_items: list[dict[str, Any]],
    library: tuple[TopicQuestConfig, ...],
    custom_angles: tuple[dict[str, str], ...],
    dislikes: set[str],
    local_date: date,
    allocated_minutes: int,
    recent_topic_tags: set[str],
) -> dict[str, Any] | None:
    """Select one concrete, non-repeated quest strictly matching user's picks."""
    if not selected_items or allocated_minutes <= 0:
        return None

    # Strictly filter out disliked items even if passed in
    allowed_items = [
        item for item in selected_items if item.get("key") not in dislikes
    ]
    if not allowed_items:
        return None

    # Rotate which subject/hobby gets focus by day-of-year + user seed
    day_ordinal = local_date.toordinal()
    item_idx = _stable_index(f"{user_id}:{section}:item:{day_ordinal}", len(allowed_items))
    ordered_items = allowed_items[item_idx:] + allowed_items[:item_idx]

    # Try each selected item looking for a non-recent topic (< 7 days)
    fallback_candidate: dict[str, Any] | None = None
    for item in ordered_items:
        key = str(item.get("key", ""))
        label = str(item.get("label", key.replace("_", " ").title()))
        is_custom = bool(item.get("is_custom", False))
        level = str(item.get("current_level") or "beginner")
        goal = str(item.get("goal") or f"make measurable progress in {label}").strip()
        target = str(item.get("target") or "").strip()

        if not is_custom:
            matching_topics = [
                t
                for t in library
                if t.subject_or_hobby == key
                and not (set(t.excluded_tags) & dislikes)
            ]
            fresh_topics = [t for t in matching_topics if t.topic_tag not in recent_topic_tags]
            pool = fresh_topics if fresh_topics else []
            if pool:
                chosen = pool[_stable_index(f"{user_id}:{key}:{day_ordinal}", len(pool))]
                est_min = min(chosen.estimated_minutes, allocated_minutes)
                if est_min < 15:
                    est_min = min(allocated_minutes, max(10, chosen.estimated_minutes))
                xp = max(60, round(chosen.xp_reward * (est_min / max(1, chosen.estimated_minutes))))
                return {
                    "key": chosen.key,
                    "subject_or_hobby": key,
                    "subject_or_hobby_label": label,
                    "topic_tag": chosen.topic_tag,
                    "title": chosen.title,
                    "description": chosen.task,
                    "task": chosen.task,
                    "expected_output": chosen.expected_output,
                    "estimated_minutes": est_min,
                    "done_criteria": chosen.done_criteria,
                    "difficulty_tag": chosen.difficulty_tag,
                    "xp_reward": xp,
                    "target_count": chosen.default_count,
                    "activity_name": chosen.activity_name,
                    "category": "STUDY" if section == "ACADEMICS" else "HOBBY",
                    "target_note": target or None,
                    "is_custom": False,
                }
            if matching_topics and fallback_candidate is None:
                chosen = matching_topics[_stable_index(f"{user_id}:{key}:fb:{day_ordinal}", len(matching_topics))]
                est_min = min(chosen.estimated_minutes, allocated_minutes)
                xp = max(60, round(chosen.xp_reward * (est_min / max(1, chosen.estimated_minutes))))
                fallback_candidate = {
                    "key": chosen.key,
                    "subject_or_hobby": key,
                    "subject_or_hobby_label": label,
                    "topic_tag": chosen.topic_tag,
                    "title": chosen.title,
                    "description": chosen.task,
                    "task": chosen.task,
                    "expected_output": chosen.expected_output,
                    "estimated_minutes": est_min,
                    "done_criteria": chosen.done_criteria,
                    "difficulty_tag": chosen.difficulty_tag,
                    "xp_reward": xp,
                    "target_count": chosen.default_count,
                    "activity_name": chosen.activity_name,
                    "category": "STUDY" if section == "ACADEMICS" else "HOBBY",
                    "target_note": target or None,
                    "is_custom": False,
                }
                continue

        # Custom entry (or curated item without library templates): generate concrete angle
        fresh_angles = [
            ang for ang in custom_angles if f"{key}:{ang['tag']}" not in recent_topic_tags
        ]
        angle_pool = fresh_angles if fresh_angles else list(custom_angles)
        ang = angle_pool[_stable_index(f"{user_id}:{key}:ang:{day_ordinal}", len(angle_pool))]
        est_min = max(15, min(40, allocated_minutes)) if allocated_minutes >= 15 else allocated_minutes
        diff = "EASY" if level == "beginner" else ("MEDIUM" if level == "intermediate" else "HARD")
        base_xp = 85 if section == "HOBBIES" else 100
        xp = max(60, round(base_xp * (est_min / 30)))
        payload = {
            "key": f"custom_{key}_{ang['tag']}",
            "subject_or_hobby": key,
            "subject_or_hobby_label": label,
            "topic_tag": f"{key}:{ang['tag']}",
            "title": ang["title"].format(label=label),
            "description": ang["task"].format(label=label, level=level, goal=goal),
            "task": ang["task"].format(label=label, level=level, goal=goal),
            "expected_output": ang["expected_output"],
            "estimated_minutes": est_min,
            "done_criteria": ang["done_criteria"],
            "difficulty_tag": diff,
            "xp_reward": xp,
            "target_count": 1,
            "activity_name": label,
            "category": "STUDY" if section == "ACADEMICS" else "HOBBY",
            "target_note": target or None,
            "is_custom": is_custom,
        }
        if fresh_angles:
            return payload
        if fallback_candidate is None:
            fallback_candidate = payload

    return fallback_candidate


def pick_academic_quest(
    user_id: str,
    academic_subjects: list[dict[str, Any]],
    dislikes: list[str],
    local_date: date,
    allocated_minutes: int,
    recent_topic_tags: set[str],
) -> dict[str, Any] | None:
    return _pick_from_topic_library(
        section="ACADEMICS",
        user_id=user_id,
        selected_items=academic_subjects,
        library=ACADEMIC_TOPIC_LIBRARY,
        custom_angles=CUSTOM_SUBJECT_ANGLES,
        dislikes=set(dislikes),
        local_date=local_date,
        allocated_minutes=allocated_minutes,
        recent_topic_tags=recent_topic_tags,
    )


def pick_hobby_quest(
    user_id: str,
    hobbies: list[dict[str, Any]],
    dislikes: list[str],
    local_date: date,
    allocated_minutes: int,
    recent_topic_tags: set[str],
) -> dict[str, Any] | None:
    return _pick_from_topic_library(
        section="HOBBIES",
        user_id=user_id,
        selected_items=hobbies,
        library=HOBBY_TOPIC_LIBRARY,
        custom_angles=CUSTOM_HOBBY_ANGLES,
        dislikes=set(dislikes),
        local_date=local_date,
        allocated_minutes=allocated_minutes,
        recent_topic_tags=recent_topic_tags,
    )


def get_eligible_frontier_templates(
    goals: list[str],
    curiosities: list[str],
    dislikes: list[str],
    current_subjects_and_hobbies: set[str],
    practiced_activity_names: set[str],
    excluded_keys: set[str],
) -> list[FrontierQuestConfig]:
    """Return novel Frontier quests linked to goals/curiosities and never disliked."""
    dislike_set = set(dislikes)
    goal_set = set(goals)
    curiosity_set = set(curiosities)
    lowered_activities = {name.lower() for name in practiced_activity_names}

    scored: list[tuple[int, FrontierQuestConfig]] = []
    for fq in FRONTIER_QUEST_LIBRARY:
        if fq.key in excluded_keys:
            continue
        # Strictly exclude dislikes
        if set(fq.excluded_tags) & dislike_set or fq.topic_tag in dislike_set:
            continue
        # Strictly exclude anything user already practices as a hobby/subject or logged before
        if set(fq.novelty_tags) & current_subjects_and_hobbies:
            continue
        if any(
            tag.replace("_", " ") in act_name
            for tag in fq.novelty_tags
            for act_name in lowered_activities
        ):
            continue

        curiosity_hits = len(set(fq.curiosity_tags) & curiosity_set)
        goal_hits = len(set(fq.goal_tags) & goal_set)
        if curiosity_hits == 0 and goal_hits == 0:
            continue

        score = curiosity_hits * 10 + goal_hits * 3
        scored.append((score, fq))

    scored.sort(key=lambda pair: (-pair[0], pair[1].key))
    return [fq for _, fq in scored]


def filter_quest_templates_for_profile(
    templates: list[Any],
    allowed_tags: set[str],
    dislikes: set[str],
) -> list[Any]:
    """Strict filter for DB QuestTemplate rows: never expose untagged or disallowed items."""
    filtered: list[Any] = []
    for tmpl in templates:
        # Must be explicitly tagged for personalization
        if not getattr(tmpl, "section", None):
            continue
        excluded = set(getattr(tmpl, "excluded_tags", None) or [])
        required = set(getattr(tmpl, "required_tags", None) or [])
        if excluded & dislikes:
            continue
        if required and not (required & allowed_tags):
            continue
        filtered.append(tmpl)
    return filtered
