"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
  getRankColor,
  getRankGlow,
  getCategoryIcon,
  getAttributeIcon,
  formatNumber,
} from "@/lib/utils";
import type { PlayerStats, UserQuest } from "@/lib/types";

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

export default function DashboardPage() {
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [quests, setQuests] = useState<UserQuest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [playerStats, activeQuests] = await Promise.all([
          api.getPlayerStats(),
          api.getActiveQuests().catch(() => []),
        ]);
        setStats(playerStats);
        setQuests(activeQuests);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading || !stats) {
    return (
      <div className="space-y-6">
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

  const maxAttr = Math.max(...Object.values(stats.attributes), 1);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Player Banner */}
      <div className={`card-glow shadow-xl ${getRankGlow(stats.rank)}`}>
        <div className="flex flex-col md:flex-row md:items-center gap-6">
          {/* Rank Badge */}
          <div
            className={`w-20 h-20 rounded-full border-2 flex items-center justify-center text-3xl font-black ${getRankColor(stats.rank)} border-current shadow-lg ${getRankGlow(stats.rank)}`}
          >
            {stats.rank}
          </div>

          {/* Info */}
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <h2 className="text-2xl md:text-3xl font-black text-white tracking-wide">
                {stats.username}
              </h2>
              {stats.promoted_early && (
                <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-2.5 py-0.5 font-semibold">
                  ⚡ EARLY PROMOTION
                </span>
              )}
            </div>
            <p className="text-gray-400 text-sm mb-3">
              Level {stats.level} •{" "}
              <span className={getRankColor(stats.rank)}>
                Rank {stats.rank}
              </span>{" "}
              • {formatNumber(stats.total_xp)} Total XP
            </p>

            {/* XP Progress Bar */}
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

          {/* Momentum */}
          <div className="text-center md:text-right">
            <div className="text-3xl mb-1">
              {stats.momentum_days >= 7 ? "🔥" : stats.momentum_days >= 3 ? "✨" : "💫"}
            </div>
            <p className="text-lg font-bold text-white">
              {Math.floor(stats.momentum_days)} days
            </p>
            <p className="text-xs text-gray-400">{stats.momentum_tier}</p>
            <p className="text-sm font-semibold text-cyan-400">
              ×{stats.momentum_multiplier.toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Today's XP + Attributes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Today's XP */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Today&apos;s Progress
          </h3>
          <div className="flex items-end gap-3 mb-3">
            <span className="text-4xl font-black text-white">
              {formatNumber(stats.today_xp)}
            </span>
            <span className="text-gray-500 text-sm mb-1">
              / {DAILY_XP_GOAL} XP
            </span>
          </div>
          <div className="xp-bar h-2">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-emerald-400 rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, (stats.today_xp / DAILY_XP_GOAL) * 100)}%`,
              }}
            />
          </div>
          <Link
            href="/add"
            className="btn-primary w-full mt-5 text-center block"
          >
            ⚔️ Log Activity
          </Link>
        </div>

        {/* Attributes */}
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
                    <span className="text-gray-500">
                      {formatNumber(value)}
                    </span>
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

      {/* Active Quests + Quote */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Active Quests */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Active Quests
            </h3>
            <Link
              href="/quests"
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              View All →
            </Link>
          </div>
          {quests.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-gray-500 text-sm">No active quests</p>
              <Link
                href="/quests"
                className="text-blue-400 text-sm hover:text-blue-300 mt-1 inline-block"
              >
                Accept a quest →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {quests.slice(0, 4).map((quest) => (
                <div
                  key={quest.id}
                  className={`bg-gray-800/50 rounded-lg p-3 border ${
                    quest.completed
                      ? "border-green-700/50"
                      : "border-gray-700/50"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">
                        {getCategoryIcon(quest.template.category)}
                      </span>
                      <span className="text-sm font-medium text-gray-200 truncate">
                        {quest.template.title}
                      </span>
                    </div>
                    <span className="text-xs text-cyan-400 font-semibold">
                      +{quest.template.xp_reward} XP
                    </span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        quest.completed
                          ? "bg-green-500"
                          : "bg-gradient-to-r from-blue-600 to-cyan-400"
                      }`}
                      style={{
                        width: `${Math.min(100, (quest.progress / quest.target) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {quest.progress}/{quest.target}{" "}
                    {quest.completed && (
                      <span className="text-green-400 ml-1">✓ Complete</span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Motivational Quote */}
        <div className="card border-blue-900/30 bg-gradient-to-br from-gray-900/80 to-blue-950/30">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            💬 Words of Power
          </h3>
          <blockquote className="text-gray-300 italic text-lg leading-relaxed">
            &ldquo;{stats.quote.quote}&rdquo;
          </blockquote>
          <p className="text-sm text-gray-500 mt-3">
            — {stats.quote.source}
          </p>
        </div>
      </div>
    </div>
  );
}
