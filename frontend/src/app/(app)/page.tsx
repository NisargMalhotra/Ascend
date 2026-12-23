"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useTheme } from "@/lib/theme-context";
import { formatNumber } from "@/lib/utils";
import RankCrest from "@/components/rank-crest";
import AmbientQuote from "@/components/ambient-quote";
import AscendIcon, {
  getAttributeIconName,
  getCategoryIconName,
  getMomentumIconName,
} from "@/components/ascend-icon";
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
    <div className="space-y-4 w-full animate-pulse">
      <div className="h-[74px] bg-[var(--surface-a)] border border-[var(--border)]" />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5">
        <div className="h-[340px] bg-[var(--surface-a)] border border-[var(--border)]" />
        <div className="space-y-4">
          <div className="h-[170px] bg-[var(--surface-a)] border border-[var(--border)]" />
          <div className="h-[190px] bg-[var(--surface-a)] border border-[var(--border)]" />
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
  const firstOpenIdx = dailyQuests.findIndex(
    (q) => !q.completed && !q.payload?.is_rest_day
  );
  const nextActionableQuest =
    firstOpenIdx >= 0 ? dailyQuests[firstOpenIdx] : undefined;
  const nextHref = nextActionableQuest?.section
    ? `/quests?tab=${nextActionableQuest.section}`
    : "/quests";

  const maxAttr = Math.max(
    ...ATTR_ORDER.map((a) => stats.attributes[a.key] ?? 0),
    1
  );
  const levelPct = Math.max(
    0,
    Math.min(100, Math.round(stats.progress_pct * 100))
  );
  const todayXpPct = Math.min(100, (stats.today_xp / DAILY_XP_GOAL) * 100);
  const completedDailyCount = dailyQuests.filter(
    (q) => q.completed || q.payload?.is_rest_day
  ).length;

  return (
    <div className="w-full flex flex-col gap-4 md:gap-5">
      {/* ── Top HUD Bar ── */}
      <header className="ascend-panel px-4 py-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                  EARLY PROMO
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

        {/* Compact Top Metrics */}
        <div className="hidden lg:flex items-center gap-6 flex-shrink-0">
          <div className="text-right">
            <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
              Momentum ({stats.momentum_tier})
            </span>
            <strong className="font-mono text-base font-extrabold text-[var(--accent2)] tabular-nums inline-flex items-center gap-1.5">
              <AscendIcon name={getMomentumIconName(stats.momentum_days)} size={15} className="text-[var(--accent2)]" />
              {Math.floor(stats.momentum_days)}d ×{stats.momentum_multiplier.toFixed(2)}
            </strong>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
              Today&apos;s XP
            </span>
            <strong className="font-mono text-base font-extrabold text-[var(--accent)] tabular-nums">
              {formatNumber(stats.today_xp)} / {DAILY_XP_GOAL}
            </strong>
          </div>
        </div>
      </header>

      {/* ── Option B Wide 2-Column Layout: Main Tasks LEFT, Stats & Progress RIGHT ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5 items-start">
        {/* LEFT COLUMN: Mission Ledger (Primary Tasks + Action Buttons beside tasks) */}
        <section className="ascend-ledger min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 border-b border-[var(--border)]">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                Today&apos;s Quests
                {today ? ` • ${today.weekday.slice(0, 3).toUpperCase()} ${today.local_date}` : ""}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text)] leading-tight mt-0.5">
                Mission Ledger
              </h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {today && today.daily_bonus_xp > 0 && (
                <span
                  className={`ascend-chip py-1 px-2.5 ${
                    today.daily_bonus_earned
                      ? "text-[var(--success)] border-[var(--success)]"
                      : "text-[var(--accent2)] border-[var(--accent2)]"
                  }`}
                >
                  {today.daily_bonus_earned
                    ? `Bonus Earned +${formatNumber(today.daily_bonus_xp)}`
                    : `Daily Bonus +${formatNumber(today.daily_bonus_xp)} XP`}
                </span>
              )}
              <Link
                href={nextHref}
                className="ascend-cta-primary text-xs px-3.5 sm:hidden"
              >
                {nextActionableQuest
                  ? (nextActionableQuest.completion_ratio || 0) > 0
                    ? "Continue"
                    : "Start"
                  : "Quests"}
              </Link>
            </div>
          </div>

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
                  + Log Activity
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
                const isActiveRow = idx === firstOpenIdx;
                const href = quest.section
                  ? `/quests?tab=${quest.section}`
                  : "/quests";

                return (
                  <div
                    key={quest.id}
                    className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 border-b border-[var(--border)] last:border-b-0 ${
                      isActiveRow
                        ? "bg-[var(--surface2-a)] border-l-4 border-l-[var(--accent)] pl-3"
                        : quest.completed
                        ? "opacity-85"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span
                        className={`font-mono text-xs font-extrabold w-6 pt-0.5 flex-shrink-0 ${
                          isActiveRow ? "text-[var(--accent)]" : "text-[var(--muted)]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-[15px] font-bold text-[var(--text)] leading-snug">
                            {questTitle(quest)}
                          </span>
                          {quest.section && (
                            <span className="font-mono text-[10px] font-bold tracking-[0.06em] px-1.5 py-0.5 border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)] inline-flex items-center gap-1">
                              <AscendIcon name={getCategoryIconName(quest.section)} size={11} />
                              {quest.section}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-2">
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
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 flex-shrink-0">
                      <div className="sm:text-right min-w-[92px]">
                        {isRest ? (
                          <span className="ascend-chip text-[var(--accent2)] border-[var(--accent2)]">
                            <AscendIcon name="ui_rest" size={11} />
                            REST DAY
                          </span>
                        ) : (
                          <>
                            <strong className="font-mono text-sm font-bold text-[var(--text)] block tabular-nums">
                              {quest.completed
                                ? `${formatNumber(quest.total_xp_earned)} XP`
                                : `~${formatNumber(quest.estimated_total_xp)} XP`}
                            </strong>
                            <span className="text-[10px] text-[var(--muted)] block font-mono tabular-nums">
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
                                ? "DONE"
                                : pct > 0
                                ? `${pct}% SAVED`
                                : "OPEN"}
                            </span>
                          </>
                        )}
                      </div>

                      <Link
                        href={href}
                        className={
                          isActiveRow
                            ? "ascend-cta-primary"
                            : quest.completed
                            ? "ascend-cta-ghost"
                            : "ascend-cta-secondary"
                        }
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
                    className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 border-t border-[var(--border)] border-l-4 border-l-[var(--accent2)] pl-3"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="font-mono text-xs font-extrabold w-6 pt-0.5 flex-shrink-0 text-[var(--accent2)]">
                        F{fIdx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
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
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-2">
                          {frontierSubtitle(fq)}
                        </p>
                        <div className="h-[4px] bg-[var(--bg)] border border-[var(--border)] mt-2 max-w-[240px]">
                          <span
                            className="block h-full bg-[var(--accent2)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 flex-shrink-0">
                      <div className="sm:text-right min-w-[92px]">
                        <strong className="font-mono text-sm font-bold text-[var(--text)] block tabular-nums">
                          {formatNumber(
                            fq.milestone_xp_total + fq.completion_bonus_xp
                          )}{" "}
                          XP
                        </strong>
                        <span className="text-[10px] text-[var(--muted)] block font-mono tabular-nums">
                          {formatNumber(fq.milestone_xp_total)} ms +{" "}
                          {formatNumber(fq.completion_bonus_xp)} bonus
                        </span>
                        <span className="ascend-chip mt-1 text-[var(--accent2)] border-[var(--accent2)]">
                          {doneCount}/{ms.length || 1} MS
                        </span>
                      </div>
                      <Link
                        href="/quests?tab=FRONTIER"
                        className="ascend-cta-secondary"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                );
              })}

              {/* Footer strip next to mission ledger */}
              <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface2-a)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <span className="font-mono text-[var(--muted)] tabular-nums">
                  {completedDailyCount}/{dailyQuests.length} daily slots cleared
                  {today?.time_budget
                    ? ` • ${today.time_budget.total_estimated_minutes}/${today.time_budget.daily_time_minutes} min`
                    : ""}
                </span>
                <div className="flex flex-wrap gap-2">
                  <Link href="/quests" className="ascend-cta-ghost min-h-[38px] py-1 px-3 text-xs">
                    All Quests
                  </Link>
                </div>
              </div>
            </>
          )}
        </section>

        {/* RIGHT COLUMN: Stats & Progress (WCAG AA translucent panels) */}
        <aside className="flex flex-col gap-4 min-w-0">
          {/* Today's XP + Quick Log/Progress Actions */}
          <div className="ascend-panel p-4 space-y-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                Today&apos;s XP
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <strong className="font-mono text-3xl font-extrabold text-[var(--accent)] tabular-nums">
                  {formatNumber(stats.today_xp)}
                </strong>
                <span className="font-mono text-xs text-[var(--muted)]">
                  / {DAILY_XP_GOAL} XP
                </span>
              </div>
              <div className="ascend-xp-rail mt-2">
                <div className="ascend-xp-fill" style={{ width: `${todayXpPct}%` }} />
              </div>
              <p className="font-mono text-[10px] text-[var(--muted)] mt-1.5">
                Includes activities, bonuses &amp; achievements
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]">
              <div>
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--muted)]">
                  Momentum
                </span>
                <strong className="font-mono text-sm font-extrabold text-[var(--accent2)] tabular-nums inline-flex items-center gap-1 mt-0.5">
                  <AscendIcon name={getMomentumIconName(stats.momentum_days)} size={13} />
                  {Math.floor(stats.momentum_days)}d ×{stats.momentum_multiplier.toFixed(2)}
                </strong>
              </div>
              <div>
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--muted)]">
                  Total XP
                </span>
                <strong className="font-mono text-sm font-extrabold text-[var(--text)] tabular-nums">
                  {formatNumber(stats.total_xp)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link href="/add" className="ascend-cta-secondary w-full text-xs">
                + Log Activity
              </Link>
              <Link href="/progress" className="ascend-cta-ghost w-full text-xs">
                Progress →
              </Link>
            </div>
          </div>

          {/* Character Attributes */}
          <div className="ascend-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                Attributes
              </p>
              <Link
                href="/profile"
                className="font-mono text-[10px] text-[var(--muted)] hover:text-[var(--accent)]"
              >
                Profile →
              </Link>
            </div>
            <div className="space-y-2.5">
              {ATTR_ORDER.map(({ key, short }) => {
                const value = stats.attributes[key] ?? 0;
                const widthPct = Math.round((value / maxAttr) * 100);
                return (
                  <div
                    key={key}
                    className="grid grid-cols-[16px_50px_1fr_38px] items-center gap-2 font-mono text-[11px]"
                  >
                    <AscendIcon name={getAttributeIconName(key)} size={14} className="text-[var(--accent)]" />
                    <span className="text-[var(--muted)] font-semibold">{short}</span>
                    <div className="h-[6px] bg-[var(--surface2)] border border-[var(--border)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <strong className="text-right text-[var(--text)] font-bold tabular-nums">
                      {formatNumber(value)}
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Quiet Ambient Quote in open bottom flow — never behind cards or hero figures */}
      <div className="pt-2">
        <AmbientQuote className="text-xl sm:text-[26px] lg:text-[28px] max-w-[780px]" />
      </div>
    </div>
  );
}
