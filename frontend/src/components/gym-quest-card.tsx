"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/utils";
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
      <div className="card border-indigo-700/40 bg-gradient-to-br from-gray-900/90 to-indigo-950/30 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              Scheduled Rest Day
            </span>
            <h2 className="text-xl font-black text-white mt-1">
              🛌 {payload.title || "Recovery & Rest Day"}
            </h2>
            <p className="text-sm text-gray-300 mt-1">
              {payload.description ||
                "Rest days never reduce your momentum. Let your muscles recover and come back fresh."}
            </p>
          </div>
          <span className="text-xs bg-indigo-500/20 text-indigo-200 border border-indigo-500/30 px-2.5 py-1 rounded-full font-semibold flex-shrink-0">
            Momentum Safe
          </span>
        </div>

        {(payload.warm_up?.length || 0) > 0 && (
          <div className="bg-gray-800/50 rounded-lg p-3 space-y-1.5">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Optional Light Recovery
            </p>
            {payload.warm_up?.map((item, i) => (
              <p key={i} className="text-sm text-gray-300">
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
    // Already-saved exercises are locked so UI always matches saved XP on server.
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
      {/* Prominent Injury Guidance Alert when options are limited */}
      {(payload.limited_safe_options || payload.injury_guidance) && (
        <div
          role="alert"
          className="rounded-xl border-2 border-amber-500/70 bg-amber-950/45 p-4 space-y-1.5"
        >
          <p className="text-sm font-black text-amber-300 flex items-center gap-2">
            <span>⚠️</span>
            <span>Limited Safe Options — Adjusted Workout Focus</span>
          </p>
          <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
            {payload.injury_guidance}
          </p>
        </div>
      )}

      {/* Main Gym Card */}
      <div className="card space-y-4 border-l-4 border-l-red-500">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-white">
                🏋️ {payload.title || "Today's Workout"}
              </h2>
              {payload.alternative_focus && (
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Safe Alternative
                </span>
              )}
              {quest.completed && (
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-green-500/20 text-green-300 border border-green-500/40">
                  ✓ Completed
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 mt-1">
              {payload.description}
              {payload.estimated_minutes ? ` • ~${payload.estimated_minutes} min` : ""}
            </p>
            {payload.budget_note && (
              <p className="text-xs text-cyan-300/90 mt-1">{payload.budget_note}</p>
            )}
          </div>

          <div className="sm:text-right flex-shrink-0 bg-gray-800/60 border border-gray-700/60 rounded-lg px-3 py-2">
            <p className="text-base sm:text-lg font-black text-cyan-400 leading-tight">
              {quest.completed
                ? `${formatNumber(quest.total_xp_earned)} XP earned`
                : `~${formatNumber(quest.estimated_total_xp)} XP total`}
            </p>
            <p className="text-[11px] text-gray-400">
              {formatNumber(quest.estimated_activity_xp)} act +{" "}
              {formatNumber(quest.quest_bonus_xp)} bonus
            </p>
            {!quest.completed && quest.total_xp_earned > 0 && (
              <p className="text-[11px] text-emerald-400 mt-0.5">
                Already earned: {formatNumber(quest.total_xp_earned)} XP ({pct}%)
              </p>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                quest.completed
                  ? "bg-green-500"
                  : "bg-gradient-to-r from-red-500 to-amber-400"
              }`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-gray-500">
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
          <div className="bg-gray-800/45 border border-gray-800 rounded-lg p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300 mb-1.5">
              🔥 Warm-Up ({payload.warmup_minutes ?? 5} min)
            </p>
            <ul className="space-y-1 text-xs text-gray-300">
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
                className={`rounded-xl border p-3.5 transition-colors ${
                  isChecked
                    ? "bg-emerald-950/20 border-emerald-600/50"
                    : "bg-gray-800/40 border-gray-700/70"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id={`ex-${quest.id}-${ex.key}`}
                    checked={isChecked}
                    disabled={quest.completed || isSaved || submitting}
                    onChange={() => toggleExercise(ex.key)}
                    title={isSaved ? "Already saved for XP" : undefined}
                    className="mt-1 h-5 w-5 rounded border-gray-600 accent-emerald-500 cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor={`ex-${quest.id}-${ex.key}`}
                        className={`font-bold text-sm sm:text-base text-white ${isSaved || quest.completed ? "cursor-default" : "cursor-pointer"}`}
                      >
                        {idx + 1}. {ex.name}
                      </label>
                      {isSaved && !quest.completed && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold border bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                          Saved
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          ex.is_main_lift
                            ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
                            : "bg-gray-700/50 text-gray-300 border-gray-600/50"
                        }`}
                      >
                        {ex.is_main_lift ? "Main Lift" : "Accessory"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-cyan-300 font-medium">
                      <span>
                        {ex.sets} × {ex.reps}
                      </span>
                      {ex.suggested_weight_kg !== null &&
                        ex.suggested_weight_kg !== undefined && (
                          <span className="text-amber-300">
                            Target: {ex.suggested_weight_kg} kg
                          </span>
                        )}
                      {ex.rest_seconds > 0 && (
                        <span className="text-gray-400">
                          Rest {ex.rest_seconds}s
                        </span>
                      )}
                      <span className="text-gray-400">RIR {ex.target_rir}</span>
                    </div>

                    <p className="text-xs text-gray-300">{ex.effort_guidance}</p>
                    <p className="text-[11px] text-gray-400 italic">
                      {ex.progression_note}
                    </p>

                    <div className="bg-gray-900/60 rounded-lg p-2.5 text-[11px] text-gray-300 space-y-1">
                      <p className="font-semibold text-gray-400">Form cues:</p>
                      {ex.form_cues.map((cue, ci) => (
                        <p key={ci}>• {cue}</p>
                      ))}
                      <p className="pt-1 text-amber-200/90">
                        <span className="font-semibold">Easier substitute:</span>{" "}
                        {ex.easier_substitute}
                      </p>
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => toggleLogPanel(ex.key)}
                        className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
                      >
                        {isOpen ? "▾ Hide set logger" : "▸ Log sets, reps & weight"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="mt-2 bg-gray-950/70 border border-gray-800 rounded-lg p-2.5 space-y-2">
                        <div className="grid grid-cols-12 gap-1.5 text-[10px] uppercase text-gray-500 font-semibold px-0.5">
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
                            <span className="col-span-2 text-xs text-gray-400 font-semibold">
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
                              className="col-span-4 bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-xs text-white"
                            />
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              value={s.reps}
                              onChange={(e) =>
                                updateSetField(ex.key, si, "reps", e.target.value)
                              }
                              className="col-span-3 bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-xs text-white"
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
                              className="col-span-2 bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => removeSetRow(ex.key, si)}
                              disabled={sets.length <= 1}
                              className="col-span-1 text-gray-500 hover:text-red-400 text-xs disabled:opacity-30 cursor-pointer"
                              aria-label="Remove set"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => addSetRow(ex)}
                          className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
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
          <div className="bg-gray-800/45 border border-gray-800 rounded-lg p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300 mb-1.5">
              🧊 Cool-Down ({payload.cooldown_minutes ?? 4} min)
            </p>
            <ul className="space-y-1 text-xs text-gray-300">
              {payload.cool_down?.map((c, i) => (
                <li key={i}>• {c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Safety Note */}
        <p className="text-[11px] text-gray-400 bg-gray-900/70 border border-gray-800 rounded-lg px-3 py-2">
          🛡️ {payload.safety_note || "Stop immediately if you feel sharp pain, dizziness, or unusual discomfort."}
        </p>

        {formError && (
          <div className="bg-red-900/30 border border-red-800 rounded-lg p-2.5 text-xs text-red-300">
            {formError}
          </div>
        )}

        {/* Action Buttons */}
        {!quest.completed && (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={submitPartial}
              disabled={submitting || checked.length === 0}
              className="btn-secondary flex-1 text-sm py-2.5 disabled:opacity-40 cursor-pointer"
            >
              {submitting
                ? "Saving..."
                : `Save Progress (${checked.length}/${exercises.length})`}
            </button>
            <button
              type="button"
              onClick={submitFull}
              disabled={submitting}
              className="btn-primary flex-1 text-sm py-2.5 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? "Saving..." : "✓ Complete Full Workout"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
