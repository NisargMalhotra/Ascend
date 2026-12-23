"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { api, QuestMatchAmbiguousError } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import AscendIcon, {
  getAchievementIconName,
  getAttributeIconName,
  getRankIconName,
  type AscendIconName,
} from "@/components/ascend-icon";
import AmbientQuote from "@/components/ambient-quote";
import type {
  Category,
  Difficulty,
  ActivityPreviewResponse,
  ActivityLogResult,
  QuestMatchCandidate,
} from "@/lib/types";

const CATEGORIES: {
  key: Category;
  label: string;
  icon: AscendIconName;
  token: string;
}[] = [
  { key: "STUDY", label: "Study", icon: "cat_study", token: "var(--accent)" },
  { key: "FITNESS", label: "Fitness", icon: "cat_fitness", token: "var(--warning)" },
  { key: "HOBBY", label: "Hobby", icon: "cat_hobby", token: "var(--accent2)" },
];

const DIFFICULTIES: {
  key: Difficulty;
  label: string;
  token: string;
}[] = [
  { key: "EASY", label: "Easy", token: "var(--success)" },
  { key: "MEDIUM", label: "Medium", token: "var(--warning)" },
  { key: "HARD", label: "Hard", token: "var(--danger)" },
];

function localDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function AddActivityPage() {
  const [category, setCategory] = useState<Category | null>(null);
  const [activityName, setActivityName] = useState("");
  const [count, setCount] = useState<number>(1);
  const [duration, setDuration] = useState<string>("");
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [activityDate, setActivityDate] = useState(localDateISO);

  const [preview, setPreview] = useState<ActivityPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [result, setResult] = useState<ActivityLogResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [ambiguousMessage, setAmbiguousMessage] = useState("");
  const [ambiguousCandidates, setAmbiguousCandidates] = useState<
    QuestMatchCandidate[]
  >([]);

  const fetchPreview = useCallback(async () => {
    if (!category || count < 1) {
      setPreview(null);
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await api.previewActivity({
        category,
        activity_name: activityName || "preview",
        count,
        duration_minutes: duration ? parseInt(duration, 10) : null,
        difficulty,
      });
      setPreview(data);
    } catch {
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [category, count, duration, difficulty, activityName]);

  useEffect(() => {
    const timer = setTimeout(fetchPreview, 400);
    return () => clearTimeout(timer);
  }, [fetchPreview]);

  const submitActivity = async (opts?: {
    linkQuestId?: string;
    createSeparate?: boolean;
  }) => {
    if (!category || !activityName.trim() || count < 1) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await api.logActivity({
        category,
        activity_name: activityName.trim(),
        count,
        duration_minutes: duration ? parseInt(duration, 10) : null,
        difficulty,
        activity_date: activityDate,
        link_quest_id: opts?.linkQuestId ?? null,
        create_separate: Boolean(opts?.createSeparate),
      });
      setAmbiguousCandidates([]);
      setAmbiguousMessage("");
      setResult(res);
    } catch (err) {
      if (err instanceof QuestMatchAmbiguousError) {
        setAmbiguousMessage(err.message);
        setAmbiguousCandidates(err.candidates);
      } else {
        setAmbiguousCandidates([]);
        setError(err instanceof Error ? err.message : "Failed to log activity");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCategory(null);
    setActivityName("");
    setCount(1);
    setDuration("");
    setDifficulty(null);
    setActivityDate(localDateISO());
    setPreview(null);
    setResult(null);
    setError("");
    setAmbiguousCandidates([]);
    setAmbiguousMessage("");
  };

  // Result Screen
  if (result) {
    const combinedQuestAndActivity =
      result.activity.total_xp_earned + result.quest_bonus_xp;
    return (
      <div className="max-w-2xl space-y-5">
        <div className="ascend-ledger p-6 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-14 h-14 border border-[var(--accent)] bg-[var(--surface2)] text-[var(--accent)]">
            <AscendIcon
              name={
                result.level_up
                  ? "ach_level_10"
                  : result.rank_up
                  ? getRankIconName(result.new_rank)
                  : "ui_check"
              }
              size={28}
            />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[var(--text)]">
            Activity Logged
          </h2>

          <div
            className="border border-[var(--accent)] p-4 space-y-1"
            style={{ backgroundColor: "color-mix(in srgb, var(--accent) 10%, var(--surface))" }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--accent)] font-bold">
              {result.quest_bonus_xp > 0
                ? "Total Activity + Quest Bonus"
                : "Activity XP"}
            </p>
            <p className="font-mono text-4xl font-extrabold text-[var(--text)] tabular-nums">
              +{formatNumber(combinedQuestAndActivity)} XP
            </p>
            {result.quest_bonus_xp > 0 && (
              <p className="font-mono text-xs text-[var(--muted)] tabular-nums">
                Activity: +{formatNumber(result.activity.total_xp_earned)} XP •
                Quest Bonus: +{formatNumber(result.quest_bonus_xp)} XP
              </p>
            )}
          </div>

          {result.quests_completed.length > 0 && (
            <div
              className="border border-[var(--success)] p-3 text-left space-y-1"
              style={{ backgroundColor: "color-mix(in srgb, var(--success) 10%, var(--surface))" }}
            >
              <p className="text-[var(--success)] font-bold text-sm flex items-center gap-1.5">
                <AscendIcon name="nav_quests" size={15} />
                Linked Quest Completed
              </p>
              {result.quests_completed.map((q) => (
                <p key={q} className="text-[var(--text)] text-sm">
                  • {q}
                </p>
              ))}
            </div>
          )}

          {result.daily_bonus_xp > 0 && (
            <div
              className="border border-[var(--success)] p-3 flex items-center justify-between text-sm"
              style={{ backgroundColor: "color-mix(in srgb, var(--success) 10%, var(--surface))" }}
            >
              <span className="text-[var(--success)] font-semibold flex items-center gap-1.5">
                <AscendIcon name="mom_7" size={14} />
                Daily All-Quests Bonus
              </span>
              <span className="font-mono text-[var(--text)] font-extrabold tabular-nums">
                +{formatNumber(result.daily_bonus_xp)} XP
              </span>
            </div>
          )}

          {result.achievements_earned.length > 0 && (
            <div
              className="border border-[var(--warning)] p-3 text-left space-y-1.5"
              style={{ backgroundColor: "color-mix(in srgb, var(--warning) 10%, var(--surface))" }}
            >
              <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--warning)] font-bold">
                <span className="flex items-center gap-1.5">
                  <AscendIcon name="ach_rank_a" size={14} />
                  Achievements Unlocked
                </span>
                <span className="tabular-nums">+{formatNumber(result.achievements_xp)} XP</span>
              </div>
              {result.achievements_earned.map((a) => (
                <div
                  key={a.key}
                  className="flex items-center justify-between text-[var(--text)] text-sm gap-2"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <AscendIcon
                      name={getAchievementIconName(a.icon || a.key)}
                      size={16}
                      className="text-[var(--warning)]"
                    />
                    <span className="truncate">{a.title}</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-[var(--warning)] tabular-nums">
                    +{formatNumber(a.xp_reward)} XP
                  </span>
                </div>
              ))}
            </div>
          )}

          {(result.daily_bonus_xp > 0 || result.achievements_xp > 0) && (
            <div className="flex items-center justify-between text-xs text-[var(--muted)] pt-2 border-t border-[var(--border)]">
              <span>Total added to Today&apos;s XP</span>
              <span className="font-mono font-extrabold text-[var(--text)] tabular-nums">
                +{formatNumber(result.total_xp_gained)} XP
              </span>
            </div>
          )}

          {result.level_up && (
            <div
              className="border border-[var(--warning)] p-3 font-display font-bold text-[var(--warning)] flex items-center justify-center gap-2"
              style={{ backgroundColor: "color-mix(in srgb, var(--warning) 12%, var(--surface))" }}
            >
              <AscendIcon name="ach_level_5" size={16} />
              LEVEL UP → Level {result.new_level}
            </div>
          )}

          {result.rank_up && (
            <div
              className="border border-[var(--accent2)] p-3 font-display font-bold text-[var(--accent2)] flex items-center justify-center gap-2"
              style={{ backgroundColor: "color-mix(in srgb, var(--accent2) 12%, var(--surface))" }}
            >
              <AscendIcon name={getRankIconName(result.new_rank)} size={16} />
              RANK UP → Rank {result.new_rank}
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {Object.entries(result.activity.attribute_gains).map(
              ([attr, gain]) => (
                <span key={attr} className="ascend-chip py-1 px-2.5 text-[var(--text)]">
                  <AscendIcon
                    name={getAttributeIconName(attr)}
                    size={12}
                    className="text-[var(--accent)]"
                  />
                  <span className="text-[var(--success)]">+{gain}</span>
                  <span className="text-[var(--muted)]">{attr}</span>
                </span>
              )
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="ascend-cta-primary flex-1"
          >
            <AscendIcon name="nav_log" size={16} />
            Log Another
          </button>
          <Link href="/" className="ascend-cta-secondary flex-1 text-center">
            ← Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <header className="ascend-panel px-4 py-3 flex items-center gap-2.5">
        <AscendIcon name="nav_log" size={22} className="text-[var(--accent)]" />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--text)] leading-none">
            Log Activity
          </h1>
          <p className="font-mono text-[11px] text-[var(--muted)] mt-1">
            Earn XP &amp; attribute growth directly from real effort.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5 items-start">
        {/* LEFT: Category Picker & Form */}
        <section className="space-y-4 min-w-0">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {CATEGORIES.map((cat) => {
              const selected = category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className="ascend-panel text-center py-4 sm:py-5 px-2 transition-colors cursor-pointer flex flex-col items-center gap-2 border-2"
                  style={{
                    borderColor: selected ? cat.token : "var(--border)",
                    backgroundColor: selected
                      ? `color-mix(in srgb, ${cat.token} 12%, var(--surface))`
                      : "var(--surface-a)",
                  }}
                >
                  <AscendIcon
                    name={cat.icon}
                    size={26}
                    className={selected ? "text-[var(--text)]" : "text-[var(--muted)]"}
                  />
                  <span className="font-display font-bold text-xs sm:text-sm text-[var(--text)]">
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>

          {category ? (
            <div className="ascend-ledger p-4 sm:p-5 space-y-4">
              <div>
                <label htmlFor="act-name" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  What did you do?
                </label>
                <input
                  id="act-name"
                  type="text"
                  value={activityName}
                  onChange={(e) => setActivityName(e.target.value)}
                  className="input-field w-full"
                  placeholder={
                    category === "STUDY"
                      ? "DSA, System Design, Reading..."
                      : category === "FITNESS"
                      ? "Chest + Triceps, Running..."
                      : "Guitar, Drawing, Photography..."
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label htmlFor="act-count" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                    How many?
                  </label>
                  <input
                    id="act-count"
                    type="number"
                    value={count}
                    onChange={(e) =>
                      setCount(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className="input-field w-full font-mono"
                    min={1}
                    placeholder="1"
                  />
                  <p className="text-[11px] text-[var(--muted)] mt-1">
                    problems, sessions, sets...
                  </p>
                </div>
                <div>
                  <label htmlFor="act-dur" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                    Duration (min)
                  </label>
                  <input
                    id="act-dur"
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="input-field w-full font-mono"
                    min={1}
                    placeholder="optional"
                  />
                  <p className="text-[11px] text-[var(--muted)] mt-1">
                    leave blank if N/A
                  </p>
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Difficulty
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((d) => {
                    const isSelected = difficulty === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setDifficulty(isSelected ? null : d.key)}
                        className="min-h-[44px] py-2 text-sm font-bold transition-colors border cursor-pointer"
                        style={{
                          borderColor: isSelected ? d.token : "var(--border)",
                          backgroundColor: isSelected
                            ? `color-mix(in srgb, ${d.token} 14%, var(--surface))`
                            : "var(--surface2)",
                          color: isSelected ? d.token : "var(--muted)",
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="act-date" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  When?
                </label>
                <input
                  id="act-date"
                  type="date"
                  value={activityDate}
                  onChange={(e) => setActivityDate(e.target.value)}
                  className="input-field w-full font-mono"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="border border-[var(--danger)] p-3 text-[var(--danger)] text-sm flex items-center gap-2"
                  style={{ backgroundColor: "color-mix(in srgb, var(--danger) 12%, var(--surface))" }}
                >
                  <AscendIcon name="ui_warning" size={16} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => submitActivity()}
                disabled={submitting || !activityName.trim()}
                className="ascend-cta-primary w-full text-sm sm:text-base"
              >
                <AscendIcon name="ui_check" size={16} />
                {submitting ? "Processing..." : "Log Activity"}
              </button>
            </div>
          ) : (
            <div className="ascend-panel p-6 text-center text-sm text-[var(--muted)]">
              Pick Study, Fitness, or Hobby above to enter session details and see live XP calculation.
            </div>
          )}
        </section>

        {/* RIGHT: Live XP Preview & Rules */}
        <aside className="flex flex-col gap-4 min-w-0">
          <div className="ascend-panel p-4 space-y-3">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)] flex items-center gap-1.5">
              <AscendIcon name="ui_motion" size={13} />
              Live XP Preview
            </p>
            {preview ? (
              <div className="space-y-3">
                <div className="flex items-baseline flex-wrap gap-2">
                  <strong className="font-mono text-3xl font-extrabold text-[var(--accent)] tabular-nums">
                    +{formatNumber(preview.total_xp)} XP
                  </strong>
                  {preview.momentum_multiplier > 1 && (
                    <span className="font-mono text-xs text-[var(--accent2)] font-bold">
                      ×{preview.momentum_multiplier.toFixed(2)} momentum
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(preview.attribute_gains).map(([attr, gain]) => (
                    <span key={attr} className="ascend-chip py-1 px-2 text-[var(--text)]">
                      <AscendIcon
                        name={getAttributeIconName(attr)}
                        size={11}
                        className="text-[var(--accent)]"
                      />
                      <span className="text-[var(--success)]">+{gain}</span>
                      <span className="text-[var(--muted)]">{attr}</span>
                    </span>
                  ))}
                </div>
                {previewLoading && (
                  <p className="font-mono text-[11px] text-[var(--muted)] animate-pulse">
                    Recalculating...
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">
                Select a category to preview calculated XP and attribute gains before saving.
              </p>
            )}
          </div>

          <div className="ascend-panel p-4 space-y-2 text-xs text-[var(--muted)]">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--text)] font-bold">
              Formula &amp; Dedupe
            </p>
            <p>XP = Base (difficulty &amp; type) × Effort × Momentum multiplier.</p>
            <p>
              If this activity matches an open daily quest, you&apos;ll be asked before linking so nothing counts twice.
            </p>
          </div>
        </aside>
      </div>

      <AmbientQuote className="text-lg sm:text-[24px] max-w-[740px] pt-1" />

      {/* QUEST_MATCH_AMBIGUOUS Confirmation Dialog */}
      {ambiguousCandidates.length > 0 && (
        <div
          className="fixed inset-0 z-[100] backdrop-blur-sm flex items-center justify-center p-4"
          style={{ backgroundColor: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Possible Quest Match"
        >
          <div className="ascend-ledger w-full max-w-md p-5 space-y-4">
            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--warning)] font-bold">
                Possible Match
              </p>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] flex items-center gap-2">
                <AscendIcon name="ui_info" size={18} className="text-[var(--warning)]" />
                <span>Matches an Open Quest?</span>
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text)]">
                {ambiguousMessage}
              </p>
              <p className="text-[11px] text-[var(--warning)]">
                Linking counts this session once and awards the quest bonus without double-counting.
              </p>
            </div>

            <div className="space-y-2.5">
              {ambiguousCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="bg-[var(--surface2)] border border-[var(--border)] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text)]">
                        {cand.title}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--muted)]">
                        {cand.section}
                        {cand.estimated_minutes
                          ? ` • ~${cand.estimated_minutes} min`
                          : ""}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[var(--accent)] font-bold flex-shrink-0 tabular-nums">
                      +{formatNumber(cand.xp_reward)} bonus
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitActivity({ linkQuestId: cand.id })}
                    className="ascend-cta-primary w-full text-xs"
                  >
                    Link to &ldquo;{cand.title}&rdquo;
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitActivity({ createSeparate: true })}
                className="ascend-cta-secondary flex-1 text-xs"
              >
                Log Separately (Keep Quest Open)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAmbiguousCandidates([]);
                  setAmbiguousMessage("");
                }}
                className="ascend-cta-ghost text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
