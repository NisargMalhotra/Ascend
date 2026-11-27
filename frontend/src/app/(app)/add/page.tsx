"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { getAttributeIcon, formatNumber } from "@/lib/utils";
import type {
  Category,
  Difficulty,
  ActivityPreviewResponse,
  ActivityLogResult,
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

export default function AddActivityPage() {
  const [category, setCategory] = useState<Category | null>(null);
  const [activityName, setActivityName] = useState("");
  const [count, setCount] = useState<number>(1);
  const [duration, setDuration] = useState<string>("");
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [activityDate, setActivityDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const [preview, setPreview] = useState<ActivityPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [result, setResult] = useState<ActivityLogResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Debounced preview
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
        duration_minutes: duration ? parseInt(duration) : null,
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
    const timer = setTimeout(fetchPreview, 500);
    return () => clearTimeout(timer);
  }, [fetchPreview]);

  const handleSubmit = async () => {
    if (!category || !activityName || count < 1) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await api.logActivity({
        category,
        activity_name: activityName,
        count,
        duration_minutes: duration ? parseInt(duration) : null,
        difficulty,
        activity_date: activityDate,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log activity");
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
    setActivityDate(new Date().toISOString().split("T")[0]);
    setPreview(null);
    setResult(null);
    setError("");
  };

  // ═══ Result Screen ═══
  if (result) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="card-glow text-center shadow-xl shadow-cyan-900/20">
          <div className="text-5xl mb-4">
            {result.level_up ? "🎉" : result.rank_up ? "👑" : "⚡"}
          </div>
          <h2 className="text-2xl font-black text-white mb-2">
            Activity Logged!
          </h2>
          <p className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300 mb-4">
            +{formatNumber(result.activity.total_xp_earned)} XP
          </p>

          {result.level_up && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 mb-4">
              <p className="text-amber-300 font-bold text-lg">
                🆙 LEVEL UP! → Level {result.new_level}
              </p>
            </div>
          )}

          {result.rank_up && (
            <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4 mb-4">
              <p className="text-purple-300 font-bold text-lg">
                👑 RANK UP! → Rank {result.new_rank}
              </p>
            </div>
          )}

          {result.achievements_earned.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 mb-4">
              <p className="text-yellow-300 font-bold mb-2">
                🏆 Achievements Unlocked!
              </p>
              {result.achievements_earned.map((a) => (
                <p key={a.key} className="text-yellow-200 text-sm">
                  {a.icon} {a.title} (+{a.xp_reward} XP)
                </p>
              ))}
            </div>
          )}

          {result.quests_completed.length > 0 && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 mb-4">
              <p className="text-green-300 font-bold mb-1">
                📜 Quests Completed!
              </p>
              {result.quests_completed.map((q) => (
                <p key={q} className="text-green-200 text-sm">{q}</p>
              ))}
            </div>
          )}

          {/* Attribute gains */}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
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
          <button onClick={resetForm} className="btn-primary flex-1">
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
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-black text-white tracking-wide">
        ⚔️ Log Activity
      </h1>

      {/* Category Selection */}
      <div className="grid grid-cols-3 gap-3">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => setCategory(cat.key)}
            className={`card text-center py-6 transition-all duration-300 cursor-pointer ${
              category === cat.key
                ? cat.active
                : "opacity-60 hover:opacity-80"
            }`}
          >
            <div className="text-3xl mb-2">{cat.icon}</div>
            <p className="font-semibold text-sm">{cat.label}</p>
          </button>
        ))}
      </div>

      {/* Form fields — appear after category */}
      {category && (
        <div className="card space-y-4 transition-all duration-300">
          {/* Activity Name */}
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
                  ? "Push Day, Running, Leg Day..."
                  : "Guitar, Drawing, Photography..."
              }
            />
          </div>

          {/* Count + Duration row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1.5">
                How many?
              </label>
              <input
                type="number"
                value={count}
                onChange={(e) => setCount(Math.max(1, parseInt(e.target.value) || 1))}
                className="input-field w-full"
                min={1}
                placeholder="1"
              />
              <p className="text-xs text-gray-600 mt-1">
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
              <p className="text-xs text-gray-600 mt-1">leave blank if N/A</p>
            </div>
          </div>

          {/* Difficulty */}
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
                    onClick={() =>
                      setDifficulty(isSelected ? null : d.key)
                    }
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all border ${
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

          {/* Date */}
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

      {/* Preview */}
      {preview && (
        <div className="card border-cyan-900/30 bg-gradient-to-br from-gray-900 to-cyan-950/20 transition-all duration-300">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
            ⚡ Reward Preview
          </h3>
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
                +{formatNumber(preview.total_xp)} XP
              </span>
              {preview.momentum_multiplier > 1 && (
                <span className="ml-2 text-sm text-cyan-400">
                  (×{preview.momentum_multiplier.toFixed(2)} momentum)
                </span>
              )}
            </div>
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

      {/* Error */}
      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Submit */}
      {category && activityName && (
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="btn-primary w-full text-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <span className="animate-pulse">Processing...</span>
          ) : (
            "⚔️ LOG ACTIVITY"
          )}
        </button>
      )}
    </div>
  );
}
