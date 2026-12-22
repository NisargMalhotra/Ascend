"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
  getRankColor,
  getRankGlow,
  getCategoryIcon,
  getAttributeIcon,
  formatNumber,
} from "@/lib/utils";
import type { PlayerStats, TodayQuestsResponse, UserQuest } from "@/lib/types";

const ATTRIBUTE_COLORS: Record<string, string> = {
  INT: "bg-blue-500",
  STR: "bg-red-500",
  DEX: "bg-green-500",
  FOCUS: "bg-amber-500",
  CREATIVITY: "bg-purple-500",
  VITALITY: "bg-pink-500",
};

const DAILY_XP_GOAL = 600;

function SkeletonCard() {
  return (
    <div className="card animate-pulse">
      <div className="h-4 bg-gray-800 rounded w-1/3 mb-4" />
      <div className="h-8 bg-gray-800 rounded w-2/3 mb-2" />
      <div className="h-3 bg-gray-800 rounded w-full" />
    </div>
  );
}

function questCategory(quest: UserQuest): string {
  return (
    quest.payload?.category ||
    quest.template?.category ||
    (quest.section === "GYM"
      ? "FITNESS"
      : quest.section === "HOBBIES"
      ? "HOBBY"
      : "STUDY")
  );
}

function questTitle(quest: UserQuest): string {
  return (
    quest.payload?.title ||
    quest.template?.title ||
    quest.topic_tag ||
    "Daily Quest"
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [today, setToday] = useState<TodayQuestsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [playerStats, todayData] = await Promise.all([
        api.getPlayerStats(),
        api.getTodayQuests(),
      ]);
      setStats(playerStats);
      setToday(todayData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [playerStats, todayData] = await Promise.all([
          api.getPlayerStats(),
          api.getTodayQuests(),
        ]);
        if (!active) return;
        setStats(playerStats);
        setToday(todayData);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl">
        <SkeletonCard />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="max-w-lg mx-auto card text-center space-y-3 mt-8">
        <p className="text-red-300 text-sm">
          {error || "Unable to load player stats."}
        </p>
        <button onClick={fetchData} className="btn-primary cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  const quests = today?.quests ?? [];
  const maxAttr = Math.max(...Object.values(stats.attributes), 1);

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Player Banner */}
      <div className={`card-glow shadow-xl ${getRankGlow(stats.rank)}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-4">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex items-center justify-center text-2xl sm:text-3xl font-black flex-shrink-0 ${getRankColor(stats.rank)} border-current shadow-lg ${getRankGlow(stats.rank)}`}
            >
              {stats.rank}
            </div>
            <div className="sm:hidden flex-1 min-w-0">
              <h2 className="text-xl font-black text-white truncate">
                {stats.username}
              </h2>
              <p className="text-gray-400 text-xs">
                Lv.{stats.level} •{" "}
                <span className={getRankColor(stats.rank)}>
                  Rank {stats.rank}
                </span>
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="hidden sm:flex items-center gap-3 mb-1 flex-wrap">
              <h2 className="text-2xl md:text-3xl font-black text-white tracking-wide">
                {stats.username}
              </h2>
              {stats.promoted_early && (
                <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-2.5 py-0.5 font-semibold">
                  ⚡ EARLY PROMOTION
                </span>
              )}
            </div>
            <p className="text-gray-400 text-xs sm:text-sm mb-2.5">
              Level {stats.level} •{" "}
              <span className={getRankColor(stats.rank)}>
                Rank {stats.rank}
              </span>{" "}
              • {formatNumber(stats.total_xp)} Total XP
              {stats.promoted_early && (
                <span className="sm:hidden ml-2 text-amber-300 font-semibold">
                  ⚡ Early Promo
                </span>
              )}
            </p>

            <div className="xp-bar">
              <div
                className="xp-fill"
                style={{ width: `${Math.round(stats.progress_pct * 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {formatNumber(stats.current_level_xp)} /{" "}
              {formatNumber(stats.xp_for_next_level)} XP to Level{" "}
              {stats.level + 1}
            </p>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between border-t border-gray-800 pt-3 sm:pt-0 sm:border-t-0 gap-1">
            <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0.5">
              <span className="text-2xl sm:text-3xl">
                {stats.momentum_days >= 7
                  ? "🔥"
                  : stats.momentum_days >= 3
                  ? "✨"
                  : "💫"}
              </span>
              <p className="text-base sm:text-lg font-bold text-white">
                {Math.floor(stats.momentum_days)} days
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">{stats.momentum_tier}</p>
              <p className="text-sm font-semibold text-cyan-400">
                ×{stats.momentum_multiplier.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Today's XP + Attributes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Today&apos;s XP
            </h3>
            {today && (
              <span className="text-xs text-gray-500">{today.local_date}</span>
            )}
          </div>
          <div className="flex items-end gap-2 mb-1">
            <span className="text-4xl font-black text-white">
              {formatNumber(stats.today_xp)}
            </span>
            <span className="text-gray-500 text-sm mb-1">
              / {DAILY_XP_GOAL} XP
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mb-3">
            Includes activities, quest bonuses, daily bonus &amp; achievements
          </p>
          <div className="xp-bar h-2">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-emerald-400 rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, (stats.today_xp / DAILY_XP_GOAL) * 100)}%`,
              }}
            />
          </div>
          <div className="flex gap-2.5 mt-5">
            <Link href="/quests" className="btn-primary flex-1 text-center text-sm py-2.5">
              📜 Start Quest
            </Link>
            <Link href="/add" className="btn-secondary flex-1 text-center text-sm py-2.5">
              ➕ Log Activity
            </Link>
          </div>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Attributes
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(stats.attributes).map(([attr, value]) => (
              <div key={attr} className="flex items-center gap-2">
                <span className="text-lg">{getAttributeIcon(attr)}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-gray-300 font-medium">{attr}</span>
                    <span className="text-gray-500">{formatNumber(value)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${ATTRIBUTE_COLORS[attr] ?? "bg-gray-500"}`}
                      style={{ width: `${(value / maxAttr) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Today's Quests + Quote */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                Today&apos;s Quests
              </h3>
              {today && (
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Daily bonus:{" "}
                  {today.daily_bonus_earned ? (
                    <span className="text-emerald-400 font-semibold">
                      +{today.daily_bonus_xp} XP earned
                    </span>
                  ) : (
                    <span>+{today.daily_bonus_xp} XP on full clear</span>
                  )}
                </p>
              )}
            </div>
            <Link
              href="/quests"
              className="text-xs text-blue-400 hover:text-blue-300 flex-shrink-0"
            >
              Open Quests →
            </Link>
          </div>
          {quests.length === 0 ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-gray-500 text-sm">
                No personalized quests generated for today.
              </p>
              <Link
                href="/onboarding?edit=1"
                className="text-blue-400 text-sm hover:text-blue-300 inline-block"
              >
                Review preferences →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {quests.map((quest) => {
                const isRest = Boolean(quest.payload?.is_rest_day);
                const pct = isRest
                  ? 100
                  : Math.round((quest.completion_ratio || 0) * 100);
                const sectionTab = quest.section
                  ? `/quests?tab=${quest.section}`
                  : "/quests";
                return (
                  <Link
                    key={quest.id}
                    href={sectionTab}
                    className={`block bg-gray-800/50 rounded-lg p-3 border transition-colors hover:border-cyan-500/40 ${
                      isRest
                        ? "border-indigo-700/40"
                        : quest.completed
                        ? "border-green-700/50"
                        : "border-gray-700/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm flex-shrink-0">
                          {isRest ? "🛌" : getCategoryIcon(questCategory(quest))}
                        </span>
                        <span className="text-sm font-medium text-gray-200 truncate">
                          {questTitle(quest)}
                        </span>
                      </div>
                      {isRest ? (
                        <span className="text-xs text-indigo-300 font-semibold flex-shrink-0">
                          Rest Day
                        </span>
                      ) : (
                        <div className="text-right flex-shrink-0">
                          <span className="text-xs text-cyan-400 font-bold">
                            {quest.completed
                              ? `${formatNumber(quest.total_xp_earned)} XP`
                              : `~${formatNumber(quest.estimated_total_xp)} XP`}
                          </span>
                          <p className="text-[10px] text-gray-500">
                            {formatNumber(quest.estimated_activity_xp)} act +{" "}
                            {formatNumber(quest.quest_bonus_xp)} bonus
                          </p>
                        </div>
                      )}
                    </div>
                    {!isRest && (
                      <>
                        <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              quest.completed
                                ? "bg-green-500"
                                : "bg-gradient-to-r from-blue-600 to-cyan-400"
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {quest.completed ? (
                            <span className="text-green-400">✓ Complete</span>
                          ) : pct > 0 ? (
                            <span>{pct}% complete</span>
                          ) : (
                            <span>
                              {quest.payload?.estimated_minutes
                                ? `~${quest.payload.estimated_minutes} min`
                                : "Ready"}
                            </span>
                          )}
                        </p>
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="card border-blue-900/30 bg-gradient-to-br from-gray-900/80 to-blue-950/30 flex flex-col justify-center">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
            💬 Words of Power
          </h3>
          <blockquote className="text-gray-300 italic text-base sm:text-lg leading-relaxed">
            &ldquo;{stats.quote.quote}&rdquo;
          </blockquote>
          <p className="text-sm text-gray-500 mt-3">— {stats.quote.source}</p>
        </div>
      </div>
    </div>
  );
}
