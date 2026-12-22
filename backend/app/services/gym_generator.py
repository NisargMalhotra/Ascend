"""Rule-based weekday gym workout generator with progressive overload.

Pure functions (no DB access): reads exercise library & volume rules from
app/game_config.py so workouts are deterministic, safe, injury-aware, and
testable in isolation.
"""

from __future__ import annotations

import hashlib
import math
from datetime import date
from typing import Any

from app.game_config import (
    COOLDOWN_PRESETS,
    EXERCISE_LIBRARY,
    ExerciseConfig,
    GYM_INJURY_SAFETY_NOTE,
    GYM_QUEST_BONUS_XP,
    GYM_VOLUME_RULES,
    SPLIT_MUSCLE_GROUPS,
    SPLIT_OPTIONS,
    WARMUP_PRESETS,
)
from app.services.timezone_utils import weekday_key

_SPLIT_LABELS: dict[str, str] = {opt["key"]: opt["label"] for opt in SPLIT_OPTIONS}
_DIFFICULTY_RANK: dict[str, int] = {"beginner": 0, "intermediate": 1, "advanced": 2}


def _has_equipment(ex: ExerciseConfig, user_equipment: set[str]) -> bool:
    for combo in ex.equipment_options:
        if all(item in user_equipment for item in combo):
            return True
    return False


def _is_injury_safe(ex: ExerciseConfig, injuries: set[str]) -> bool:
    return not any(tag in injuries for tag in ex.contraindications)


def _allowed_difficulty(ex: ExerciseConfig, experience: str) -> bool:
    return _DIFFICULTY_RANK.get(ex.difficulty, 0) <= _DIFFICULTY_RANK.get(experience, 0)


def _stable_rotation_offset(user_id: str, split_key: str, week_num: int, pool_size: int) -> int:
    if pool_size <= 0:
        return 0
    digest = hashlib.sha256(f"{user_id}:{split_key}".encode("utf-8")).hexdigest()
    seed = int(digest[:8], 16)
    return (seed + week_num) % pool_size


def _effort_guidance(target_rir: float, experience: str, custom_note: str = "") -> str:
    if custom_note:
        return custom_note
    safe_rir = max(2.0, target_rir) if experience == "beginner" else target_rir
    if experience == "beginner":
        return (
            f"Moderate controlled effort (~{safe_rir:.0f}–{safe_rir + 1:.0f} reps in reserve). "
            "Never go to failure or attempt max-effort lifts."
        )
    rpe = max(5.0, min(9.0, 10.0 - safe_rir))
    return f"Stop with ~{safe_rir:g} reps in reserve (~RPE {rpe:g}/10). Maintain crisp form."


