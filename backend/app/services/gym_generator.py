"""Rule-based weekday gym workout generator with safety, patterns, and progression.

Pure functions (no DB access):
- Enforces strict equipment & conservative injury filtering.
- Resolves easier substitutes ONLY from EXERCISE_LIBRARY items passing the same
  equipment and injury filters.
- Enforces movement-pattern diversity (e.g., Chest gets press + incline/fly,
  Back gets both a horizontal row and a vertical pull when equipment allows).
- Prefers gym equipment for users who have it; bands/bodyweight are fallbacks.
- Flags limited_safe_options with physiotherapist guidance and safe low-load
  alternatives when too few safe exercises remain for today's split.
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
_EX_BY_KEY: dict[str, ExerciseConfig] = {e.key: e for e in EXERCISE_LIBRARY}

_GYM_GEAR = {"barbell", "dumbbells", "cables", "machines", "kettlebell"}
_MID_GEAR = {"pullup_bar", "cardio_machine", "resistance_bands"}

_SAFE_FALLBACK_KEYS: tuple[str, ...] = (
    "stationary_bike_zone2",
    "brisk_incline_walk",
    "dead_bug",
    "glute_bridge",
    "hamstring_walkout",
)


def _has_equipment(ex: ExerciseConfig, user_equipment: set[str]) -> bool:
    for combo in ex.equipment_options:
        if all(item in user_equipment for item in combo):
            return True
    return False


def _is_injury_safe(ex: ExerciseConfig, injuries: set[str]) -> bool:
    return not any(tag in injuries for tag in ex.contraindications)


def _allowed_difficulty(ex: ExerciseConfig, experience: str) -> bool:
    return _DIFFICULTY_RANK.get(ex.difficulty, 0) <= _DIFFICULTY_RANK.get(experience, 0)


def _equipment_tier(ex: ExerciseConfig, user_equipment: set[str]) -> int:
    """Rank best matching equipment combo so full-gym users get gym gear first."""
    best = 0
    for combo in ex.equipment_options:
        if all(item in user_equipment for item in combo):
            combo_set = set(combo)
            if combo_set & _GYM_GEAR:
                best = max(best, 3)
            elif combo_set & _MID_GEAR:
                best = max(best, 2)
            else:
                best = max(best, 1)
    return best


def _resolve_substitute(
    ex: ExerciseConfig,
    user_equipment: set[str],
    injuries: set[str],
    chosen_keys: set[str],
) -> tuple[str | None, str]:
    """Resolve an easier substitute strictly from safe, equipped library exercises."""
    # Prefer unused safe substitute first, then allow any safe library substitute
    safe_subs: list[ExerciseConfig] = []
    for sub_key in ex.substitute_keys:
        sub = _EX_BY_KEY.get(sub_key)
        if sub is None or sub.key == ex.key:
            continue
        if _has_equipment(sub, user_equipment) and _is_injury_safe(sub, injuries):
            safe_subs.append(sub)

    if safe_subs:
        unused = [s for s in safe_subs if s.key not in chosen_keys]
        best = unused[0] if unused else safe_subs[0]
        return best.key, best.name

    # Search same primary muscle group for a gentle safe fallback if no explicit sub passes
    same_group = [
        cand
        for cand in EXERCISE_LIBRARY
        if cand.primary_group == ex.primary_group
        and cand.key != ex.key
        and _has_equipment(cand, user_equipment)
        and _is_injury_safe(cand, injuries)
    ]
    same_group.sort(key=lambda c: (_DIFFICULTY_RANK.get(c.difficulty, 0), c.key))
    if same_group:
        return same_group[0].key, same_group[0].name

    return None, "No safe substitute in current filter — reduce load/range or skip and focus on pain-free work."


def _stable_rotation_offset(user_id: str, seed_tag: str, week_num: int, pool_size: int) -> int:
    if pool_size <= 0:
        return 0
    digest = hashlib.sha256(f"{user_id}:{seed_tag}".encode("utf-8")).hexdigest()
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

    ONLY increases weight or reps when logged sets support it (every working set
    met or exceeded reps_max AND recorded RIR >= target_rir). If nothing was
    logged, holds the base prescription without inflating load or reps.
    """
    min_rir = float(GYM_VOLUME_RULES[experience]["min_rir"])
    target_rir = max(min_rir, exercise.target_rir)
    rep_unit = (
        "seconds"
        if exercise.progression_type == "duration" and exercise.primary_group != "cardio"
        else ("minutes" if exercise.primary_group == "cardio" else "reps")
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


def _pick_pattern_diverse_exercises(
    pool: list[ExerciseConfig],
    user_equipment: set[str],
    user_id: str,
    seed_tag: str,
    week_num: int,
    count: int,
    required_patterns: tuple[str, ...],
    already_used_patterns: set[str],
    prefers_gym_gear: bool,
) -> list[ExerciseConfig]:
    """Pick up to `count` exercises prioritizing equipment tier + distinct movement patterns."""
    if not pool or count <= 0:
        return []

    def _sort_key(ex: ExerciseConfig) -> tuple[int, str]:
        tier = _equipment_tier(ex, user_equipment) if prefers_gym_gear else 0
        return (-tier, ex.key)

    chosen: list[ExerciseConfig] = []
    chosen_keys: set[str] = set()
    used_patterns = set(already_used_patterns)

    # 1. Satisfy explicit required movement patterns first (e.g., row + vertical_pull on back day)
    for pat in required_patterns:
        if len(chosen) >= count:
            break
        pat_candidates = sorted(
            [e for e in pool if e.movement_pattern == pat and e.key not in chosen_keys],
            key=_sort_key,
        )
        if not pat_candidates:
            continue
        # Only rotate inside highest matching equipment tier for full-gym users
        top_tier = _equipment_tier(pat_candidates[0], user_equipment) if prefers_gym_gear else 0
        tier_pool = [
            e for e in pat_candidates
            if (not prefers_gym_gear) or (_equipment_tier(e, user_equipment) == top_tier)
        ]
        pick = tier_pool[_stable_rotation_offset(user_id, f"{seed_tag}:req:{pat}", week_num, len(tier_pool))]
        chosen.append(pick)
        chosen_keys.add(pick.key)
        used_patterns.add(pick.movement_pattern)

    # 2. Fill remaining slots prioritizing uncovered movement patterns, preferring gym gear
    while len(chosen) < count:
        remaining = [e for e in pool if e.key not in chosen_keys]
        if not remaining:
            break
        fresh_pattern = [e for e in remaining if e.movement_pattern not in used_patterns]
        step_pool = fresh_pattern if fresh_pattern else remaining
        step_pool.sort(key=_sort_key)

        top_tier = _equipment_tier(step_pool[0], user_equipment) if prefers_gym_gear else 0
        # Keep top tier when it covers options; if single item, try rotating next distinct pattern across weeks
        same_tier = [
            e for e in step_pool
            if (not prefers_gym_gear) or (_equipment_tier(e, user_equipment) == top_tier)
        ]
        # Group by pattern so distinct patterns rotate cleanly before repeating
        if fresh_pattern and len({e.movement_pattern for e in same_tier}) > 1:
            distinct_pats = sorted({e.movement_pattern for e in same_tier})
            pat = distinct_pats[_stable_rotation_offset(user_id, f"{seed_tag}:pat:{len(chosen)}", week_num, len(distinct_pats))]
            pat_tier_pool = sorted([e for e in same_tier if e.movement_pattern == pat], key=lambda e: e.key)
            pick = pat_tier_pool[_stable_rotation_offset(user_id, f"{seed_tag}:{pat}", week_num, len(pat_tier_pool))]
        else:
            pick = same_tier[_stable_rotation_offset(user_id, f"{seed_tag}:acc:{len(chosen)}", week_num, len(same_tier))]

        chosen.append(pick)
        chosen_keys.add(pick.key)
        used_patterns.add(pick.movement_pattern)

    return chosen


def _required_patterns_for_group(split_key: str, group: str) -> tuple[str, ...]:
    if group == "chest" and split_key in ("chest_triceps", "push", "upper_body"):
        return ("incline_press", "chest_fly")
    if group == "back" and split_key in ("back_biceps", "pull", "upper_body"):
        return ("horizontal_row", "vertical_pull", "rear_delt_pull")
    if group == "legs":
        return ("knee_dominant", "hip_hinge", "knee_flexion")
    if group == "shoulders":
        return ("lateral_raise", "rear_delt")
    return ()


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
    prefers_gym_gear = bool(user_equipment & _GYM_GEAR)
    candidates = [
        ex
        for ex in EXERCISE_LIBRARY
        if ex.primary_group == group
        and ex.key not in already_chosen
        and _has_equipment(ex, user_equipment)
        and _is_injury_safe(ex, injuries)
        and _allowed_difficulty(ex, experience)
    ]

    # Do NOT bypass injury filter ever! Only relax difficulty if empty.
    if not candidates:
        candidates = [
            ex
            for ex in EXERCISE_LIBRARY
            if ex.primary_group == group
            and ex.key not in already_chosen
            and _has_equipment(ex, user_equipment)
            and _is_injury_safe(ex, injuries)
        ]

    if not candidates:
        return [], []

    def _main_sort_key(ex: ExerciseConfig) -> tuple[int, str]:
        tier = _equipment_tier(ex, user_equipment) if prefers_gym_gear else 0
        # On back day, prefer a horizontal_row as stable main lift first so vertical_pull rotates cleanly into slot 2
        row_boost = -1 if (group == "back" and ex.movement_pattern == "horizontal_row") else 0
        press_boost = -1 if (group == "chest" and ex.movement_pattern == "horizontal_press") else 0
        return (-tier, row_boost + press_boost, ex.key)

    mains = sorted([ex for ex in candidates if ex.is_main_lift], key=_main_sort_key)
    chosen_mains: list[ExerciseConfig] = []
    used_patterns: set[str] = set()
    for ex in mains:
        if len(chosen_mains) >= want_main:
            break
        if ex.movement_pattern not in used_patterns or not chosen_mains:
            chosen_mains.append(ex)
            used_patterns.add(ex.movement_pattern)

    used_keys = {e.key for e in chosen_mains}
    acc_pool = [ex for ex in candidates if ex.key not in used_keys]

    # Remove patterns already covered by main lifts from required_patterns
    req_all = _required_patterns_for_group(split_key, group)
    req_remaining = tuple(p for p in req_all if p not in used_patterns)

    need_acc = want_acc + max(0, want_main - len(chosen_mains))
    chosen_accs = _pick_pattern_diverse_exercises(
        pool=acc_pool,
        user_equipment=user_equipment,
        user_id=user_id,
        seed_tag=f"{split_key}:{group}",
        week_num=week_num,
        count=need_acc,
        required_patterns=req_remaining,
        already_used_patterns=used_patterns,
        prefers_gym_gear=prefers_gym_gear,
    )
    return chosen_mains, chosen_accs


def _estimate_exercise_minutes(ex: ExerciseConfig, sets: int) -> int:
    return max(3, round(ex.estimated_minutes_per_set * sets))


def _serialize_exercise(
    ex: ExerciseConfig,
    sets: int,
    exp: str,
    recent_logs: dict[str, list[dict[str, Any]]],
    user_equipment: set[str],
    injuries: set[str],
    chosen_keys: set[str],
    is_main_slot: bool,
) -> dict[str, Any]:
    prog = compute_progression(ex, sets, exp, recent_logs.get(ex.key))
    sub_key, sub_name = _resolve_substitute(ex, user_equipment, injuries, chosen_keys)
    return {
        "key": ex.key,
        "name": ex.name,
        "primary_group": ex.primary_group,
        "muscle_groups": list(ex.muscle_groups),
        "movement_pattern": ex.movement_pattern,
        "is_main_lift": is_main_slot,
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
        "easier_substitute_key": sub_key,
        "easier_substitute": sub_name,
        "progression_note": prog["progression_note"],
        "estimated_minutes": _estimate_exercise_minutes(ex, sets),
    }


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
    """Build today's structured Gym quest (or safe recovery alternative / rest day)."""
    day_key = weekday_key(local_date)
    split_key = weekly_split.get(day_key, "rest")
    split_label = _SPLIT_LABELS.get(split_key, split_key.replace("_", " ").title())
    exp = experience if experience in GYM_VOLUME_RULES else "beginner"
    rules = GYM_VOLUME_RULES[exp]
    recent_logs = recent_logs_by_exercise or {}

    if split_key == "rest":
        return {
            "is_rest_day": True,
            "limited_safe_options": False,
            "injury_guidance": None,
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

    user_eq = set(equipment) | {"bodyweight"}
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
    main_slot_keys: set[str] = set()
    chosen_keys: set[str] = set()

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
        for ex in mains:
            selected.append(ex)
            main_slot_keys.add(ex.key)
            chosen_keys.add(ex.key)
        for ex in accs:
            selected.append(ex)
            chosen_keys.add(ex.key)

    max_total = max_mains + max_accs
    selected = selected[:max_total]

    # Check if conservative injury/equipment filters left too few safe options
    limited_safe_options = len(selected) < 2
    injury_guidance: str | None = None
    alternative_focus = False
    warm_up = list(WARMUP_PRESETS.get(split_key, WARMUP_PRESETS["full_body"]))
    cool_down = list(COOLDOWN_PRESETS.get(split_key, COOLDOWN_PRESETS["full_body"]))

    if limited_safe_options:
        inj_str = ", ".join(sorted(injury_set)) if injury_set else "current equipment"
        injury_guidance = (
            f"Only {len(selected)} safe {split_label} option(s) passed your injury/equipment filter ({inj_str}). "
            "Rather than prescribing risky movements, consider switching today to a pain-free focus "
            "(such as easy Zone-2 walking, stationary cycling, or gentle floor core/posterior-chain work) "
            "or consulting a physiotherapist for individualized clearance."
        )
        # Provide safe non-aggravating alternatives (passing the exact same filters!)
        safe_alts = [
            _EX_BY_KEY[k]
            for k in _SAFE_FALLBACK_KEYS
            if k in _EX_BY_KEY
            and k not in chosen_keys
            and _has_equipment(_EX_BY_KEY[k], user_eq)
            and _is_injury_safe(_EX_BY_KEY[k], injury_set)
        ]
        if safe_alts:
            alternative_focus = True
            for alt in safe_alts[:2]:
                if len(selected) < 3:
                    selected.append(alt)
                    chosen_keys.add(alt.key)
            warm_up = [
                "2–3 min easy relaxed walking or gentle breathing",
                "Only move joints that are completely pain-free",
            ]
            cool_down = [
                "3 min relaxed walking",
                "5 slow nasal breaths — note any soreness",
            ]

    exercise_plans: list[tuple[ExerciseConfig, int]] = []
    for ex in selected:
        if ex.primary_group == "cardio" and ex.base_sets == 1:
            sets = 1
        else:
            sets = max(min_sets, min(max_sets, ex.base_sets + sets_delta))
            if gym_goal == "strength" and ex.is_main_lift and exp != "beginner":
                sets = min(max_sets, sets)
        exercise_plans.append((ex, sets))

    available_work_min = max(10, allocated_minutes - warmup_min - cooldown_min)

    def _total_work_minutes(plans: list[tuple[ExerciseConfig, int]]) -> int:
        return sum(_estimate_exercise_minutes(ex, s) for ex, s in plans)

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
        if len(exercise_plans) > 2:
            drop_idx = next(
                (i for i in range(len(exercise_plans) - 1, -1, -1) if not exercise_plans[i][0].is_main_lift),
                len(exercise_plans) - 1,
            )
            exercise_plans.pop(drop_idx)
            continue
        break

    final_keys = {ex.key for ex, _ in exercise_plans}
    exercises_payload = [
        _serialize_exercise(ex, sets, exp, recent_logs, user_eq, injury_set, final_keys, ex.key in main_slot_keys)
        for ex, sets in exercise_plans
    ]

    total_est = warmup_min + cooldown_min + sum(e["estimated_minutes"] for e in exercises_payload)
    final_budget_note = budget_note
    if total_est > allocated_minutes and not final_budget_note:
        final_budget_note = f"Compact session ({total_est} min) kept safe exercises for {split_label}."

    xp_reward = int(GYM_QUEST_BONUS_XP.get(exp, 90))
    if limited_safe_options:
        xp_reward = max(60, round(xp_reward * 0.75))
    diff_tag = "EASY" if (exp == "beginner" or limited_safe_options) else ("MEDIUM" if exp == "intermediate" else "HARD")

    title_suffix = f"{split_label} (Safe Alternative Focus)" if limited_safe_options else split_label
    desc = (
        f"Limited safe {split_label} options — switched to pain-free alternatives."
        if limited_safe_options
        else f"{len(exercises_payload)} exercises ({exp} volume, {gym_goal.replace('_', ' ')} focus)."
    )

    return {
        "is_rest_day": False,
        "limited_safe_options": limited_safe_options,
        "alternative_focus": alternative_focus,
        "injury_guidance": injury_guidance,
        "split_key": split_key,
        "split_label": split_label,
        "weekday": day_key,
        "title": f"{local_date.strftime('%A')}: {title_suffix}",
        "description": desc,
        "estimated_minutes": total_est,
        "warmup_minutes": warmup_min,
        "cooldown_minutes": cooldown_min,
        "xp_reward": xp_reward,
        "difficulty_tag": diff_tag,
        "activity_name": (
            f"Pain-Free Recovery & Alternative ({split_label})"
            if limited_safe_options
            else f"{split_label} Workout"
        ),
        "warm_up": warm_up,
        "exercises": exercises_payload,
        "cool_down": cool_down,
        "safety_note": GYM_INJURY_SAFETY_NOTE,
        "budget_note": final_budget_note,
        "topic_tag": f"gym:{split_key}:w{week_num}",
        "task": (
            f"Too few safe {split_label} exercises matched your injury/equipment settings. "
            "Complete the pain-free alternatives below or rest and consult a physiotherapist."
            if limited_safe_options
            else f"Complete today's {split_label} session ({len(exercises_payload)} exercises) with controlled form."
        ),
        "expected_output": "Completed exercises marked (or sets/reps/weight logged for progression).",
        "done_criteria": "Finish warm-up, planned working sets at target RIR, and cool-down. Partial completion awards proportional XP.",
    }
