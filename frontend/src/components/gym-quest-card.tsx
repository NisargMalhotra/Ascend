"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/utils";
import AscendIcon from "./ascend-icon";
import type {
  ExerciseLogInput,
  ExerciseSetInput,
  GymExercisePayload,
  QuestCompleteResponse,
  UserQuest,
} from "@/lib/types";

interface Props {
  quest: UserQuest;
  submitting: boolean;
  onSaveProgress: (payload: {
    completed_exercises: string[];
    completion_ratio?: number;
    sets_data?: ExerciseLogInput[];
  }) => Promise<QuestCompleteResponse>;
}

interface DraftSet {
  reps: string;
  weight_kg: string;
  rir: string;
}

function buildInitialDrafts(exercises: GymExercisePayload[]): Record<string, DraftSet[]> {
  const out: Record<string, DraftSet[]> = {};
  for (const ex of exercises) {
    out[ex.key] = [
      {
        reps: String(ex.reps_min || 8),
        weight_kg:
          ex.suggested_weight_kg !== null && ex.suggested_weight_kg !== undefined
            ? String(ex.suggested_weight_kg)
            : "",
        rir: String(ex.target_rir ?? 2),
      },
    ];
  }
  return out;
}

export default function GymQuestCard({ quest, submitting, onSaveProgress }: Props) {
  const payload = quest.payload || {};
  const exercises = payload.exercises || [];
  const isRest = Boolean(payload.is_rest_day);

  const [checked, setChecked] = useState<string[]>(
    quest.completed_exercises || []
  );
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [draftSets, setDraftSets] = useState<Record<string, DraftSet[]>>(() =>
    buildInitialDrafts(exercises)
  );
  const [formError, setFormError] = useState("");

  if (isRest) {
    return (
      <div className="ascend-ledger p-5 space-y-4 border-l-4 border-l-[var(--accent2)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent2)] font-bold">
              Scheduled Rest Day
            </p>
            <h2 className="font-display text-xl font-extrabold text-[var(--text)] flex items-center gap-2">
              <AscendIcon name="ui_rest" size={20} className="text-[var(--accent2)]" />
              <span>{payload.title || "Recovery & Rest Day"}</span>
            </h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              {payload.description ||
                "Rest days never reduce your momentum. Let your muscles recover and come back fresh."}
            </p>
          </div>
          <span className="ascend-chip text-[var(--accent2)] border-[var(--accent2)] py-1 px-2.5 self-start">
            <AscendIcon name="ui_shield" size={11} />
            MOMENTUM SAFE
          </span>
        </div>

        {(payload.warm_up?.length || 0) > 0 && (
          <div className="bg-[var(--surface2)] border border-[var(--border)] p-3.5 space-y-1.5">
            <p className="font-mono text-[10px] font-bold text-[var(--accent)] uppercase tracking-[0.12em]">
              Optional Light Recovery
            </p>
            {payload.warm_up?.map((item, i) => (
              <p key={i} className="text-sm text-[var(--text)]">
                • {item}
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  const savedExercises = quest.completed_exercises || [];
  const savedSet = new Set(savedExercises);

  const toggleExercise = (key: string) => {
    if (quest.completed || savedSet.has(key)) return;
    setChecked((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleLogPanel = (key: string) => {
    setExpandedLogs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateSetField = (
    exKey: string,
    idx: number,
    field: keyof DraftSet,
    value: string
  ) => {
    setDraftSets((prev) => {
      const copy = [...(prev[exKey] || [])];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, [exKey]: copy };
    });
  };

  const addSetRow = (ex: GymExercisePayload) => {
    setDraftSets((prev) => {
      const existing = prev[ex.key] || [];
      const last = existing[existing.length - 1];
      return {
        ...prev,
        [ex.key]: [
          ...existing,
          last
            ? { ...last }
            : {
                reps: String(ex.reps_min || 8),
                weight_kg:
                  ex.suggested_weight_kg !== null
                    ? String(ex.suggested_weight_kg)
                    : "",
                rir: String(ex.target_rir ?? 2),
              },
        ],
      };
    });
  };

  const removeSetRow = (exKey: string, idx: number) => {
    setDraftSets((prev) => {
      const existing = prev[exKey] || [];
      if (existing.length <= 1) return prev;
      return { ...prev, [exKey]: existing.filter((_, i) => i !== idx) };
    });
  };

  const collectSetsData = (): ExerciseLogInput[] => {
    const out: ExerciseLogInput[] = [];
    for (const ex of exercises) {
      if (!expandedLogs[ex.key]) continue;
      const rows = draftSets[ex.key] || [];
      const parsed: ExerciseSetInput[] = [];
      for (const r of rows) {
        const reps = parseInt(r.reps, 10);
        if (!Number.isFinite(reps) || reps < 1) continue;
        const wRaw = r.weight_kg.trim();
        const weight = wRaw === "" ? null : Number(wRaw);
        const rirRaw = r.rir.trim();
        const rir = rirRaw === "" ? null : Number(rirRaw);
        parsed.push({
          reps,
          weight_kg: weight !== null && Number.isFinite(weight) && weight >= 0 ? weight : null,
          rir: rir !== null && Number.isFinite(rir) && rir >= 0 && rir <= 10 ? rir : null,
        });
      }
      if (parsed.length > 0) {
        out.push({
          exercise_key: ex.key,
          exercise_name: ex.name,
          sets_data: parsed,
        });
      }
    }
    return out;
  };

  const submitPartial = async () => {
    setFormError("");
    const merged = Array.from(new Set([...savedExercises, ...checked]));
    if (merged.length === 0) {
      setFormError("Tick at least one exercise to save partial progress.");
      return;
    }
    try {
      const res = await onSaveProgress({
        completed_exercises: merged,
        sets_data: collectSetsData(),
      });
      setChecked(res.quest.completed_exercises || merged);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save progress.");
    }
  };

  const submitFull = async () => {
    setFormError("");
    const allKeys = exercises.map((e) => e.key);
    try {
      const res = await onSaveProgress({
        completed_exercises: allKeys,
        completion_ratio: 1.0,
        sets_data: collectSetsData(),
      });
      setChecked(res.quest.completed_exercises || allKeys);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to complete workout.");
    }
  };

  const pct = Math.round((quest.completion_ratio || 0) * 100);
  const selectedRatio =
    exercises.length > 0 ? Math.round((checked.length / exercises.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {(payload.limited_safe_options || payload.injury_guidance) && (
        <div
          role="alert"
          className="border-2 border-[var(--warning)] p-4 space-y-1.5"
          style={{ backgroundColor: "color-mix(in srgb, var(--warning) 12%, var(--surface))" }}
        >
          <p className="text-sm font-extrabold text-[var(--warning)] flex items-center gap-2">
            <AscendIcon name="ui_warning" size={16} />
            <span>Limited Safe Options — Adjusted Workout Focus</span>
          </p>
          <p className="text-xs sm:text-sm text-[var(--text)] leading-relaxed">
            {payload.injury_guidance}
          </p>
        </div>
      )}

      <div className="ascend-ledger p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <AscendIcon name="cat_fitness" size={20} className="text-[var(--accent)]" />
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text)]">
                {payload.title || "Today's Workout"}
              </h2>
              {payload.alternative_focus && (
                <span className="ascend-chip text-[var(--warning)] border-[var(--warning)]">
                  Safe Alternative
                </span>
              )}
              {quest.completed && (
                <span className="ascend-chip text-[var(--success)] border-[var(--success)]">
                  <AscendIcon name="ui_check" size={11} />
                  COMPLETED
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[var(--muted)] mt-1">
              {payload.description}
              {payload.estimated_minutes ? ` • ~${payload.estimated_minutes} min` : ""}
            </p>
            {payload.budget_note && (
              <p className="font-mono text-[11px] text-[var(--accent)] mt-1">{payload.budget_note}</p>
            )}
          </div>

          <div className="sm:text-right flex-shrink-0 bg-[var(--surface2)] border border-[var(--border)] px-3 py-2">
            <p className="font-mono text-base sm:text-lg font-extrabold text-[var(--accent)] leading-tight tabular-nums">
              {quest.completed
                ? `${formatNumber(quest.total_xp_earned)} XP earned`
                : `~${formatNumber(quest.estimated_total_xp)} XP total`}
            </p>
            <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
              {formatNumber(quest.estimated_activity_xp)} act +{" "}
              {formatNumber(quest.quest_bonus_xp)} bonus
            </p>
            {!quest.completed && quest.total_xp_earned > 0 && (
              <p className="font-mono text-[11px] text-[var(--success)] mt-0.5 tabular-nums">
                Already earned: {formatNumber(quest.total_xp_earned)} XP ({pct}%)
              </p>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="ascend-xp-rail">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.min(100, pct)}%`,
                backgroundColor: quest.completed ? "var(--success)" : "var(--accent)",
              }}
            />
          </div>
          <div className="flex justify-between font-mono text-[11px] text-[var(--muted)] tabular-nums">
            <span>Saved progress: {pct}%</span>
            {!quest.completed && (
              <span>
                Ticked: {checked.length}/{exercises.length} ({selectedRatio}%)
              </span>
            )}
          </div>
        </div>

        {/* Warm-up */}
        {(payload.warm_up?.length || 0) > 0 && (
          <div className="bg-[var(--surface2)] border border-[var(--border)] border-l-[3px] border-l-[var(--warning)] p-3">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--warning)] mb-1.5 flex items-center gap-1.5">
              <AscendIcon name="gym_warmup" size={14} />
              Warm-Up ({payload.warmup_minutes ?? 5} min)
            </p>
            <ul className="space-y-1 text-xs text-[var(--text)]">
              {payload.warm_up?.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Exercises List */}
        <div className="space-y-3">
          {exercises.map((ex, idx) => {
            const isSaved = savedSet.has(ex.key);
            const isChecked = isSaved || checked.includes(ex.key);
            const isOpen = Boolean(expandedLogs[ex.key]);
            const sets = draftSets[ex.key] || [];
            return (
              <div
                key={ex.key}
                className="border p-3.5 transition-colors"
                style={{
                  borderColor: isChecked ? "var(--success)" : "var(--border)",
                  backgroundColor: isChecked
                    ? "color-mix(in srgb, var(--success) 8%, var(--surface2))"
                    : "var(--surface2-a)",
                }}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    aria-label={`Mark ${ex.name} done`}
                    disabled={quest.completed || isSaved || submitting}
                    onClick={() => toggleExercise(ex.key)}
                    title={isSaved ? "Already saved for XP" : undefined}
                    className="mt-0.5 w-7 h-7 min-w-[28px] border-2 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      borderColor: isSaved
                        ? "var(--success)"
                        : isChecked
                        ? "var(--accent)"
                        : "var(--border)",
                      backgroundColor: isSaved
                        ? "var(--success)"
                        : isChecked
                        ? "var(--accent)"
                        : "var(--bg)",
                      color: isSaved || isChecked ? "var(--accent-fg)" : "transparent",
                    }}
                  >
                    {isSaved ? (
                      <AscendIcon name="ui_lock" size={14} />
                    ) : isChecked ? (
                      <AscendIcon name="ui_check" size={14} />
                    ) : null}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        onClick={() => {
                          if (!quest.completed && !isSaved && !submitting) {
                            toggleExercise(ex.key);
                          }
                        }}
                        className={`font-display font-bold text-sm sm:text-base text-[var(--text)] ${
                          isSaved || quest.completed ? "cursor-default" : "cursor-pointer"
                        }`}
                      >
                        {idx + 1}. {ex.name}
                      </span>
                      {isSaved && !quest.completed && (
                        <span className="ascend-chip text-[var(--success)] border-[var(--success)]">
                          <AscendIcon name="ui_lock" size={10} />
                          SAVED
                        </span>
                      )}
                      <span
                        className={`ascend-chip ${
                          ex.is_main_lift
                            ? "text-[var(--accent)] border-[var(--accent)]"
                            : ""
                        }`}
                      >
                        {ex.is_main_lift ? "MAIN LIFT" : "ACCESSORY"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs font-semibold tabular-nums">
                      <span className="text-[var(--accent)]">
                        {ex.sets} × {ex.reps}
                      </span>
                      {ex.suggested_weight_kg !== null &&
                        ex.suggested_weight_kg !== undefined && (
                          <span className="text-[var(--warning)]">
                            Target: {ex.suggested_weight_kg} kg
                          </span>
                        )}
                      {ex.rest_seconds > 0 && (
                        <span className="text-[var(--muted)]">
                          Rest {ex.rest_seconds}s
                        </span>
                      )}
                      <span className="text-[var(--muted)]">RIR {ex.target_rir}</span>
                    </div>

                    <p className="text-xs text-[var(--text)]">{ex.effort_guidance}</p>
                    <p className="text-[11px] text-[var(--muted)] italic">
                      {ex.progression_note}
                    </p>

                    <div className="bg-[var(--bg)] border border-[var(--border)] p-2.5 text-[11px] text-[var(--text)] space-y-1">
                      <p className="font-mono uppercase tracking-[0.08em] font-bold text-[var(--muted)]">
                        Form cues
                      </p>
                      {ex.form_cues.map((cue, ci) => (
                        <p key={ci}>• {cue}</p>
                      ))}
                      <p className="pt-1 text-[var(--warning)]">
                        <span className="font-semibold">Easier substitute:</span>{" "}
                        {ex.easier_substitute}
                      </p>
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => toggleLogPanel(ex.key)}
                        className="ascend-cta-secondary min-h-[38px] py-1 px-3 text-xs font-mono"
                      >
                        {isOpen ? "Hide set logger" : "Log sets, reps & weight"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="mt-2 bg-[var(--bg)] border border-[var(--border)] p-3 space-y-2">
                        <div className="grid grid-cols-12 gap-1.5 font-mono text-[10px] uppercase text-[var(--muted)] font-bold px-0.5">
                          <span className="col-span-2">Set</span>
                          <span className="col-span-4">Weight (kg)</span>
                          <span className="col-span-3">Reps</span>
                          <span className="col-span-2">RIR</span>
                          <span className="col-span-1" />
                        </div>
                        {sets.map((s, si) => (
                          <div
                            key={si}
                            className="grid grid-cols-12 gap-1.5 items-center"
                          >
                            <span className="col-span-2 font-mono text-xs text-[var(--muted)] font-semibold">
                              #{si + 1}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min={0}
                              placeholder="BW"
                              value={s.weight_kg}
                              onChange={(e) =>
                                updateSetField(ex.key, si, "weight_kg", e.target.value)
                              }
                              className="col-span-4 input-field min-h-[38px] py-1 px-2 text-xs font-mono"
                            />
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              value={s.reps}
                              onChange={(e) =>
                                updateSetField(ex.key, si, "reps", e.target.value)
                              }
                              className="col-span-3 input-field min-h-[38px] py-1 px-2 text-xs font-mono"
                            />
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min={0}
                              max={10}
                              value={s.rir}
                              onChange={(e) =>
                                updateSetField(ex.key, si, "rir", e.target.value)
                              }
                              className="col-span-2 input-field min-h-[38px] py-1 px-2 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => removeSetRow(ex.key, si)}
                              disabled={sets.length <= 1}
                              className="col-span-1 min-h-[36px] text-[var(--muted)] hover:text-[var(--danger)] text-sm font-bold disabled:opacity-30 cursor-pointer"
                              aria-label="Remove set"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => addSetRow(ex)}
                          className="font-mono text-xs text-[var(--accent)] hover:underline font-semibold cursor-pointer min-h-[34px]"
                        >
                          + Add set
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cool-down */}
        {(payload.cool_down?.length || 0) > 0 && (
          <div className="bg-[var(--surface2)] border border-[var(--border)] border-l-[3px] border-l-[var(--accent)] p-3">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--accent)] mb-1.5 flex items-center gap-1.5">
              <AscendIcon name="gym_cool" size={14} />
              Cool-Down ({payload.cooldown_minutes ?? 4} min)
            </p>
            <ul className="space-y-1 text-xs text-[var(--text)]">
              {payload.cool_down?.map((c, i) => (
                <li key={i}>• {c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Safety Note */}
        <p className="text-[11px] text-[var(--muted)] bg-[var(--bg)] border border-[var(--border)] px-3 py-2 flex items-center gap-2">
          <AscendIcon name="ui_shield" size={14} className="text-[var(--accent)]" />
          <span>
            {payload.safety_note ||
              "Stop immediately if you feel sharp pain, dizziness, or unusual discomfort."}
          </span>
        </p>

        {formError && (
          <div
            role="alert"
            className="border border-[var(--danger)] p-2.5 text-xs text-[var(--danger)] flex items-center gap-2"
            style={{ backgroundColor: "color-mix(in srgb, var(--danger) 12%, var(--surface))" }}
          >
            <AscendIcon name="ui_warning" size={14} />
            <span>{formError}</span>
          </div>
        )}

        {/* Action Buttons */}
        {!quest.completed && (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={submitPartial}
              disabled={submitting || checked.length === 0}
              className="ascend-cta-secondary flex-1 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submitting
                ? "Saving..."
                : `Save Progress (${checked.length}/${exercises.length})`}
            </button>
            <button
              type="button"
              onClick={submitFull}
              disabled={submitting}
              className="ascend-cta-primary flex-1"
            >
              <AscendIcon name="ui_check" size={16} />
              {submitting ? "Saving..." : "Complete Full Workout"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
