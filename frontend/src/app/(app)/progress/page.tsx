"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatNumber, getCategoryToken } from "@/lib/utils";
import AscendIcon, {
  getCategoryIconName,
  type AscendIconName,
} from "@/components/ascend-icon";
import AmbientQuote from "@/components/ambient-quote";
import type {
  CategoryBreakdown,
  ProgressSummary,
  SectionProgressResponse,
  TimelineEvent,
  XPHistoryPoint,
} from "@/lib/types";

type ProgressTab = "OVERVIEW" | "GYM" | "ACADEMICS" | "HOBBIES";

const TABS: { key: ProgressTab; label: string; icon: AscendIconName }[] = [
  { key: "OVERVIEW", label: "Overview", icon: "nav_progress" },
  { key: "GYM", label: "Gym", icon: "cat_fitness" },
  { key: "ACADEMICS", label: "Academics", icon: "cat_study" },
  { key: "HOBBIES", label: "Hobbies", icon: "cat_hobby" },
];

function StatCard({
  label,
  value,
  icon,
  sub,
}: {
  label: string;
  value: string | number;
  icon: AscendIconName;
  sub?: string;
}) {
  return (
    <div className="ascend-panel p-4 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
          {label}
        </span>
        <AscendIcon name={icon} size={15} className="text-[var(--accent)]" />
      </div>
      <p className="font-mono text-xl sm:text-2xl font-extrabold text-[var(--text)] tabular-nums">
        {value}
      </p>
      {sub && <p className="font-mono text-[10px] text-[var(--muted)]">{sub}</p>}
    </div>
  );
}

