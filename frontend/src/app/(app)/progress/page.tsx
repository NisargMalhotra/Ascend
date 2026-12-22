"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getCategoryIcon, formatNumber } from "@/lib/utils";
import type {
  CategoryBreakdown,
  ProgressSummary,
  SectionProgressResponse,
  TimelineEvent,
  XPHistoryPoint,
} from "@/lib/types";

type ProgressTab = "OVERVIEW" | "GYM" | "ACADEMICS" | "HOBBIES";

const TABS: { key: ProgressTab; label: string; icon: string }[] = [
  { key: "OVERVIEW", label: "Overview", icon: "📊" },
  { key: "GYM", label: "Gym", icon: "🏋️" },
  { key: "ACADEMICS", label: "Academics", icon: "📚" },
  { key: "HOBBIES", label: "Hobbies", icon: "🎸" },
];

const CAT_BAR_CLASSES: Record<string, string> = {
  STUDY: "bg-blue-500",
  FITNESS: "bg-red-500",
  HOBBY: "bg-purple-500",
};

function StatCard({
  label,
  value,
  icon,
  sub,
}: {
  label: string;
  value: string | number;
  icon: string;
  sub?: string;
}) {
  return (
    <div className="card text-center p-4">
      <div className="text-2xl mb-1">{icon}</div>
      <p className="text-xl sm:text-2xl font-black text-white">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
      {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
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
  const height = 120;
  const barWidth = Math.max(
    4,
    Math.min(14, Math.floor(560 / Math.max(1, data.length)) - 2)
  );

  return (
    <div
      className="flex items-end gap-1 overflow-x-auto pb-2 pt-8"
      style={{ height: height + 40 }}
    >
      {data.map((point, i) => {
        const h = maxVal > 0 ? (point.xp / maxVal) * height : 0;
        const isToday = i === data.length - 1;
        return (
          <div
            key={point.date}
            className="group relative flex-shrink-0 flex flex-col justify-end"
            style={{ width: barWidth, height }}
          >
            <div
              className={`rounded-t transition-all duration-300 ${
                isToday
                  ? "bg-cyan-400"
                  : point.xp > 0
                  ? "bg-blue-500/75 group-hover:bg-blue-400"
                  : "bg-gray-800"
              }`}
              style={{ height: Math.max(2, h), width: barWidth }}
            />
            <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block z-10 pointer-events-none">
              <div className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs whitespace-nowrap">
                <p className="text-gray-300">{point.date}</p>
                <p className="text-cyan-400 font-bold">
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
    <div className="space-y-5 max-w-5xl">
      <h1 className="text-2xl font-black text-white tracking-wide">
        📊 Progress
      </h1>

      {/* Section Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0 ${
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

      {error && (
        <div className="bg-red-950/50 border border-red-700 rounded-xl p-3 flex items-center justify-between gap-3">
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={() => loadData(tab)}
            className="btn-secondary text-xs py-1 px-2.5 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-5 bg-gray-800 rounded w-1/4 mb-4" />
              <div className="h-20 bg-gray-800 rounded" />
            </div>
          ))}
        </div>
      ) : tab === "OVERVIEW" && summary ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              icon="⚡"
              label="Total XP"
              value={formatNumber(summary.total_xp)}
            />
            <StatCard
              icon="📋"
              label="Activities"
              value={summary.total_activities}
              sub={`${summary.days_active} days active`}
            />
            <StatCard
              icon="🔥"
              label="Best Momentum"
              value={`${summary.longest_momentum}d`}
              sub={`Current: ${summary.current_momentum_days}d`}
            />
            <StatCard
              icon="🧩"
              label="DSA Problems"
              value={summary.dsa_problems_solved}
            />
          </div>

          <div className="card">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                XP Earned Over Last 30 Days (Ledger)
              </h2>
              <span className="text-[11px] text-gray-500">
                Includes bonuses &amp; achievements
              </span>
            </div>
            <MiniChart data={xpHistory} maxVal={maxXP} />
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>{xpHistory[0]?.date}</span>
              <span>Today ({formatNumber(xpHistory[xpHistory.length - 1]?.xp ?? 0)} XP)</span>
            </div>
          </div>

          <div className="card">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
              Activity Time Per Category
            </h2>
            {breakdown.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                No activities logged yet.
              </p>
            ) : (
              <div className="space-y-4">
                {breakdown.map((cat) => {
                  const pct = (cat.total_xp / totalCatXP) * 100;
                  const hours = Math.floor(cat.total_minutes / 60);
                  const mins = cat.total_minutes % 60;
                  return (
                    <div key={cat.category}>
                      <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span>{getCategoryIcon(cat.category)}</span>
                          <span className="font-semibold text-gray-200 text-sm">
                            {cat.category}
                          </span>
                        </div>
                        <div className="text-right text-xs">
                          <span className="text-gray-300">
                            {hours}h {mins}m
                          </span>
                          <span className="text-gray-500 ml-2">
                            {cat.total_count} sessions
                          </span>
                          <span className="text-cyan-400 ml-2 font-semibold">
                            {formatNumber(cat.total_xp)} XP
                          </span>
                        </div>
                      </div>
                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${CAT_BAR_CLASSES[cat.category] ?? "bg-cyan-500"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Character Timeline */}
          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Milestone Timeline
            </h2>
            {timeline.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                Complete quests or unlock achievements to build your history.
              </p>
            ) : (
              <div className="space-y-2">
                {timeline.map((ev, i) => (
                  <div
                    key={`${ev.date}-${i}`}
                    className="flex items-center justify-between gap-3 bg-gray-800/45 border border-gray-800 rounded-lg px-3 py-2 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-gray-100 truncate">{ev.description}</p>
                      <p className="text-[11px] text-gray-500">{ev.date}</p>
                    </div>
                    {ev.xp !== null && (
                      <span className="text-cyan-400 font-bold flex-shrink-0">
                        +{formatNumber(ev.xp)} XP
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : sectionData ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              icon="🎯"
              label="Sessions"
              value={sectionData.total_sessions}
            />
            <StatCard
              icon="⏱️"
              label="Time Logged"
              value={`${Math.floor(sectionData.total_minutes / 60)}h ${sectionData.total_minutes % 60}m`}
            />
            <StatCard
              icon="⚡"
              label="Activity XP"
              value={formatNumber(sectionData.total_xp)}
            />
            <StatCard
              icon="✅"
              label="Quests Completed"
              value={sectionData.completed_quests}
            />
          </div>

          {sectionData.section === "GYM" && (
            <div className="card space-y-3">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                🏆 Exercise Personal Records
              </h2>
              {sectionData.exercise_prs.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  Log sets, reps &amp; weight inside a Gym quest to track PRs
                  and unlock progressive overload.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead>
                      <tr className="text-gray-400 border-b border-gray-800">
                        <th className="py-2 pr-3 font-semibold">Exercise</th>
                        <th className="py-2 pr-3 font-semibold">Best Weight</th>
                        <th className="py-2 pr-3 font-semibold">Best Reps</th>
                        <th className="py-2 pr-3 font-semibold">Sessions</th>
                        <th className="py-2 font-semibold">Last</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/70">
                      {sectionData.exercise_prs.map((pr) => (
                        <tr key={pr.exercise_key}>
                          <td className="py-2.5 pr-3 font-medium text-white">
                            {pr.exercise_name}
                          </td>
                          <td className="py-2.5 pr-3 text-amber-300 font-semibold">
                            {pr.best_weight_kg !== null
                              ? `${pr.best_weight_kg} kg`
                              : "BW"}
                          </td>
                          <td className="py-2.5 pr-3 text-cyan-300">
                            {pr.best_reps}
                          </td>
                          <td className="py-2.5 pr-3 text-gray-400">
                            {pr.sessions}
                          </td>
                          <td className="py-2.5 text-gray-500">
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

          {sectionData.recent_topics.length > 0 && (
            <div className="card space-y-2.5">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                Recent Topics Covered
              </h2>
              <div className="flex flex-wrap gap-2">
                {sectionData.recent_topics.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs bg-gray-800 border border-gray-700 rounded-full px-3 py-1 text-gray-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="card space-y-3">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
              Breakdown
            </h2>
            {sectionData.breakdown.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                No {sectionData.section.toLowerCase()} activities logged yet.
              </p>
            ) : (
              <div className="space-y-2">
                {sectionData.breakdown.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-3 bg-gray-800/45 border border-gray-800 rounded-lg px-3 py-2.5 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {row.count}× • {row.minutes} min
                      </p>
                    </div>
                    <span className="text-cyan-400 font-bold flex-shrink-0">
                      {formatNumber(row.xp)} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
