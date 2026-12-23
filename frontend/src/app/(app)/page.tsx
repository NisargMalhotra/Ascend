"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useTheme } from "@/lib/theme-context";
import { formatNumber } from "@/lib/utils";
import RankCrest from "@/components/rank-crest";
import AmbientQuote from "@/components/ambient-quote";
import type {
  FrontierOverviewResponse,
  PlayerStats,
  TodayQuestsResponse,
  UserQuest,
} from "@/lib/types";

const DAILY_XP_GOAL = 600;

const ATTR_ORDER: { key: string; short: string }[] = [
  { key: "INT", short: "INT" },
  { key: "STR", short: "STR" },
  { key: "DEX", short: "DEX" },
  { key: "FOCUS", short: "FOCUS" },
  { key: "CREATIVITY", short: "CREATE" },
  { key: "VITALITY", short: "VITAL" },
];

function questTitle(quest: UserQuest): string {
  return (
    quest.payload?.title ||
    quest.template?.title ||
    quest.topic_tag ||
    "Daily Quest"
  );
}

function questSubtitle(quest: UserQuest): string {
  const parts: string[] = [];
  if (quest.payload?.is_rest_day) {
    return "Recovery day — momentum stays intact.";
  }
  if (quest.section === "GYM" && quest.payload?.exercises?.length) {
    parts.push(`${quest.payload.exercises.length} exercises`);
  }
  if (quest.payload?.estimated_minutes) {
    parts.push(`${quest.payload.estimated_minutes} min`);
  }
  if (quest.payload?.task) {
    parts.push(quest.payload.task);
  } else if (quest.payload?.description) {
    parts.push(quest.payload.description);
  }
  return parts.join(" • ") || "Ready to begin.";
}