function MiniChart({
  data,
  maxVal,
}: {
  data: XPHistoryPoint[];
  maxVal: number;
}) {
  const height = 132;

  return (
    <div
      className="flex items-end gap-1.5 w-full overflow-x-auto pb-2 pt-10"
      style={{ height: height + 50 }}
    >
      {data.map((point, i) => {
        const h = maxVal > 0 ? (point.xp / maxVal) * height : 0;
        const isToday = i === data.length - 1;
        return (
          <div
            key={point.date}
            className="group relative flex-1 min-w-[6px] max-w-[28px] flex flex-col justify-end"
            style={{ height }}
          >
            <div
              className="w-full transition-all duration-300"
              style={{
                height: Math.max(3, h),
                backgroundColor: isToday
                  ? "var(--accent)"
                  : point.xp > 0
                  ? "var(--accent2)"
                  : "var(--surface2)",
                opacity: point.xp > 0 || isToday ? 1 : 0.7,
              }}
            />
            <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 hidden group-hover:block z-10 pointer-events-none">
              <div className="bg-[var(--surface)] border border-[var(--border)] px-2 py-1 text-[11px] font-mono whitespace-nowrap shadow-[var(--panel-shadow)]">
                <p className="text-[var(--muted)]">{point.date}</p>
                <p className="text-[var(--accent)] font-bold tabular-nums">
                  {formatNumber(point.xp)} XP
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProgressPage() {
  const [tab, setTab] = useState<ProgressTab>("OVERVIEW");
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [xpHistory, setXpHistory] = useState<XPHistoryPoint[]>([]);
  const [breakdown, setBreakdown] = useState<CategoryBreakdown[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [sectionData, setSectionData] =
    useState<SectionProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async (activeTab: ProgressTab) => {
    setLoading(true);
    setError("");
    try {
      if (activeTab === "OVERVIEW") {
        const [s, h, b, t] = await Promise.all([
          api.getProgressSummary(),
          api.getXPHistory(30),
          api.getCategoryBreakdown(),
          api.getTimeline(15),
        ]);
        setSummary(s);
        setXpHistory(h);
        setBreakdown(b);
        setTimeline(t);
      } else {
        const sec = await api.getSectionProgress(activeTab);
        setSectionData(sec);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load progress data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (tab === "OVERVIEW") {
          const [s, h, b, t] = await Promise.all([
            api.getProgressSummary(),
            api.getXPHistory(30),
            api.getCategoryBreakdown(),
            api.getTimeline(15),
          ]);
          if (!active) return;
          setSummary(s);
          setXpHistory(h);
          setBreakdown(b);
          setTimeline(t);
        } else {
          const sec = await api.getSectionProgress(tab);
          if (!active) return;
          setSectionData(sec);
        }
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load progress data."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [tab]);

  const maxXP = Math.max(...xpHistory.map((p) => p.xp), 1);
  const totalCatXP = breakdown.reduce((s, b) => s + b.total_xp, 0) || 1;

  return (
    <div className="w-full space-y-5">
      <header className="ascend-panel px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <AscendIcon name="nav_progress" size={22} className="text-[var(--accent)]" />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--text)] leading-none">
              Progress
            </h1>
            <p className="font-mono text-[11px] text-[var(--muted)] mt-1">
              30-day ledger history, time per category &amp; personal records.
            </p>
          </div>
        </div>
      </header>

      {/* Section Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[44px] px-4 font-display font-bold text-sm whitespace-nowrap transition-colors flex items-center gap-2 cursor-pointer flex-shrink-0 border ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                  : "bg-[var(--surface-a)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)] hover:border-[var(--accent)]"
              }`}
            >
              <AscendIcon name={t.icon} size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[var(--danger)] p-3 flex items-center justify-between gap-3"
          style={{ backgroundColor: "color-mix(in srgb, var(--danger) 12%, var(--surface))" }}
        >
          <p className="text-sm text-[var(--danger)] flex items-center gap-2">
            <AscendIcon name="ui_warning" size={16} />
            <span>{error}</span>
          </p>
          <button
            type="button"
            onClick={() => loadData(tab)}
            className="ascend-cta-secondary min-h-[38px] text-xs px-3"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5">
          <div className="ascend-panel h-64 animate-pulse" />
          <div className="ascend-panel h-64 animate-pulse" />
        </div>
      ) : tab === "OVERVIEW" && summary ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon="ui_motion"
              label="Total XP"
              value={formatNumber(summary.total_xp)}
            />
            <StatCard
              icon="nav_quests"
              label="Activities"
              value={summary.total_activities}
              sub={`${summary.days_active} days active`}
            />
            <StatCard
              icon="mom_7"
              label="Best Momentum"
              value={`${summary.longest_momentum}d`}
              sub={`Current: ${summary.current_momentum_days}d`}
            />
            <StatCard
              icon="sub_dsa"
              label="DSA Problems"
              value={summary.dsa_problems_solved}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5 items-start">
            {/* LEFT: Charts & Category Breakdown */}
            <div className="space-y-5 min-w-0">
              <div className="ascend-ledger p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                    XP Earned Over Last 30 Days (Ledger)
                  </h2>
                  <span className="font-mono text-[10px] text-[var(--muted)]">
                    Includes bonuses &amp; achievements
                  </span>
                </div>
                <MiniChart data={xpHistory} maxVal={maxXP} />
                <div className="flex justify-between font-mono text-[11px] text-[var(--muted)] mt-1">
                  <span>{xpHistory[0]?.date}</span>
                  <span>
                    Today ({formatNumber(xpHistory[xpHistory.length - 1]?.xp ?? 0)} XP)
                  </span>
                </div>
              </div>

              <div className="ascend-panel p-4 sm:p-5 space-y-4">
                <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                  Activity Time Per Category
                </h2>
                {breakdown.length === 0 ? (
                  <p className="text-sm text-[var(--muted)] py-4 text-center">
                    No activities logged yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {breakdown.map((cat) => {
                      const pct = (cat.total_xp / totalCatXP) * 100;
                      const hours = Math.floor(cat.total_minutes / 60);
                      const mins = cat.total_minutes % 60;
                      const tok = getCategoryToken(cat.category);
                      return (
                        <div key={cat.category}>
                          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                            <div className="flex items-center gap-2">
                              <AscendIcon
                                name={getCategoryIconName(cat.category)}
                                size={16}
                                className="text-[var(--accent)]"
                              />
                              <span className="font-display font-bold text-[var(--text)] text-sm">
                                {cat.category}
                              </span>
                            </div>
                            <div className="font-mono text-xs tabular-nums flex items-center gap-3">
                              <span className="text-[var(--text)]">
                                {hours}h {mins}m
                              </span>
                              <span className="text-[var(--muted)]">
                                {cat.total_count} sessions
                              </span>
                              <span className="text-[var(--accent)] font-bold">
                                {formatNumber(cat.total_xp)} XP
                              </span>
                            </div>
                          </div>
                          <div className="ascend-xp-rail h-2.5">
                            <div
                              className="h-full transition-all duration-700"
                              style={{ width: `${pct}%`, backgroundColor: tok }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Milestone Timeline */}
            <aside className="ascend-panel p-4 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                Milestone Timeline
              </h2>
              {timeline.length === 0 ? (
                <p className="text-sm text-[var(--muted)] text-center py-4">
                  Complete quests or unlock achievements to build your history.
                </p>
              ) : (
                <div className="space-y-2">
                  {timeline.map((ev, i) => (
                    <div
                      key={`${ev.date}-${i}`}
                      className="flex items-center justify-between gap-3 bg-[var(--surface2)] border border-[var(--border)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="text-[var(--text)] font-medium truncate">
                          {ev.description}
                        </p>
                        <p className="font-mono text-[10px] text-[var(--muted)]">
                          {ev.date}
                        </p>
                      </div>
                      {ev.xp !== null && (
                        <span className="font-mono text-[var(--accent)] font-bold flex-shrink-0 tabular-nums">
                          +{formatNumber(ev.xp)} XP
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      ) : sectionData ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon="ui_goal"
              label="Sessions"
              value={sectionData.total_sessions}
            />
            <StatCard
              icon="ui_clock"
              label="Time Logged"
              value={`${Math.floor(sectionData.total_minutes / 60)}h ${sectionData.total_minutes % 60}m`}
            />
            <StatCard
              icon="ui_motion"
              label="Activity XP"
              value={formatNumber(sectionData.total_xp)}
            />
            <StatCard
              icon="ui_check"
              label="Quests Completed"
              value={sectionData.completed_quests}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(268px,1fr)] gap-5 items-start">
            <div className="space-y-5 min-w-0">
              {sectionData.section === "GYM" && (
                <div className="ascend-ledger p-4 sm:p-5 space-y-3">
                  <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em] flex items-center gap-1.5">
                    <AscendIcon name="ach_rank_a" size={14} />
                    Exercise Personal Records
                  </h2>
                  {sectionData.exercise_prs.length === 0 ? (
                    <p className="text-sm text-[var(--muted)] text-center py-4">
                      Log sets, reps &amp; weight inside a Gym quest to track PRs and unlock progressive overload.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs sm:text-sm text-left">
                        <thead>
                          <tr className="font-mono text-[11px] uppercase text-[var(--muted)] border-b border-[var(--border)]">
                            <th className="py-2 pr-3 font-semibold">Exercise</th>
                            <th className="py-2 pr-3 font-semibold">Best Weight</th>
                            <th className="py-2 pr-3 font-semibold">Best Reps</th>
                            <th className="py-2 pr-3 font-semibold">Sessions</th>
                            <th className="py-2 font-semibold">Last</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {sectionData.exercise_prs.map((pr) => (
                            <tr key={pr.exercise_key}>
                              <td className="py-2.5 pr-3 font-semibold text-[var(--text)]">
                                {pr.exercise_name}
                              </td>
                              <td className="py-2.5 pr-3 font-mono text-[var(--warning)] font-bold tabular-nums">
                                {pr.best_weight_kg !== null
                                  ? `${pr.best_weight_kg} kg`
                                  : "BW"}
                              </td>
                              <td className="py-2.5 pr-3 font-mono text-[var(--accent)] tabular-nums">
                                {pr.best_reps}
                              </td>
                              <td className="py-2.5 pr-3 font-mono text-[var(--muted)] tabular-nums">
                                {pr.sessions}
                              </td>
                              <td className="py-2.5 font-mono text-[var(--muted)]">
                                {pr.last_logged}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="ascend-panel p-4 sm:p-5 space-y-3">
                <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                  Breakdown
                </h2>
                {sectionData.breakdown.length === 0 ? (
                  <p className="text-sm text-[var(--muted)] text-center py-4">
                    No {sectionData.section.toLowerCase()} activities logged yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sectionData.breakdown.map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between gap-3 bg-[var(--surface2)] border border-[var(--border)] px-3 py-2.5 text-xs sm:text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--text)] truncate">
                            {row.name}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--muted)]">
                            {row.count}× • {row.minutes} min
                          </p>
                        </div>
                        <span className="font-mono text-[var(--accent)] font-bold flex-shrink-0 tabular-nums">
                          {formatNumber(row.xp)} XP
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {sectionData.recent_topics.length > 0 && (
              <aside className="ascend-panel p-4 space-y-3 min-w-0">
                <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
                  Recent Topics Covered
                </h2>
                <div className="flex flex-wrap gap-2">
                  {sectionData.recent_topics.map((tag) => (
                    <span key={tag} className="ascend-chip py-1 px-2.5 text-[var(--text)]">
                      {tag}
                    </span>
                  ))}
                </div>
              </aside>
            )}
          </div>
        </div>
      ) : null}

      <AmbientQuote className="text-lg sm:text-[24px] max-w-[740px] pt-1" />
    </div>
  );
}
