"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { formatNumber } from "@/lib/utils";
import GymQuestCard from "@/components/gym-quest-card";
import FrontierTab from "@/components/frontier-tab";
import QuestCompletionModal from "@/components/xp-toast-modal";
import type {
  ExerciseLogInput,
  FrontierOverviewResponse,
  QuestCompleteResponse,
  QuestSection,
  TodayQuestsResponse,
  UserQuest,
} from "@/lib/types";

const TABS: { key: QuestSection; label: string; icon: string }[] = [
  { key: "GYM", label: "Gym", icon: "🏋️" },
  { key: "ACADEMICS", label: "Academics", icon: "📚" },
  { key: "HOBBIES", label: "Hobbies", icon: "🎸" },
  { key: "FRONTIER", label: "Frontier", icon: "🧭" },
];

const DIFF_STYLES: Record<string, string> = {
  EASY: "bg-green-500/20 text-green-300 border-green-500/30",
  MEDIUM: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  HARD: "bg-red-500/20 text-red-300 border-red-500/30",
};

function TaskQuestCard({
  quest,
  accentClass,
  icon,
  submitting,
  onComplete,
}: {
  quest: UserQuest;
  accentClass: string;
  icon: string;
  submitting: boolean;
  onComplete: (ratio: number) => Promise<void>;
}) {
  const p = quest.payload || {};
  const pct = Math.round((quest.completion_ratio || 0) * 100);
  const diff = p.difficulty_tag || null;

  return (
    <div className={`card border-l-4 ${accentClass} space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-black text-white">
              {icon} {p.title || quest.topic_tag || "Quest"}
            </h2>
            {diff && (
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${DIFF_STYLES[diff] ?? "bg-gray-800 text-gray-300 border-gray-700"}`}
              >
                {diff}
              </span>
            )}
            {quest.completed && (
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-green-500/20 text-green-300 border border-green-500/40">
                ✓ Completed
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400">
            {p.subject_or_hobby_label ? `${p.subject_or_hobby_label} • ` : ""}
            {p.estimated_minutes ? `~${p.estimated_minutes} min` : ""}
            {quest.topic_tag ? ` • ${quest.topic_tag}` : ""}
          </p>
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
              Earned so far: {formatNumber(quest.total_xp_earned)} XP ({pct}%)
            </p>
          )}
        </div>
      </div>

      {/* Detailed concrete task */}
      <div className="space-y-2.5 bg-gray-800/45 border border-gray-800 rounded-xl p-3.5 text-sm">
        <div>
          <p className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
            Task
          </p>
          <p className="text-gray-100 mt-0.5">{p.task || p.description}</p>
        </div>
        {p.expected_output && (
          <div>
            <p className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
              Expected Output
            </p>
            <p className="text-gray-200 mt-0.5">{p.expected_output}</p>
          </div>
        )}
        {p.done_criteria && (
          <div>
            <p className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
              What Counts As Done
            </p>
            <p className="text-emerald-200/90 mt-0.5">{p.done_criteria}</p>
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              quest.completed
                ? "bg-green-500"
                : "bg-gradient-to-r from-blue-600 to-cyan-400"
            }`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
        <p className="text-[11px] text-gray-500">Progress: {pct}%</p>
      </div>

      {!quest.completed && (
        <div className="flex flex-col sm:flex-row gap-2.5">
          {pct < 50 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onComplete(0.5)}
              className="btn-secondary flex-1 text-sm py-2.5 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? "Saving..." : "Log 50% Progress"}
            </button>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => onComplete(1.0)}
            className="btn-primary flex-1 text-sm py-2.5 disabled:opacity-40 cursor-pointer"
          >
            {submitting ? "Saving..." : "✓ Mark Complete"}
          </button>
        </div>
      )}
    </div>
  );
}

function QuestsContent() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("tab")?.toUpperCase() as QuestSection | undefined;
  const initialTab: QuestSection =
    initialParam && TABS.some((t) => t.key === initialParam)
      ? initialParam
      : "GYM";

  const [tab, setTab] = useState<QuestSection>(initialTab);
  const [today, setToday] = useState<TodayQuestsResponse | null>(null);
  const [frontier, setFrontier] = useState<FrontierOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [frontierBusy, setFrontierBusy] = useState<string | null>(null);
  const [popup, setPopup] = useState<QuestCompleteResponse | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [todayData, frontierData] = await Promise.all([
        api.getTodayQuests(),
        api.getFrontierOverview(),
      ]);
      setToday(todayData);
      setFrontier(frontierData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load quests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [todayData, frontierData] = await Promise.all([
          api.getTodayQuests(),
          api.getFrontierOverview(),
        ]);
        if (!active) return;
        setToday(todayData);
        setFrontier(frontierData);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load quests."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCompleteGym = async (
    questId: string,
    payload: {
      completed_exercises: string[];
      completion_ratio?: number;
      sets_data?: ExerciseLogInput[];
    }
  ) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await api.completeQuest(questId, payload);
      setPopup(res);
      await loadAll();
      return res;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save workout progress."
      );
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteTask = async (questId: string, ratio: number) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await api.completeQuest(questId, { completion_ratio: ratio });
      setPopup(res);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete quest."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFrontierAccept = async (frontierKey: string) => {
    setFrontierBusy(`accept:${frontierKey}`);
    setError("");
    try {
      await api.acceptFrontier(frontierKey);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to accept Frontier quest."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const handleFrontierSwap = async (questId: string, newKey: string) => {
    setFrontierBusy(`swap:${questId}:${newKey}`);
    setError("");
    try {
      await api.swapFrontier(questId, newKey);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to swap Frontier quest."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const handleFrontierMilestone = async (questId: string, msIndex: number) => {
    setFrontierBusy(`ms:${questId}:${msIndex}`);
    setError("");
    try {
      const res = await api.completeFrontierMilestone(questId, msIndex);
      setPopup(res);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete milestone."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const sectionQuest = (sec: "GYM" | "ACADEMICS" | "HOBBIES") =>
    today?.quests.find((q) => q.section === sec) ?? null;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black text-white tracking-wide">
            📜 Quests
          </h1>
          {today && (
            <p className="text-xs text-gray-400 mt-0.5">
              {today.local_date} ({today.weekday.toUpperCase()}) •{" "}
              {today.timezone} • Budget:{" "}
              {today.time_budget.total_estimated_minutes} /{" "}
              {today.time_budget.daily_time_minutes} min
            </p>
          )}
        </div>
        {today && (
          <span
            className={`text-xs px-3 py-1 rounded-full border font-semibold self-start sm:self-auto ${
              today.daily_bonus_earned
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                : "bg-gray-800/80 text-gray-300 border-gray-700"
            }`}
          >
            {today.daily_bonus_earned
              ? `✓ Daily Bonus Earned (+${today.daily_bonus_xp} XP)`
              : `Daily All-Clear Bonus: +${today.daily_bonus_xp} XP`}
          </span>
        )}
      </div>

      {/* 4 Section Tabs (scrollable on narrow phones) */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 rounded-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0 ${
              tab === t.key
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25"
                : "bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700"
            }`}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-950/50 border border-red-700 rounded-xl p-3 flex items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="btn-secondary text-xs py-1 px-2.5 flex-shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Time budget notes */}
      {tab !== "FRONTIER" &&
        today &&
        today.time_budget.notes.length > 0 && (
          <div className="bg-gray-900/70 border border-gray-800 rounded-lg px-3 py-2 text-xs text-gray-400 space-y-0.5">
            {today.time_budget.notes.map((n, i) => (
              <p key={i}>ℹ️ {n}</p>
            ))}
          </div>
        )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="card animate-pulse space-y-3">
              <div className="h-5 bg-gray-800 rounded w-1/3" />
              <div className="h-4 bg-gray-800 rounded w-2/3" />
              <div className="h-24 bg-gray-800 rounded" />
            </div>
          ))}
        </div>
      ) : error && !today ? null : tab === "GYM" ? (
        sectionQuest("GYM") ? (
          <GymQuestCard
            key={sectionQuest("GYM")!.id}
            quest={sectionQuest("GYM")!}
            submitting={submitting}
            onSaveProgress={(payload) =>
              handleCompleteGym(sectionQuest("GYM")!.id, payload)
            }
          />
        ) : (
          <div className="card text-center py-10 space-y-2">
            <p className="text-gray-300 font-semibold">
              No gym quest scheduled today
            </p>
            <Link
              href="/onboarding?edit=1"
              className="text-blue-400 text-sm hover:text-blue-300 inline-block"
            >
              Configure your weekly split →
            </Link>
          </div>
        )
      ) : tab === "ACADEMICS" ? (
        sectionQuest("ACADEMICS") ? (
          <TaskQuestCard
            quest={sectionQuest("ACADEMICS")!}
            accentClass="border-l-blue-500"
            icon="📚"
            submitting={submitting}
            onComplete={(ratio) =>
              handleCompleteTask(sectionQuest("ACADEMICS")!.id, ratio)
            }
          />
        ) : (
          <div className="card text-center py-10 space-y-2">
            <p className="text-gray-300 font-semibold">
              No academic subjects active
            </p>
            <p className="text-xs text-gray-500">
              Add subjects in preferences to generate daily academic quests.
            </p>
            <Link
              href="/onboarding?edit=1"
              className="text-blue-400 text-sm hover:text-blue-300 inline-block"
            >
              Edit preferences →
            </Link>
          </div>
        )
      ) : tab === "HOBBIES" ? (
        sectionQuest("HOBBIES") ? (
          <TaskQuestCard
            quest={sectionQuest("HOBBIES")!}
            accentClass="border-l-emerald-500"
            icon="🎸"
            submitting={submitting}
            onComplete={(ratio) =>
              handleCompleteTask(sectionQuest("HOBBIES")!.id, ratio)
            }
          />
        ) : (
          <div className="card text-center py-10 space-y-2">
            <p className="text-gray-300 font-semibold">
              No hobbies configured yet
            </p>
            <p className="text-xs text-gray-500">
              Pick the hobbies you actually practice — unrelated quests will
              never appear.
            </p>
            <Link
              href="/onboarding?edit=1"
              className="text-blue-400 text-sm hover:text-blue-300 inline-block"
            >
              Edit preferences →
            </Link>
          </div>
        )
      ) : frontier ? (
        <FrontierTab
          data={frontier}
          busyKey={frontierBusy}
          onAccept={handleFrontierAccept}
          onSwap={handleFrontierSwap}
          onCompleteMilestone={handleFrontierMilestone}
        />
      ) : (
        <div className="card text-center py-10 text-gray-500 text-sm">
          Unable to load Frontier quests.
        </div>
      )}

      {popup && (
        <QuestCompletionModal result={popup} onClose={() => setPopup(null)} />
      )}
    </div>
  );
}

export default function QuestsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl card animate-pulse h-48" />
      }
    >
      <QuestsContent />
    </Suspense>
  );
}