function frontierSubtitle(quest: UserQuest): string {
  const ms = quest.milestone_state ?? [];
  const doneCount = ms.filter((m) => m.completed).length;
  const nextMs = ms.find((m) => !m.completed);
  if (nextMs) {
    return `Milestone ${doneCount + 1} of ${ms.length} • ${nextMs.title}`;
  }
  return ms.length > 0 ? `All ${ms.length} milestones complete` : "Active Frontier quest";
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5 max-w-[1060px] animate-pulse">
      <div className="h-[78px] bg-[var(--surface-a)] border border-[var(--border)]" />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_250px] gap-6">
        <div className="space-y-4">
          <div className="h-[310px] bg-[var(--surface-a)] border border-[var(--border)]" />
          <div className="h-[72px] bg-[var(--surface-a)] border border-[var(--border)]" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { themeConfig, motionEnabled, setMotionEnabled, reducedMotion } = useTheme();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [today, setToday] = useState<TodayQuestsResponse | null>(null);
  const [frontier, setFrontier] = useState<FrontierOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [playerStats, todayData, frontierData] = await Promise.all([
        api.getPlayerStats(),
        api.getTodayQuests(),
        api.getFrontierOverview().catch(() => null),
      ]);
      setStats(playerStats);
      setToday(todayData);
      setFrontier(frontierData);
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
        const [playerStats, todayData, frontierData] = await Promise.all([
          api.getPlayerStats(),
          api.getTodayQuests(),
          api.getFrontierOverview().catch(() => null),
        ]);
        if (!active) return;
        setStats(playerStats);
        setToday(todayData);
        setFrontier(frontierData);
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

  if (loading) return <DashboardSkeleton />;

  if (error || !stats) {
    return (
      <div className="max-w-lg mx-auto ascend-ledger p-6 text-center space-y-4 mt-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--danger)]">
          Connection Error
        </p>
        <p className="text-sm text-[var(--text)]">
          {error || "Unable to load your player dashboard."}
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="ascend-cta-primary"
        >
          Retry
        </button>
      </div>
    );
  }

  const dailyQuests = today?.quests ?? [];
  const activeFrontier = (frontier?.active ?? []).slice(0, 2);
  const nextActionableQuest = dailyQuests.find(
    (q) => !q.completed && !q.payload?.is_rest_day
  );
  const nextHref = nextActionableQuest?.section
    ? `/quests?tab=${nextActionableQuest.section}`
    : "/quests";
  const nextLabel = nextActionableQuest
    ? `${(nextActionableQuest.completion_ratio || 0) > 0 ? "Continue" : "Start"} ${questTitle(nextActionableQuest)}`
    : "Open Quests";

  const maxAttr = Math.max(
    ...ATTR_ORDER.map((a) => stats.attributes[a.key] ?? 0),
    1
  );
  const levelPct = Math.max(
    0,
    Math.min(100, Math.round(stats.progress_pct * 100))
  );
  const todayXpPct = Math.min(100, (stats.today_xp / DAILY_XP_GOAL) * 100);

  return (
    <div className="w-full max-w-[1060px] flex flex-col gap-3.5 md:gap-4">
      {/* ── Top HUD Bar ── */}
      <header className="pb-3.5 md:pb-4 border-b border-[var(--border)] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <RankCrest rank={stats.rank} size={46} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text)] leading-none truncate">
                {stats.username}
              </h1>
              <span className="font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.08em] uppercase px-2 py-0.5 border border-[var(--border)] bg-[var(--surface-a)] text-[var(--accent2)] whitespace-nowrap">
                RANK {stats.rank} • {themeConfig.rankTitle}
              </span>
              {stats.promoted_early && (
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 border border-[var(--warning)] bg-[var(--surface-a)] text-[var(--warning)] whitespace-nowrap">
                  ★ EARLY PROMO
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
              <div className="ascend-xp-rail w-full max-w-[200px]">
                <div className="ascend-xp-fill" style={{ width: `${levelPct}%` }} />
              </div>
              <span className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                LV.{stats.level} • {formatNumber(stats.current_level_xp)} /{" "}
                {formatNumber(stats.xp_for_next_level)} XP
              </span>
            </div>
          </div>

          {/* Mobile quick motion toggle so phone users can toggle animations without leaving Home */}
          <button
            type="button"
            data-testid="motion-toggle-mobile"
            aria-pressed={motionEnabled}
            disabled={reducedMotion}
            onClick={() => setMotionEnabled(!motionEnabled)}
            title="Toggle background animations"
            className="md:hidden min-h-[44px] min-w-[44px] px-2 border border-[var(--border)] bg-[var(--surface-a)] text-[var(--text)] font-mono text-[10px] font-bold flex items-center justify-center gap-1 flex-shrink-0 cursor-pointer disabled:opacity-60"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: motionEnabled
                  ? "var(--success)"
                  : "var(--muted)",
              }}
            />
            {motionEnabled ? "FX" : "OFF"}
          </button>
        </div>

        {/* Metrics: Momentum & Today's XP */}
        <div className="flex items-center justify-between lg:justify-end gap-5 pt-2 border-t border-[var(--border)] lg:border-t-0 lg:pt-0">
          <div className="lg:text-right">
            <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
              Momentum ({stats.momentum_tier})
            </span>
            <strong className="font-mono text-base sm:text-lg font-extrabold text-[var(--accent2)] tabular-nums">
              ◆ {Math.floor(stats.momentum_days)}d (×
              {stats.momentum_multiplier.toFixed(2)})
            </strong>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
              Today&apos;s XP
            </span>
            <strong className="font-mono text-base sm:text-xl font-extrabold text-[var(--accent)] tabular-nums">
              {formatNumber(stats.today_xp)}{" "}
              <small className="text-xs font-normal text-[var(--muted)]">
                / {DAILY_XP_GOAL}
              </small>
            </strong>
            <div className="h-[3px] w-28 ml-auto mt-1 bg-[var(--surface2)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-500"
                style={{ width: `${todayXpPct}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* ── Asymmetric Stage: Left Quest Ledger + Right Scenic Void (hero stays clear!) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] xl:grid-cols-[minmax(0,1fr)_290px] gap-6 items-start">
        <section className="flex flex-col min-w-0">
          {/* Today's Quests Header */}
          <div className="flex flex-wrap items-end justify-between gap-2.5 mb-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] sm:text-[11px] tracking-[0.14em] uppercase text-[var(--accent)]">
                Today&apos;s Quests
                {today
                  ? ` • ${today.weekday.slice(0, 3).toUpperCase()} ${today.local_date}`
                  : ""}
              </p>
              <h2 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-[0.02em] text-[var(--text)] leading-tight mt-0.5">
                Mission Ledger
              </h2>
            </div>

            {today && today.daily_bonus_xp > 0 && (
              <div className="px-3 py-1.5 bg-[var(--surface-a)] border border-[var(--border)] border-l-[3px] border-l-[var(--accent2)] text-xs text-[var(--text)] shadow-[var(--panel-shadow)]">
                {today.daily_bonus_earned ? (
                  <span className="font-semibold text-[var(--success)]">
                    ✓ Daily bonus earned:{" "}
                    <strong className="font-mono tabular-nums">
                      +{formatNumber(today.daily_bonus_xp)} XP
                    </strong>
                  </span>
                ) : (
                  <span>
                    ★ Daily clear bonus:{" "}
                    <strong className="font-mono text-[var(--accent2)] tabular-nums">
                      +{formatNumber(today.daily_bonus_xp)} XP
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Ledger Table */}
          <div className="ascend-ledger">
            {dailyQuests.length === 0 && activeFrontier.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-sm text-[var(--muted)]">
                  No personalized quests generated for today yet.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Link href="/onboarding?edit=1" className="ascend-cta-primary">
                    Review Preferences
                  </Link>
                  <Link href="/add" className="ascend-cta-secondary">
                    Log Activity
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {dailyQuests.map((quest, idx) => {
                  const isRest = Boolean(quest.payload?.is_rest_day);
                  const pct = isRest
                    ? 100
                    : Math.round((quest.completion_ratio || 0) * 100);
                  const isActiveRow = !quest.completed && !isRest && idx === dailyQuests.findIndex((q) => !q.completed && !q.payload?.is_rest_day);
                  const href = quest.section
                    ? `/quests?tab=${quest.section}`
                    : "/quests";

                  return (
                    <div
                      key={quest.id}
                      className={`flex flex-wrap sm:flex-nowrap items-center gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-[var(--border)] last:border-b-0 ${
                        isActiveRow
                          ? "bg-[var(--surface2-a)] border-l-4 border-l-[var(--accent)] pl-3"
                          : quest.completed
                          ? "opacity-85"
                          : ""
                      }`}
                    >
                      <span
                        className={`font-mono text-xs font-extrabold w-6 flex-shrink-0 ${
                          isActiveRow
                            ? "text-[var(--accent)]"
                            : "text-[var(--muted)]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                      <div className="flex-1 min-w-[160px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-[15px] font-bold text-[var(--text)] leading-snug">
                            {questTitle(quest)}
                          </span>
                          {quest.section && (
                            <span className="font-mono text-[10px] font-bold tracking-[0.06em] px-1.5 py-0.5 border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
                              {quest.section}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-1">
                          {questSubtitle(quest)}
                        </p>
                        {!isRest && pct > 0 && !quest.completed && (
                          <div className="h-[4px] bg-[var(--bg)] border border-[var(--border)] mt-2 max-w-[240px]">
                            <span
                              className="block h-full bg-[var(--accent)]"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="text-right min-w-[84px] sm:min-w-[116px] flex-shrink-0 ml-auto">
                        {isRest ? (
                          <span className="ascend-chip text-[var(--accent2)] border-[var(--accent2)]">
                            ◆ REST DAY
                          </span>
                        ) : (
                          <>
                            <strong className="font-mono text-sm font-bold text-[var(--text)] block tabular-nums">
                              {quest.completed
                                ? `${formatNumber(quest.total_xp_earned)} XP`
                                : `~${formatNumber(quest.estimated_total_xp)} XP`}
                            </strong>
                            <span className="text-[10px] text-[var(--muted)] hidden sm:block font-mono tabular-nums">
                              {quest.completed
                                ? "earned"
                                : `${formatNumber(quest.estimated_activity_xp)} act + ${formatNumber(quest.quest_bonus_xp)} bonus`}
                            </span>
                            <span
                              className={`ascend-chip mt-1 ${
                                quest.completed
                                  ? "text-[var(--success)] border-[var(--success)]"
                                  : pct > 0
                                  ? "text-[var(--warning)] border-[var(--warning)]"
                                  : ""
                              }`}
                            >
                              {quest.completed
                                ? "✓ DONE"
                                : pct > 0
                                ? `◐ ${pct}%`
                                : "○ OPEN"}
                            </span>
                          </>
                        )}
                      </div>

                      <Link
                        href={href}
                        className={`hidden sm:inline-flex ${
                          isActiveRow
                            ? "ascend-cta-primary"
                            : quest.completed
                            ? "ascend-cta-ghost"
                            : "ascend-cta-secondary"
                        }`}
                      >
                        {quest.completed
                          ? "Review"
                          : isRest
                          ? "View"
                          : pct > 0
                          ? "Continue"
                          : "Start"}
                      </Link>
                    </div>
                  );
                })}

                {activeFrontier.map((fq, fIdx) => {
                  const ms = fq.milestone_state ?? [];
                  const doneCount = ms.filter((m) => m.completed).length;
                  const pct =
                    ms.length > 0 ? Math.round((doneCount / ms.length) * 100) : 0;
                  return (
                    <div
                      key={fq.id}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-3 sm:px-3.5 py-2.5 sm:py-3 border-t border-[var(--border)] border-l-4 border-l-[var(--accent2)]"
                    >
                      <span className="font-mono text-xs font-extrabold w-6 flex-shrink-0 text-[var(--accent2)]">
                        F{fIdx + 1}
                      </span>
                      <div className="flex-1 min-w-[160px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-[15px] font-bold text-[var(--text)] leading-snug">
                            {questTitle(fq)}
                          </span>
                          <span className="font-mono text-[10px] font-bold tracking-[0.06em] px-1.5 py-0.5 border border-[var(--border)] bg-[var(--bg)] text-[var(--accent2)]">
                            FRONTIER
                            {fq.payload?.duration_days
                              ? ` • ${fq.payload.duration_days}D`
                              : ""}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-1">
                          {frontierSubtitle(fq)}
                        </p>
                        <div className="h-[4px] bg-[var(--bg)] border border-[var(--border)] mt-2 max-w-[240px]">
                          <span
                            className="block h-full bg-[var(--accent2)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-right min-w-[84px] sm:min-w-[116px] flex-shrink-0 ml-auto">
                        <strong className="font-mono text-sm font-bold text-[var(--text)] block tabular-nums">
                          {formatNumber(
                            fq.milestone_xp_total + fq.completion_bonus_xp
                          )}{" "}
                          XP
                        </strong>
                        <span className="text-[10px] text-[var(--muted)] hidden sm:block font-mono tabular-nums">
                          {formatNumber(fq.milestone_xp_total)} ms +{" "}
                          {formatNumber(fq.completion_bonus_xp)} bonus
                        </span>
                        <span className="ascend-chip mt-1 text-[var(--accent2)] border-[var(--accent2)]">
                          ◈ {doneCount}/{ms.length || 1}
                        </span>
                      </div>
                      <Link
                        href="/quests?tab=FRONTIER"
                        className="hidden sm:inline-flex ascend-cta-secondary"
                      >
                        Open
                      </Link>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Primary Action Row (phone prominent; compact quick actions on desktop) */}
          <div className="flex flex-wrap gap-2.5 mt-3">
            <Link
              href={nextHref}
              className="ascend-cta-primary flex-1 sm:flex-none min-w-0 max-w-full"
            >
              <span className="sm:hidden whitespace-nowrap">
                {nextActionableQuest
                  ? (nextActionableQuest.completion_ratio || 0) > 0
                    ? "Continue Quest"
                    : "Start Quest"
                  : "Open Quests"}{" "}
                →
              </span>
              <span className="hidden sm:inline truncate max-w-[320px]">
                {nextLabel} →
              </span>
            </Link>
            <Link href="/add" className="ascend-cta-secondary flex-1 sm:flex-none whitespace-nowrap">
              + Log Activity
            </Link>
            <Link href="/quests" className="ascend-cta-ghost hidden sm:inline-flex">
              All Quests
            </Link>
          </div>

          {/* Minimal 6-Attribute Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-4 px-4 py-2.5 bg-[var(--surface-a)] border border-[var(--border)] shadow-[var(--panel-shadow)] backdrop-blur-sm">
            {ATTR_ORDER.map(({ key, short }) => {
              const value = stats.attributes[key] ?? 0;
              const widthPct = Math.round((value / maxAttr) * 100);
              return (
                <div key={key} className="flex flex-col gap-1 min-w-0">
                  <span className="font-mono text-[10px] tracking-[0.12em] text-[var(--muted)]">
                    {short}
                  </span>
                  <div className="h-[4px] bg-[var(--surface2)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <strong className="font-mono text-sm font-extrabold text-[var(--text)] tabular-nums">
                    {formatNumber(value)}
                  </strong>
                </div>
              );
            })}
          </div>

          {/* Ambient Quote in normal flow inside empty bottom space — never overlaps cards or hero figures! */}
          <div className="mt-4 sm:mt-5 pb-1">
            <AmbientQuote className="text-lg sm:text-[24px] lg:text-[26px] max-w-[700px]" />
            <p className="font-mono text-[10px] text-[var(--muted)] mt-1.5 opacity-80">
              {formatNumber(stats.total_xp)} Total XP • Today&apos;s XP includes
              activities, quest bonuses, daily bonus &amp; achievements
            </p>
          </div>
        </section>

        {/* Intentional empty scenic void on desktop so background hero artwork shines cleanly */}
        <div aria-hidden="true" className="hidden lg:block min-h-[420px]" />
      </div>
    </div>
  );
}
