"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getCategoryIcon, getCategoryColor, formatNumber } from "@/lib/utils";
import type {
  ProgressSummary,
  XPHistoryPoint,
  CategoryBreakdown,
} from "@/lib/types";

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
    <div className="card text-center">
      <div className="text-2xl mb-1">{icon}</div>
      <p className="text-2xl font-black text-white">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

function MiniChart({ data, maxVal }: { data: XPHistoryPoint[]; maxVal: number }) {
  const height = 120;
  const barWidth = Math.max(2, Math.min(12, Math.floor(600 / data.length) - 1));

  return (
    <div className="flex items-end gap-px overflow-x-auto pb-2" style={{ height }}>
      {data.map((point, i) => {
        const h = maxVal > 0 ? (point.xp / maxVal) * height : 0;
        const isToday = i === data.length - 1;
        return (
          <div
            key={point.date}
            className="group relative flex-shrink-0"
            style={{ width: barWidth }}
          >
            <div
              className={`rounded-t transition-all duration-300 ${
                isToday
                  ? "bg-cyan-400"
                  : point.xp > 0
                  ? "bg-blue-500/70 group-hover:bg-blue-400"
                  : "bg-gray-800"
              }`}
              style={{ height: Math.max(2, h), width: barWidth }}
            />
            {/* Tooltip on hover */}
            <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block z-10">
              <div className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs whitespace-nowrap">
                <p className="text-gray-300">{point.date}</p>
                <p className="text-cyan-400 font-bold">{formatNumber(point.xp)} XP</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProgressPage() {
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [xpHistory, setXpHistory] = useState<XPHistoryPoint[]>([]);
  const [breakdown, setBreakdown] = useState<CategoryBreakdown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [s, h, b] = await Promise.all([
          api.getProgressSummary(),
          api.getXPHistory(30),
          api.getCategoryBreakdown(),
        ]);
        setSummary(s);
        setXpHistory(h);
        setBreakdown(b);
      } catch (err) {
        console.error("Progress fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading || !summary) {
    return (
      <div className="space-y-6 max-w-5xl">
        {[1, 2, 3].map((i) => (
          <div key={i} className="card animate-pulse">
            <div className="h-6 bg-gray-800 rounded w-1/4 mb-4" />
            <div className="h-20 bg-gray-800 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const maxXP = Math.max(...xpHistory.map((p) => p.xp), 1);
  const totalCatXP = breakdown.reduce((s, b) => s + b.total_xp, 0) || 1;

  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-black text-white tracking-wide">
        📊 Progress
      </h1>

      {/* Summary stats grid */}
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

      {/* XP History Chart */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          XP Over Last 30 Days
        </h2>
        <MiniChart data={xpHistory} maxVal={maxXP} />
        <div className="flex justify-between text-xs text-gray-600 mt-1">
          <span>{xpHistory[0]?.date}</span>
          <span>Today</span>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Time Per Category
        </h2>
        <div className="space-y-4">
          {breakdown.map((cat) => {
            const color = getCategoryColor(cat.category);
            const pct = (cat.total_xp / totalCatXP) * 100;
            const hours = Math.floor(cat.total_minutes / 60);
            const mins = cat.total_minutes % 60;
            return (
              <div key={cat.category}>
                <div className="flex items-center justify-between mb-1.5">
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
                    className={`h-full rounded-full transition-all duration-700 bg-${color}-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card">
          <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2">
            📚 Study
          </h3>
          <p className="text-xl font-bold text-white">
            {Math.floor(summary.total_study_minutes / 60)}h{" "}
            {summary.total_study_minutes % 60}m
          </p>
          <p className="text-xs text-gray-500">Total study time</p>
        </div>
        <div className="card">
          <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2">
            🏋️ Fitness
          </h3>
          <p className="text-xl font-bold text-white">
            {summary.total_gym_sessions}
          </p>
          <p className="text-xs text-gray-500">Gym sessions completed</p>
        </div>
        <div className="card">
          <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2">
            🎸 Hobbies
          </h3>
          <p className="text-xl font-bold text-white">
            {Math.floor(summary.total_hobby_minutes / 60)}h{" "}
            {summary.total_hobby_minutes % 60}m
          </p>
          <p className="text-xs text-gray-500">Total hobby time</p>
        </div>
      </div>
    </div>
  );
}
