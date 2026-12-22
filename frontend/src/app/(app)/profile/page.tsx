"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  getRankColor,
  getRankGlow,
  getAttributeIcon,
  formatNumber,
} from "@/lib/utils";
import type { PlayerStats, UserAchievement, UserPreferences } from "@/lib/types";

const ATTRIBUTE_COLORS: Record<string, string> = {
  INT: "from-blue-600 to-blue-400",
  STR: "from-red-600 to-red-400",
  DEX: "from-green-600 to-green-400",
  FOCUS: "from-amber-600 to-amber-400",
  CREATIVITY: "from-purple-600 to-purple-400",
  VITALITY: "from-pink-600 to-pink-400",
};

const RANK_DESCRIPTIONS: Record<string, string> = {
  E: "Beginner — Every journey starts somewhere",
  D: "Novice — Building foundations",
  C: "Intermediate — Proving your worth",
  B: "Advanced — Standing above the rest",
  A: "Expert — Among the elite",
  S: "Master — Legendary status",
  SS: "Transcendent — Beyond all limits",
};

export default function ProfilePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [achievements, setAchievements] = useState<UserAchievement[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [s, a, p] = await Promise.all([
          api.getPlayerStats(),
          api.getAchievements(),
          api.getPreferences().catch(() => null),
        ]);
        setStats(s);
        setAchievements(a);
        setPrefs(p);
      } catch (err) {
        console.error("Profile fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading || !stats) {
    return (
      <div className="space-y-6 max-w-4xl">
        <div className="card animate-pulse h-48" />
        <div className="card animate-pulse h-40" />
      </div>
    );
  }

  const maxAttr = Math.max(...Object.values(stats.attributes), 1);

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-black text-white tracking-wide">
        👤 Player Profile
      </h1>

      {/* Character Card */}
      <div
        className={`card-glow shadow-2xl ${getRankGlow(stats.rank)} border-t-2 border-t-current`}
        style={{ borderTopColor: "currentcolor" }}
      >
        <div className="flex flex-col items-center text-center mb-6">
          {/* Rank circle */}
          <div
            className={`w-24 h-24 rounded-full border-3 flex items-center justify-center text-4xl font-black ${getRankColor(stats.rank)} border-current shadow-xl ${getRankGlow(stats.rank)} mb-4`}
          >
            {stats.rank}
          </div>
          <h2 className="text-3xl font-black text-white tracking-wider">
            {stats.username}
          </h2>
          <p className={`text-sm font-semibold ${getRankColor(stats.rank)} mt-1`}>
            {RANK_DESCRIPTIONS[stats.rank] ?? ""}
          </p>
          {stats.promoted_early && (
            <span className="mt-2 text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-3 py-1 font-semibold">
              ⚡ EARLY PROMOTION
            </span>
          )}
        </div>

        {/* Level + XP */}
        <div className="max-w-md mx-auto">
          <div className="flex justify-between text-sm mb-1">
            <span className="font-bold text-white">Level {stats.level}</span>
            <span className="text-gray-400">
              {formatNumber(stats.current_level_xp)} /{" "}
              {formatNumber(stats.xp_for_next_level)}
            </span>
          </div>
          <div className="xp-bar h-4">
            <div
              className="xp-fill"
              style={{ width: `${Math.round(stats.progress_pct * 100)}%` }}
            />
          </div>
          <p className="text-center text-xs text-gray-500 mt-1">
            {formatNumber(stats.total_xp)} Total XP •{" "}
            {Math.round(stats.progress_pct * 100)}% to next level
          </p>
        </div>

        {/* Momentum */}
        <div className="flex justify-center mt-4">
          <div className="bg-gray-800/50 rounded-lg px-4 py-2 flex items-center gap-3 border border-gray-700/50">
            <span className="text-xl">
              {stats.momentum_days >= 7 ? "🔥" : "✨"}
            </span>
            <div>
              <p className="text-sm font-bold text-white">
                {Math.floor(stats.momentum_days)} day momentum
              </p>
              <p className="text-xs text-gray-400">
                {stats.momentum_tier} • ×
                {stats.momentum_multiplier.toFixed(2)} bonus
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Attributes — full display */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-5">
          Character Attributes
        </h2>
        <div className="space-y-4">
          {Object.entries(stats.attributes).map(([attr, value]) => {
            const pct = (value / maxAttr) * 100;
            const gradient = ATTRIBUTE_COLORS[attr] ?? "from-gray-600 to-gray-400";
            return (
              <div key={attr}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{getAttributeIcon(attr)}</span>
                    <span className="font-bold text-gray-200">{attr}</span>
                  </div>
                  <span className="text-lg font-black text-white">
                    {formatNumber(value)}
                  </span>
                </div>
                <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-700`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievements */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          🏆 Achievements ({achievements.length})
        </h2>
        {achievements.length === 0 ? (
          <p className="text-gray-500 text-center py-6">
            No achievements yet. Start logging activities!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {achievements.map((ua) => (
              <div
                key={ua.id}
                className="bg-gray-800/50 border border-gray-700/50 rounded-lg p-3 flex items-center gap-3"
              >
                <span className="text-2xl">{ua.achievement_def.icon}</span>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-200 text-sm">
                    {ua.achievement_def.title}
                  </h3>
                  <p className="text-xs text-gray-400 truncate">
                    {ua.achievement_def.description}
                  </p>
                </div>
                <span className="text-xs text-cyan-400 font-bold flex-shrink-0">
                  +{ua.achievement_def.xp_reward} XP
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preferences & Onboarding */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Quest Preferences & Split
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Timezone: {prefs?.timezone ?? stats.timezone}
              {prefs
                ? ` • Daily budget: ${prefs.daily_time_minutes} min • Gym: ${prefs.gym_experience}`
                : ""}
            </p>
          </div>
          <Link href="/onboarding?edit=1" className="btn-secondary text-sm text-center">
            Edit Preferences / Redo Onboarding
          </Link>
        </div>
        {prefs && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-gray-800/50 border border-gray-700/50 rounded-lg p-3">
              <p className="text-gray-400 font-semibold mb-1">Academics</p>
              <p className="text-gray-200">
                {prefs.academic_subjects.length > 0
                  ? prefs.academic_subjects.map((s) => s.label).join(", ")
                  : "None selected"}
              </p>
            </div>
            <div className="bg-gray-800/50 border border-gray-700/50 rounded-lg p-3">
              <p className="text-gray-400 font-semibold mb-1">Hobbies</p>
              <p className="text-gray-200">
                {prefs.hobbies.length > 0
                  ? prefs.hobbies.map((h) => h.label).join(", ")
                  : "None selected"}
              </p>
            </div>
            <div className="bg-gray-800/50 border border-gray-700/50 rounded-lg p-3">
              <p className="text-gray-400 font-semibold mb-1">Dislikes</p>
              <p className="text-gray-200">
                {prefs.dislikes.length > 0
                  ? prefs.dislikes.join(", ")
                  : "None"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Quote */}
      <div className="card border-blue-900/30 bg-gradient-to-br from-gray-900/80 to-blue-950/30">
        <blockquote className="text-gray-300 italic text-lg leading-relaxed text-center">
          &ldquo;{stats.quote.quote}&rdquo;
        </blockquote>
        <p className="text-sm text-gray-500 mt-2 text-center">
          — {stats.quote.source}
        </p>
      </div>
    </div>
  );
}