def compute_progression(
    exercise: ExerciseConfig,
    sets: int,
    experience: str,
    last_log_sets: list[dict[str, Any]] | None,
) -> dict[str, Any]:
    """Compute prescribed reps/weight/RIR from the most recent logged sets.

    Rule: ONLY increase weight or reps when logged sets support it (every set
    met or exceeded reps_max AND recorded RIR >= target_rir, or no RIR recorded
    with all reps cleanly hit? Conservative choice: require explicit logged
    sets meeting reps_max and safe RIR >= target_rir to bump). If nothing was
    logged, hold the base prescription without inflating load or reps.
    """
    min_rir = float(GYM_VOLUME_RULES[experience]["min_rir"])
    target_rir = max(min_rir, exercise.target_rir)
    rep_unit = "seconds" if exercise.progression_type == "duration" and exercise.primary_group != "cardio" else (
        "minutes" if exercise.primary_group == "cardio" else "reps"
    )

    base_reps_label = f"{exercise.reps_min}–{exercise.reps_max} {rep_unit}"
    if not last_log_sets:
        return {
            "sets": sets,
            "reps": base_reps_label,
            "reps_min": exercise.reps_min,
            "reps_max": exercise.reps_max,
            "rep_unit": rep_unit,
            "target_rir": target_rir,
            "suggested_weight_kg": None,
            "progression_note": "No previous log — start comfortably and hold until logged sets support an increase.",
        }

    logged_reps = [int(s.get("reps") or 0) for s in last_log_sets if isinstance(s, dict)]
    logged_weights = [
        float(s["weight_kg"])
        for s in last_log_sets
        if isinstance(s, dict) and s.get("weight_kg") is not None
    ]
    logged_rirs = [
        float(s["rir"])
        for s in last_log_sets
        if isinstance(s, dict) and s.get("rir") is not None
    ]

    if not logged_reps:
        return {
            "sets": sets,
            "reps": base_reps_label,
            "reps_min": exercise.reps_min,
            "reps_max": exercise.reps_max,
            "rep_unit": rep_unit,
            "target_rir": target_rir,
            "suggested_weight_kg": None,
            "progression_note": "No valid sets logged — holding base prescription.",
        }

    prev_weight = max(logged_weights) if logged_weights else None
    all_hit_top = len(logged_reps) >= sets and all(r >= exercise.reps_max for r in logged_reps[:sets])
    rir_safe = all(r >= target_rir for r in logged_rirs) if logged_rirs else False

    if exercise.progression_type == "weight_and_reps" and prev_weight is not None and exercise.weight_increment_kg > 0:
        if all_hit_top and rir_safe:
            next_weight = round(prev_weight + exercise.weight_increment_kg, 2)
            return {
                "sets": sets,
                "reps": base_reps_label,
                "reps_min": exercise.reps_min,
                "reps_max": exercise.reps_max,
                "rep_unit": rep_unit,
                "target_rir": target_rir,
                "suggested_weight_kg": next_weight,
                "progression_note": f"Last session hit {exercise.reps_max}+ {rep_unit} at safe RIR — bump +{exercise.weight_increment_kg:g} kg.",
            }
        prev_avg_reps = max(exercise.reps_min, min(exercise.reps_max, math.floor(sum(logged_reps) / len(logged_reps))))
        return {
            "sets": sets,
            "reps": f"{prev_avg_reps}–{exercise.reps_max} {rep_unit}",
            "reps_min": prev_avg_reps,
            "reps_max": exercise.reps_max,
            "rep_unit": rep_unit,
            "target_rir": target_rir,
            "suggested_weight_kg": prev_weight,
            "progression_note": f"Holding {prev_weight:g} kg until all {sets} sets hit {exercise.reps_max} {rep_unit} with ≥{target_rir:g} RIR.",
        }

    # Reps-only or duration progression (or weighted lift logged with no weight)
    if all_hit_top and rir_safe:
        bump = 5 if exercise.progression_type == "duration" and exercise.primary_group != "cardio" else 1
        new_min = exercise.reps_min + bump
        new_max = exercise.reps_max + bump
        return {
            "sets": sets,
            "reps": f"{new_min}–{new_max} {rep_unit}",
            "reps_min": new_min,
            "reps_max": new_max,
            "rep_unit": rep_unit,
            "target_rir": target_rir,
            "suggested_weight_kg": prev_weight,
            "progression_note": f"Last session topped out cleanly — add +{bump} {rep_unit}.",
        }

    return {
        "sets": sets,
        "reps": base_reps_label,
        "reps_min": exercise.reps_min,
        "reps_max": exercise.reps_max,
        "rep_unit": rep_unit,
        "target_rir": target_rir,
        "suggested_weight_kg": prev_weight,
        "progression_note": "Holding previous target until all sets are logged cleanly at top of range with safe RIR.",
    }


def _select_exercises_for_group(
    group: str,
    user_id: str,
    split_key: str,
    week_num: int,
    user_equipment: set[str],
    injuries: set[str],
    experience: str,
    want_main: int,
    want_acc: int,
    already_chosen: set[str],
) -> tuple[list[ExerciseConfig], list[ExerciseConfig]]:
    candidates = [
        ex
        for ex in EXERCISE_LIBRARY
        if ex.primary_group == group
        and ex.key not in already_chosen
        and _has_equipment(ex, user_equipment)
        and _is_injury_safe(ex, injuries)
        and _allowed_difficulty(ex, experience)
    ]

    # Stable fallback: if strict difficulty removed everything, allow lower/safe bodyweight alternatives
    if not candidates:
        candidates = [
            ex
            for ex in EXERCISE_LIBRARY
            if ex.primary_group == group
            and ex.key not in already_chosen
            and _has_equipment(ex, user_equipment)
            and _is_injury_safe(ex, injuries)
        ]

    # Deterministic order for main lifts so progression stays stable week-to-week
    mains = sorted([ex for ex in candidates if ex.is_main_lift], key=lambda e: e.key)
    accs = sorted([ex for ex in candidates if not ex.is_main_lift], key=lambda e: e.key)

    chosen_mains = mains[:want_main]
    # If not enough main lifts, borrow an accessory into main slot only if needed
    remaining_acc_pool = accs
    if len(chosen_mains) < want_main and remaining_acc_pool:
        needed = want_main - len(chosen_mains)
        chosen_mains.extend(remaining_acc_pool[:needed])
        remaining_acc_pool = remaining_acc_pool[needed:]

    chosen_accs: list[ExerciseConfig] = []
    if want_acc > 0 and remaining_acc_pool:
        offset = _stable_rotation_offset(user_id, f"{split_key}:{group}", week_num, len(remaining_acc_pool))
        rotated = remaining_acc_pool[offset:] + remaining_acc_pool[:offset]
        chosen_accs = rotated[:want_acc]

    return chosen_mains, chosen_accs


