"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/utils";
import AscendIcon, {
  getAttributeIconName,
  getFrontierIconName,
} from "./ascend-icon";
import type { FrontierOverviewResponse, UserQuest } from "@/lib/types";

interface Props {
  data: FrontierOverviewResponse;
  busyKey: string | null;
  onAccept: (frontierKey: string) => Promise<void>;
  onCompleteMilestone: (questId: string, milestoneIndex: number) => Promise<void>;
  onSwap: (questId: string, newFrontierKey: string) => Promise<void>;
}

export default function FrontierTab({
  data,
  busyKey,
  onAccept,
  onCompleteMilestone,
  onSwap,
}: Props) {
  const [swappingQuest, setSwappingQuest] = useState<UserQuest | null>(null);
  const atLimit = data.active.length >= data.max_active;

  const canSwap = (q: UserQuest) =>
    !q.started_at && q.progress === 0 && q.xp_earned === 0;

  return (
    <div className="space-y-6">
      {/* Active Frontier Quests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-mono text-[11px] font-bold text-[var(--accent2)] uppercase tracking-[0.14em]">
            Active Frontier Quests ({data.active.length} / {data.max_active})
          </h2>
          <span className="font-mono text-[11px] text-[var(--muted)]">
            2–4 weeks • High XP • Do not reset daily
          </span>
        </div>

        {data.active.length === 0 ? (
          <div className="ascend-panel text-center py-8 px-4 space-y-1">
            <p className="text-[var(--text)] font-bold text-sm">
              No active Frontier quests yet
            </p>
            <p className="text-xs text-[var(--muted)]">
              Pick up to {data.max_active} ambitious quests below to explore something new.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {data.active.map((q) => {
              const p = q.payload || {};
              const milestones = q.milestone_state || [];
              const pct = Math.round((q.completion_ratio || 0) * 100);
              const swappable = canSwap(q);

              return (
                <div
                  key={q.id}
                  className="ascend-panel p-4 sm:p-5 border-l-4 border-l-[var(--accent2)] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <AscendIcon
                          name={getFrontierIconName(p.topic_tag ?? q.topic_tag, p.category)}
                          size={20}
                          className="text-[var(--accent2)]"
                        />
                        <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                          {p.title || q.topic_tag}
                        </h3>
                        <span className="ascend-chip text-[var(--accent2)] border-[var(--accent2)]">
                          {p.duration_days || 14} DAYS
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted)]">{p.description}</p>
                      <p className="font-mono text-[11px] text-[var(--muted)]">
                        Due: {q.due_date}
                      </p>
                    </div>

                    <div className="sm:text-right flex-shrink-0 bg-[var(--surface2)] border border-[var(--border)] px-3 py-2">
                      <p className="font-mono text-base font-extrabold text-[var(--accent2)] tabular-nums">
                        {formatNumber(q.estimated_total_xp)} XP total
                      </p>
                      <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                        {formatNumber(q.milestone_xp_total)} ms +{" "}
                        {formatNumber(q.completion_bonus_xp)} bonus
                      </p>
                      <p className="font-mono text-[11px] text-[var(--success)] mt-0.5 tabular-nums">
                        Earned: {formatNumber(q.total_xp_earned)} XP
                      </p>
                    </div>
                  </div>

                  {/* Attribute Rewards */}
                  {p.attribute_reward &&
                    Object.keys(p.attribute_reward).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(p.attribute_reward).map(
                          ([attr, gain]) => (
                            <span
                              key={attr}
                              className="ascend-chip py-1 px-2.5 text-[var(--text)]"
                            >
                              <AscendIcon
                                name={getAttributeIconName(attr)}
                                size={12}
                                className="text-[var(--accent)]"
                              />
                              +{gain} {attr}
                            </span>
                          )
                        )}
                      </div>
                    )}

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="ascend-xp-rail">
                      <div
                        className="h-full bg-[var(--accent2)] transition-all duration-500"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                      {q.progress} / {q.target} milestones ({pct}%)
                    </p>
                  </div>

                  {/* Milestones */}
                  <div className="space-y-2">
                    {milestones.map((ms) => {
                      const msBusy = busyKey === `ms:${q.id}:${ms.index}`;
                      return (
                        <div
                          key={ms.index}
                          className="border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          style={{
                            borderColor: ms.completed ? "var(--success)" : "var(--border)",
                            backgroundColor: ms.completed
                              ? "color-mix(in srgb, var(--success) 8%, var(--surface2))"
                              : "var(--surface2-a)",
                          }}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                              <AscendIcon
                                name={ms.completed ? "ui_check" : "ui_goal"}
                                size={15}
                                className={ms.completed ? "text-[var(--success)]" : "text-[var(--muted)]"}
                              />
                              <span>
                                {ms.index + 1}. {ms.title}
                              </span>
                            </p>
                            <p className="text-xs text-[var(--text)]">
                              <span className="text-[var(--muted)] font-semibold">Output:</span>{" "}
                              {ms.expected_output}
                            </p>
                            <p className="text-[11px] text-[var(--muted)]">
                              Done when: {ms.done_criteria}
                            </p>
                          </div>
                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                            <span className="font-mono text-xs font-bold text-[var(--accent)] tabular-nums">
                              +{formatNumber(ms.xp_reward)} XP
                            </span>
                            {!ms.completed && (
                              <button
                                type="button"
                                disabled={msBusy}
                                onClick={() => onCompleteMilestone(q.id, ms.index)}
                                className="ascend-cta-primary min-h-[38px] text-xs py-1 px-3"
                              >
                                {msBusy ? "Saving..." : "Complete"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {swappable && data.available.length > 0 && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSwappingQuest(q)}
                        className="ascend-cta-secondary text-xs"
                      >
                        <AscendIcon name="ui_swap" size={14} />
                        Swap Before Starting
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Available Frontier Quests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-mono text-[11px] font-bold text-[var(--accent)] uppercase tracking-[0.14em]">
            Available Frontier Quests ({data.available.length})
          </h2>
          {atLimit && (
            <span className="font-mono text-xs text-[var(--warning)]">
              Max {data.max_active} active — complete or swap one first.
            </span>
          )}
        </div>

        {data.available.length === 0 ? (
          <div className="ascend-panel text-center py-8 px-4 text-sm text-[var(--muted)]">
            No additional novel Frontier quests match your current profile. Update your goals or curiosities on Profile to unlock more.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.available.map((fq) => {
              const isBusy = busyKey === `accept:${fq.key}`;
              return (
                <div
                  key={fq.key}
                  className="ascend-panel p-4 flex flex-col justify-between gap-3 hover:border-[var(--accent2)] transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <AscendIcon
                          name={getFrontierIconName(fq.topic_tag, fq.category)}
                          size={19}
                          className="text-[var(--accent2)] mt-0.5"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-[var(--text)] text-sm sm:text-base leading-snug">
                            {fq.title}
                          </h3>
                          <p className="font-mono text-[11px] text-[var(--muted)]">
                            {fq.duration_days}d • {fq.milestones.length} milestones
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-mono text-sm font-extrabold text-[var(--accent2)] tabular-nums">
                          {formatNumber(fq.total_xp)} XP
                        </p>
                        <p className="font-mono text-[10px] text-[var(--muted)] tabular-nums">
                          {formatNumber(fq.milestone_xp_total)} + {formatNumber(fq.xp_reward)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--muted)]">{fq.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(fq.attribute_reward).map(([attr, gain]) => (
                        <span key={attr} className="ascend-chip text-[var(--text)]">
                          <AscendIcon
                            name={getAttributeIconName(attr)}
                            size={11}
                            className="text-[var(--accent)]"
                          />
                          +{gain} {attr}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={atLimit || isBusy}
                    onClick={() => onAccept(fq.key)}
                    className="ascend-cta-primary w-full text-xs"
                  >
                    {isBusy
                      ? "Starting..."
                      : atLimit
                      ? "Active Limit Reached (2/2)"
                      : "Accept Frontier Quest"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Swap Modal */}
      {swappingQuest && (
        <div
          className="fixed inset-0 z-[100] backdrop-blur-sm flex items-center justify-center p-4"
          style={{ backgroundColor: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Swap Frontier Quest"
        >
          <div className="ascend-ledger w-full max-w-lg max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent2)]">
                Frontier Swap
              </p>
              <h3 className="font-display text-lg font-extrabold text-[var(--text)]">
                Swap &ldquo;{swappingQuest.payload?.title}&rdquo;
              </h3>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Choose a replacement Frontier quest before starting.
              </p>
            </div>

            <div className="space-y-2.5">
              {data.available.map((fq) => {
                const isBusy = busyKey === `swap:${swappingQuest.id}:${fq.key}`;
                return (
                  <div
                    key={fq.key}
                    className="bg-[var(--surface2)] border border-[var(--border)] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AscendIcon
                        name={getFrontierIconName(fq.topic_tag, fq.category)}
                        size={18}
                        className="text-[var(--accent2)]"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text)] truncate">
                          {fq.title}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                          {fq.duration_days}d • {formatNumber(fq.total_xp)} XP total
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        await onSwap(swappingQuest.id, fq.key);
                        setSwappingQuest(null);
                      }}
                      className="ascend-cta-primary min-h-[38px] text-xs px-3 flex-shrink-0"
                    >
                      {isBusy ? "..." : "Pick"}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSwappingQuest(null)}
              className="ascend-cta-secondary w-full"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
