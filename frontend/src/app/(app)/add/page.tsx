"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { api, QuestMatchAmbiguousError } from "@/lib/api";
import { getAttributeIcon, formatNumber } from "@/lib/utils";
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
  icon: string;
  active: string;
}[] = [
  {
    key: "STUDY",
    label: "Study",
    icon: "📚",
    active: "border-blue-500 shadow-lg shadow-blue-500/20 bg-blue-950/30",
  },
  {
    key: "FITNESS",
    label: "Fitness",
    icon: "🏋️",
    active: "border-red-500 shadow-lg shadow-red-500/20 bg-red-950/30",
  },
  {
    key: "HOBBY",
    label: "Hobby",
    icon: "🎸",
    active: "border-purple-500 shadow-lg shadow-purple-500/20 bg-purple-950/30",
  },
];

const DIFFICULTIES: {
  key: Difficulty;
  label: string;
  active: string;
}[] = [
  {
    key: "EASY",
    label: "Easy",
    active: "bg-green-500/20 border-green-500 text-green-300",
  },
  {
    key: "MEDIUM",
    label: "Medium",
    active: "bg-amber-500/20 border-amber-500 text-amber-300",
  },
  {
    key: "HARD",
    label: "Hard",
    active: "bg-red-500/20 border-red-500 text-red-300",
  },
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

  // Ambiguous quest match confirmation dialog state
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

  // ═══ Result Screen ═══
  if (result) {
    const combinedQuestAndActivity =
      result.activity.total_xp_earned + result.quest_bonus_xp;
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="card-glow text-center shadow-xl shadow-cyan-900/20 space-y-4">
          <div>
            <div className="text-5xl mb-2">
              {result.level_up ? "🎉" : result.rank_up ? "👑" : "⚡"}
            </div>
            <h2 className="text-2xl font-black text-white">Activity Logged!</h2>
          </div>

          <div className="bg-cyan-950/40 border border-cyan-700/40 rounded-xl p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-cyan-300/80 font-semibold">
              {result.quest_bonus_xp > 0
                ? "Total Activity + Quest Bonus"
                : "Activity XP"}
            </p>
            <p className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
              +{formatNumber(combinedQuestAndActivity)} XP
            </p>
            {result.quest_bonus_xp > 0 && (
              <p className="text-xs text-gray-400">
                Activity: +{formatNumber(result.activity.total_xp_earned)} XP •
                Quest Bonus: +{formatNumber(result.quest_bonus_xp)} XP
              </p>
            )}
          </div>

          {result.quests_completed.length > 0 && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 text-left">
              <p className="text-green-300 font-bold text-sm mb-1">
                📜 Linked Quest Completed
              </p>
              {result.quests_completed.map((q) => (
                <p key={q} className="text-green-200 text-sm">
                  • {q}
                </p>
              ))}
            </div>
          )}

          {result.daily_bonus_xp > 0 && (
            <div className="bg-emerald-950/40 border border-emerald-600/40 rounded-lg p-3 flex items-center justify-between text-sm">
              <span className="text-emerald-300 font-semibold">
                🔥 Daily All-Quests Bonus
              </span>
              <span className="text-emerald-200 font-black">
                +{formatNumber(result.daily_bonus_xp)} XP
              </span>
            </div>
          )}

          {result.achievements_earned.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-left space-y-1.5">
              <div className="flex items-center justify-between text-yellow-300 font-bold text-sm">
                <span>🏆 Achievements Unlocked</span>
                <span>+{formatNumber(result.achievements_xp)} XP</span>
              </div>
              {result.achievements_earned.map((a) => (
                <div
                  key={a.key}
                  className="flex items-center justify-between text-yellow-100 text-sm"
                >
                  <span>
                    {a.icon} {a.title}
                  </span>
                  <span className="text-xs font-bold text-yellow-300">
                    +{formatNumber(a.xp_reward)} XP
                  </span>
                </div>
              ))}
            </div>
          )}

          {(result.daily_bonus_xp > 0 || result.achievements_xp > 0) && (
            <div className="flex items-center justify-between text-xs text-gray-300 pt-2 border-t border-gray-800">
              <span>Total added to Today&apos;s XP</span>
              <span className="font-black text-white">
                +{formatNumber(result.total_xp_gained)} XP
              </span>
            </div>
          )}

          {result.level_up && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              <p className="text-amber-300 font-bold">
                🆙 LEVEL UP! → Level {result.new_level}
              </p>
            </div>
          )}

          {result.rank_up && (
            <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3">
              <p className="text-purple-300 font-bold">
                👑 RANK UP! → Rank {result.new_rank}
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {Object.entries(result.activity.attribute_gains).map(
              ([attr, gain]) => (
                <span
                  key={attr}
                  className="bg-gray-800 border border-gray-700 rounded-full px-3 py-1 text-sm"
                >
                  {getAttributeIcon(attr)}{" "}
                  <span className="text-green-400">+{gain}</span>{" "}
                  <span className="text-gray-400">{attr}</span>
                </span>
              )
            )}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={resetForm}
            className="btn-primary flex-1 cursor-pointer"
          >
            ⚔️ Log Another
          </button>
          <Link href="/" className="btn-secondary flex-1 text-center">
            ← Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // ═══ Activity Form ═══
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl font-black text-white tracking-wide">
        ⚔️ Log Activity
      </h1>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategory(cat.key)}
            className={`card text-center py-4 sm:py-6 px-2 transition-all duration-300 cursor-pointer ${
              category === cat.key
                ? cat.active
                : "opacity-60 hover:opacity-85"
            }`}
          >
            <div className="text-2xl sm:text-3xl mb-1.5">{cat.icon}</div>
            <p className="font-semibold text-xs sm:text-sm">{cat.label}</p>
          </button>
        ))}
      </div>

      {category && (
        <div className="card space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1.5">
              What did you do?
            </label>
            <input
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
              <label className="block text-sm text-gray-400 mb-1.5">
                How many?
              </label>
              <input
                type="number"
                value={count}
                onChange={(e) =>
                  setCount(Math.max(1, parseInt(e.target.value, 10) || 1))
                }
                className="input-field w-full"
                min={1}
                placeholder="1"
              />
              <p className="text-[11px] text-gray-600 mt-1">
                problems, sessions, sets...
              </p>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1.5">
                Duration (min)
              </label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="input-field w-full"
                min={1}
                placeholder="optional"
              />
              <p className="text-[11px] text-gray-600 mt-1">
                leave blank if N/A
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1.5">
              Difficulty
            </label>
            <div className="flex gap-2">
              {DIFFICULTIES.map((d) => {
                const isSelected = difficulty === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setDifficulty(isSelected ? null : d.key)}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all border cursor-pointer ${
                      isSelected
                        ? d.active
                        : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1.5">When?</label>
            <input
              type="date"
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              className="input-field w-full"
            />
          </div>
        </div>
      )}

      {preview && (
        <div className="card border-cyan-900/30 bg-gradient-to-br from-gray-900 to-cyan-950/20">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">
            ⚡ Activity XP Preview
          </h3>
          <div className="flex items-center flex-wrap gap-2 mb-3">
            <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
              +{formatNumber(preview.total_xp)} XP
            </span>
            {preview.momentum_multiplier > 1 && (
              <span className="text-sm text-cyan-400">
                (×{preview.momentum_multiplier.toFixed(2)} momentum)
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(preview.attribute_gains).map(([attr, gain]) => (
              <span
                key={attr}
                className="bg-gray-800/80 border border-gray-700 rounded-full px-3 py-1 text-sm"
              >
                {getAttributeIcon(attr)}{" "}
                <span className="text-green-400">+{gain}</span>{" "}
                <span className="text-gray-400">{attr}</span>
              </span>
            ))}
          </div>
          {previewLoading && (
            <div className="text-xs text-gray-500 mt-2 animate-pulse">
              Calculating...
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {category && activityName.trim() && (
        <button
          type="button"
          onClick={() => submitActivity()}
          disabled={submitting}
          className="btn-primary w-full text-base sm:text-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {submitting ? (
            <span className="animate-pulse">Processing...</span>
          ) : (
            "⚔️ LOG ACTIVITY"
          )}
        </button>
      )}

      {/* QUEST_MATCH_AMBIGUOUS Confirmation Dialog */}
      {ambiguousCandidates.length > 0 && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Possible Quest Match"
        >
          <div className="card-glow w-full max-w-md space-y-4 border-amber-500/50">
            <div className="space-y-1">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <span>🤔</span>
                <span>Matches an Open Quest?</span>
              </h2>
              <p className="text-xs sm:text-sm text-gray-300">
                {ambiguousMessage}
              </p>
              <p className="text-[11px] text-amber-300/90">
                Linking counts this session once and awards the quest bonus
                without double-counting.
              </p>
            </div>

            <div className="space-y-2.5">
              {ambiguousCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="bg-gray-800/70 border border-gray-700 rounded-lg p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">
                        {cand.title}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {cand.section}
                        {cand.estimated_minutes
                          ? ` • ~${cand.estimated_minutes} min`
                          : ""}
                      </p>
                    </div>
                    <span className="text-xs text-cyan-400 font-bold flex-shrink-0">
                      +{formatNumber(cand.xp_reward)} bonus
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitActivity({ linkQuestId: cand.id })}
                    className="btn-primary w-full text-xs py-2 cursor-pointer disabled:opacity-50"
                  >
                    Link to &ldquo;{cand.title}&rdquo;
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-gray-800">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitActivity({ createSeparate: true })}
                className="btn-secondary flex-1 text-xs py-2.5 cursor-pointer disabled:opacity-50"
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
                className="text-xs text-gray-400 hover:text-gray-200 px-3 py-2 cursor-pointer"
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