def _estimate_exercise_minutes(ex: ExerciseConfig, sets: int) -> int:
    return max(3, round(ex.estimated_minutes_per_set * sets))


def generate_gym_quest(
    user_id: str,
    weekly_split: dict[str, str],
    local_date: date,
    experience: str,
    gym_goal: str,
    equipment: list[str],
    injuries: list[str],
    allocated_minutes: int,
    recent_logs_by_exercise: dict[str, list[dict[str, Any]]] | None = None,
    budget_note: str | None = None,
) -> dict[str, Any]:
    """Build today's structured Gym quest (or Rest & Recovery payload)."""
    day_key = weekday_key(local_date)
    split_key = weekly_split.get(day_key, "rest")
    split_label = _SPLIT_LABELS.get(split_key, split_key.replace("_", " ").title())
    exp = experience if experience in GYM_VOLUME_RULES else "beginner"
    rules = GYM_VOLUME_RULES[exp]
    recent_logs = recent_logs_by_exercise or {}

    if split_key == "rest":
        return {
            "is_rest_day": True,
            "split_key": "rest",
            "split_label": "Rest / Recovery",
            "weekday": day_key,
            "title": "Rest & Recovery Day",
            "description": "Scheduled recovery day — momentum is protected. Optional light mobility or walking only.",
            "estimated_minutes": 0,
            "xp_reward": 0,
            "difficulty_tag": "EASY",
            "activity_name": "Recovery Mobility",
            "warm_up": list(WARMUP_PRESETS["rest"]),
            "exercises": [],
            "cool_down": list(COOLDOWN_PRESETS["rest"]),
            "safety_note": GYM_INJURY_SAFETY_NOTE,
            "budget_note": budget_note,
            "topic_tag": "gym:rest",
            "task": "Rest, hydrate, sleep well, and optionally take a relaxed 10–15 min walk.",
            "expected_output": "No required workout output — momentum stays safe.",
            "done_criteria": "Rest day respected (no penalty if left unlogged).",
        }

    user_eq = set(equipment) | {"bodyweight"}  # Bodyweight exercises are always available
    injury_set = set(injuries)
    groups = SPLIT_MUSCLE_GROUPS.get(split_key, ("chest", "back"))
    week_num = local_date.isocalendar().week

    max_mains = int(rules["max_main_lifts"])
    max_accs = int(rules["max_accessories"])
    sets_delta = int(rules["sets_delta"])
    min_sets = int(rules["min_sets"])
    max_sets = int(rules["max_sets"])
    warmup_min = int(rules["warmup_minutes"])
    cooldown_min = int(rules["cooldown_minutes"])

    selected: list[ExerciseConfig] = []
    chosen_keys: set[str] = set()

    # Distribute mains and accessories cleanly across split muscle groups
    for idx, grp in enumerate(groups):
        if split_key == "cardio_mobility":
            want_m = 1 if grp == "cardio" else 0
            want_a = 1 if grp == "cardio" else 2
        elif len(groups) == 1:
            want_m = max_mains
            want_a = max_accs
        else:
            want_m = 1 if idx < max_mains else 0
            want_a = 2 if idx == 0 else max(1, max_accs - 2)
            if len(groups) >= 3:
                want_a = 1

        mains, accs = _select_exercises_for_group(
            group=grp,
            user_id=user_id,
            split_key=split_key,
            week_num=week_num,
            user_equipment=user_eq,
            injuries=injury_set,
            experience=exp,
            want_main=want_m,
            want_acc=want_a,
            already_chosen=chosen_keys,
        )
        for ex in mains + accs:
            selected.append(ex)
            chosen_keys.add(ex.key)

    # Cap total exercise count conservatively
    max_total = max_mains + max_accs
    selected = selected[:max_total]

    # Compute set counts respecting beginner conservative caps
    exercise_plans: list[tuple[ExerciseConfig, int]] = []
    for ex in selected:
        if ex.primary_group == "cardio" and ex.base_sets == 1:
            sets = 1
        else:
            sets = max(min_sets, min(max_sets, ex.base_sets + sets_delta))
            if gym_goal == "strength" and ex.is_main_lift and exp != "beginner":
                sets = min(max_sets, sets)
        exercise_plans.append((ex, sets))

    # Trim exercises/sets so warm-up + working sets + cool-down fit allocated_minutes
    available_work_min = max(10, allocated_minutes - warmup_min - cooldown_min)

    def _total_work_minutes(plans: list[tuple[ExerciseConfig, int]]) -> int:
        return sum(_estimate_exercise_minutes(ex, s) for ex, s in plans)

    # First shave extra accessory sets down to min_sets (never below 2 except 1-set cardio)
    while _total_work_minutes(exercise_plans) > available_work_min:
        trimmed = False
        for i in range(len(exercise_plans) - 1, -1, -1):
            ex, s = exercise_plans[i]
            floor_s = 1 if (ex.primary_group == "cardio" and ex.base_sets == 1) else min_sets
            if not ex.is_main_lift and s > floor_s:
                exercise_plans[i] = (ex, s - 1)
                trimmed = True
                break
        if trimmed:
            continue
        # Next drop trailing accessory exercises (keeping at least 2 exercises when available)
        if len(exercise_plans) > 2:
            drop_idx = next(
                (i for i in range(len(exercise_plans) - 1, -1, -1) if not exercise_plans[i][0].is_main_lift),
                len(exercise_plans) - 1,
            )
            exercise_plans.pop(drop_idx)
            continue
        break

    exercises_payload: list[dict[str, Any]] = []
    for ex, sets in exercise_plans:
        prog = compute_progression(ex, sets, exp, recent_logs.get(ex.key))
        exercises_payload.append(
            {
                "key": ex.key,
                "name": ex.name,
                "primary_group": ex.primary_group,
                "muscle_groups": list(ex.muscle_groups),
                "is_main_lift": ex.is_main_lift,
                "sets": prog["sets"],
                "reps": prog["reps"],
                "reps_min": prog["reps_min"],
                "reps_max": prog["reps_max"],
                "rep_unit": prog["rep_unit"],
                "rest_seconds": ex.rest_seconds,
                "target_rir": prog["target_rir"],
                "suggested_weight_kg": prog["suggested_weight_kg"],
                "effort_guidance": _effort_guidance(prog["target_rir"], exp, ex.effort_note),
                "form_cues": list(ex.form_cues),
                "easier_substitute": ex.easier_substitute,
                "progression_note": prog["progression_note"],
                "estimated_minutes": _estimate_exercise_minutes(ex, sets),
            }
        )

    total_est = warmup_min + cooldown_min + sum(e["estimated_minutes"] for e in exercises_payload)
    # Clamp reported duration to at least warm-up+work and note if tight
    final_budget_note = budget_note
    if total_est > allocated_minutes and not final_budget_note:
        final_budget_note = f"Compact session ({total_est} min) kept minimum safe exercises for {split_label}."

    xp_reward = int(GYM_QUEST_BONUS_XP.get(exp, 90))
    diff_tag = "EASY" if exp == "beginner" else ("MEDIUM" if exp == "intermediate" else "HARD")

    return {
        "is_rest_day": False,
        "split_key": split_key,
        "split_label": split_label,
        "weekday": day_key,
        "title": f"{local_date.strftime('%A')}: {split_label}",
        "description": f"{len(exercises_payload)} exercises ({exp} volume, {gym_goal.replace('_', ' ')} focus).",
        "estimated_minutes": total_est,
        "warmup_minutes": warmup_min,
        "cooldown_minutes": cooldown_min,
        "xp_reward": xp_reward,
        "difficulty_tag": diff_tag,
        "activity_name": f"{split_label} Workout",
        "warm_up": list(WARMUP_PRESETS.get(split_key, WARMUP_PRESETS["full_body"])),
        "exercises": exercises_payload,
        "cool_down": list(COOLDOWN_PRESETS.get(split_key, COOLDOWN_PRESETS["full_body"])),
        "safety_note": GYM_INJURY_SAFETY_NOTE,
        "budget_note": final_budget_note,
        "topic_tag": f"gym:{split_key}:w{week_num}",
        "task": f"Complete today's {split_label} session ({len(exercises_payload)} exercises) with controlled form.",
        "expected_output": "Completed exercises marked (or sets/reps/weight logged for progression).",
        "done_criteria": "Finish warm-up, planned working sets at target RIR, and cool-down. Partial completion awards proportional XP.",
    }
