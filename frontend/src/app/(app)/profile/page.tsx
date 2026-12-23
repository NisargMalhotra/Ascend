"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import ThemePicker from "@/components/theme-picker";
import RankCrest from "@/components/rank-crest";
import AscendIcon, {
  getAchievementIconName,
  getAttributeIconName,
  getMomentumIconName,
} from "@/components/ascend-icon";
import AmbientQuote from "@/components/ambient-quote";
import { formatNumber } from "@/lib/utils";
import type {
  PlayerStats,
  UserAchievement,
  UserPreferences,
} from "@/lib/types";

const RANK_DESCRIPTIONS: Record<string, string> = {
  E: "Beginner — Every journey starts somewhere",
  D: "Novice — Building foundations",
  C: "Intermediate — Proving your worth",
  B: "Advanced — Standing above the rest",
  A: "Expert — Among the elite",
  S: "Master — Legendary status",
  SS: "Transcendent — Beyond all limits",
};

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export default function ProfilePage() {
  const { logout } = useAuth();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [achievements, setAchievements] = useState<UserAchievement[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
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
      setError(err instanceof Error ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [s, a, p] = await Promise.all([
          api.getPlayerStats(),
          api.getAchievements(),
          api.getPreferences().catch(() => null),
        ]);
        if (!active) return;
        setStats(s);
        setAchievements(a);
        setPrefs(p);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load profile."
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
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5">
        <div className="ascend-panel animate-pulse h-64" />
        <div className="ascend-panel animate-pulse h-64" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="max-w-md mx-auto ascend-ledger p-6 text-center space-y-3 mt-8">
        <p className="text-[var(--danger)] text-sm flex items-center justify-center gap-2">
          <AscendIcon name="ui_warning" size={16} />
          <span>{error || "Unable to load profile."}</span>
        </p>
        <button type="button" onClick={loadData} className="ascend-cta-primary">
          Retry
        </button>
      </div>
    );
  }

  const maxAttr = Math.max(...Object.values(stats.attributes), 1);

  return (
    <div className="w-full space-y-5">
      <header className="ascend-panel px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AscendIcon name="nav_profile" size={22} className="text-[var(--accent)]" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-[var(--text)] leading-none">
              Player Profile
            </h1>
            <p className="font-mono text-[11px] text-[var(--muted)] mt-1 truncate">
              {stats.username} • {achievements.length} achievements •{" "}
              {Math.floor(stats.momentum_days)}d momentum
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="md:hidden ascend-cta-secondary min-h-[40px] text-xs px-3 text-[var(--danger)]"
        >
          Logout
        </button>
      </header>

      {/* Option B 2-column: Preferences / Theme / Achievements LEFT, Character Card / Attributes RIGHT */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(268px,1fr)] gap-5 items-start">
        <section className="space-y-5 min-w-0">
          {/* Appearance & Motion */}
          <div className="ascend-ledger p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em] flex items-center gap-1.5">
                <AscendIcon name="ui_theme" size={14} />
                Appearance &amp; Living Background
              </h2>
              <p className="text-xs text-[var(--muted)] mt-1">
                Switch between all 7 themes instantly or pause background animations anytime.
              </p>
            </div>
            <ThemePicker compact showMotionSwitch />
          </div>

          {/* Preferences & Onboarding */}
          <div className="ascend-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                  Quest Preferences &amp; Weekly Split
                </h2>
                <p className="font-mono text-[11px] text-[var(--muted)] mt-1">
                  Timezone: {prefs?.timezone ?? stats.timezone}
                  {prefs
                    ? ` • Budget: ${prefs.daily_time_minutes} min • Gym: ${prefs.gym_experience} (${prefs.gym_goal.replace("_", " ")})`
                    : ""}
                </p>
              </div>
              <Link href="/onboarding?edit=1" className="ascend-cta-primary text-xs">
                Edit Preferences
              </Link>
            </div>

            {prefs && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Academics
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.academic_subjects.length > 0
                        ? prefs.academic_subjects
                            .map((s) => `${s.label} (${s.current_level})`)
                            .join(", ")
                        : "None selected"}
                    </p>
                  </div>
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Hobbies
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.hobbies.length > 0
                        ? prefs.hobbies
                            .map((h) => `${h.label} (${h.current_level})`)
                            .join(", ")
                        : "None selected"}
                    </p>
                  </div>
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Equipment &amp; Injuries
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.equipment.join(", ") || "bodyweight"}
                    </p>
                    {prefs.injuries.length > 0 && (
                      <p className="text-[var(--warning)] mt-1 font-medium">
                        Limitations: {prefs.injuries.join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Curiosities
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.curiosities.length > 0
                        ? prefs.curiosities.join(", ")
                        : "None"}
                    </p>
                  </div>
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Dislikes
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.dislikes.length > 0
                        ? prefs.dislikes.join(", ")
                        : "None"}
                    </p>
                  </div>
                  <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                    <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-1">
                      Goals
                    </p>
                    <p className="text-[var(--text)]">
                      {prefs.goals.length > 0
                        ? prefs.goals.map((g) => g.replace(/_/g, " ")).join(", ")
                        : "None"}
                    </p>
                  </div>
                </div>

                <div className="bg-[var(--surface2)] border border-[var(--border)] p-3">
                  <p className="font-mono text-[10px] uppercase text-[var(--muted)] font-bold mb-2">
                    Weekly Split
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
                    {WEEKDAYS.map((d) => {
                      const val = prefs.weekly_split[d] || "rest";
                      const isRest = val === "rest";
                      return (
                        <div
                          key={d}
                          className="px-2 py-2 text-center border"
                          style={{
                            borderColor: isRest ? "var(--accent2)" : "var(--border)",
                            backgroundColor: isRest
                              ? "color-mix(in srgb, var(--accent2) 10%, var(--surface))"
                              : "var(--surface)",
                          }}
                        >
                          <p className="font-mono uppercase font-bold text-[10px] text-[var(--muted)]">
                            {d}
                          </p>
                          <p
                            className={`text-[11px] font-semibold truncate ${
                              isRest ? "text-[var(--accent2)]" : "text-[var(--text)]"
                            }`}
                          >
                            {val.replace(/_/g, " ")}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Achievements */}
          <div className="ascend-panel p-4 sm:p-5 space-y-3">
            <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em] flex items-center gap-1.5">
              <AscendIcon name="ach_rank_a" size={14} />
              Achievements ({achievements.length})
            </h2>
            {achievements.length === 0 ? (
              <p className="text-[var(--muted)] text-center py-6 text-sm">
                No achievements yet. Complete a quest or log an activity!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {achievements.map((ua) => (
                  <div
                    key={ua.id}
                    className="bg-[var(--surface2)] border border-[var(--border)] p-3 flex items-center gap-3"
                  >
                    <div className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)] flex-shrink-0">
                      <AscendIcon
                        name={getAchievementIconName(
                          ua.achievement_def.icon || ua.achievement_def.key
                        )}
                        size={20}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-bold text-[var(--text)] text-sm">
                        {ua.achievement_def.title}
                      </h3>
                      <p className="text-xs text-[var(--muted)] truncate">
                        {ua.achievement_def.description}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[var(--accent)] font-bold flex-shrink-0 tabular-nums">
                      +{ua.achievement_def.xp_reward} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT: Rank Crest Card & Character Attributes */}
        <aside className="flex flex-col gap-4 min-w-0">
          <div className="ascend-panel p-5 border-t-2 border-t-[var(--accent)] flex flex-col items-center text-center gap-3">
            <RankCrest rank={stats.rank} size={74} />
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[var(--text)] tracking-wide">
                {stats.username}
              </h2>
              <p className="text-xs font-semibold text-[var(--accent)] mt-1">
                {RANK_DESCRIPTIONS[stats.rank] ?? ""}
              </p>
            </div>
            {stats.promoted_early && (
              <span className="ascend-chip text-[var(--warning)] border-[var(--warning)] py-1 px-2.5">
                EARLY PROMOTION
              </span>
            )}

            <div className="w-full pt-2 space-y-1.5">
              <div className="flex justify-between font-mono text-xs">
                <span className="font-bold text-[var(--text)]">
                  Level {stats.level}
                </span>
                <span className="text-[var(--muted)] tabular-nums">
                  {formatNumber(stats.current_level_xp)} /{" "}
                  {formatNumber(stats.xp_for_next_level)}
                </span>
              </div>
              <div className="ascend-xp-rail h-2.5">
                <div
                  className="ascend-xp-fill"
                  style={{ width: `${Math.round(stats.progress_pct * 100)}%` }}
                />
              </div>
              <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                {formatNumber(stats.total_xp)} Total XP •{" "}
                {Math.round(stats.progress_pct * 100)}% to next level
              </p>
            </div>

            <div className="w-full bg-[var(--surface2)] border border-[var(--border)] px-3 py-2.5 flex items-center justify-center gap-2.5">
              <AscendIcon
                name={getMomentumIconName(stats.momentum_days)}
                size={18}
                className="text-[var(--accent2)]"
              />
              <div className="text-left">
                <p className="text-xs font-bold text-[var(--text)]">
                  {Math.floor(stats.momentum_days)} day momentum
                </p>
                <p className="font-mono text-[10px] text-[var(--muted)]">
                  {stats.momentum_tier} • ×{stats.momentum_multiplier.toFixed(2)} bonus
                </p>
              </div>
            </div>
          </div>

          <div className="ascend-panel p-4 space-y-3">
            <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
              Character Attributes
            </h2>
            <div className="space-y-3">
              {Object.entries(stats.attributes).map(([attr, value]) => {
                const pct = (value / maxAttr) * 100;
                return (
                  <div key={attr} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-mono font-bold text-[var(--text)]">
                        <AscendIcon
                          name={getAttributeIconName(attr)}
                          size={14}
                          className="text-[var(--accent)]"
                        />
                        {attr}
                      </span>
                      <span className="font-mono font-extrabold text-[var(--text)] tabular-nums">
                        {formatNumber(value)}
                      </span>
                    </div>
                    <div className="ascend-xp-rail">
                      <div
                        className="ascend-xp-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Quiet background quote instead of boxed quote card */}
      <AmbientQuote className="text-lg sm:text-[24px] max-w-[740px] pt-1" />
    </div>
  );
}
