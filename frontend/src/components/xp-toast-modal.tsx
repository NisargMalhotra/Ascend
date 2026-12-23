"use client";

import { formatNumber } from "@/lib/utils";
import AscendIcon, { getAchievementIconName, getRankIconName } from "./ascend-icon";
import type { QuestCompleteResponse } from "@/lib/types";

interface Props {
  result: QuestCompleteResponse;
  onClose: () => void;
}

export default function QuestCompletionModal({ result, onClose }: Props) {
  const isPartial =
    result.quest.section !== "FRONTIER" && !result.quest.completed;
  const pct = Math.round((result.quest.completion_ratio || 0) * 100);
  const heading = result.already_completed
    ? "Already Recorded"
    : result.quest.section === "FRONTIER"
    ? "Milestone Completed"
    : isPartial
    ? `Progress Saved (${pct}%)`
    : "Quest Completed";

  return (
    <div
      className="fixed inset-0 z-[100] backdrop-blur-sm flex items-center justify-center p-4"
      style={{ backgroundColor: "color-mix(in srgb, var(--bg) 78%, transparent)" }}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="ascend-ledger w-full max-w-md p-6 space-y-4">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 border border-[var(--accent)] bg-[var(--surface2)] text-[var(--accent)]">
            <AscendIcon
              name={
                result.level_up
                  ? "ach_level_10"
                  : result.rank_up
                  ? getRankIconName(result.new_rank)
                  : isPartial
                  ? "nav_progress"
                  : "ui_check"
              }
              size={24}
            />
          </div>
          <h2 className="font-display text-xl font-extrabold text-[var(--text)]">
            {heading}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {result.quest.payload?.title ?? result.quest.topic_tag ?? "Quest"}
          </p>
        </div>

        {/* Real Total XP Breakdown */}
        {result.already_completed ? (
          <div className="bg-[var(--surface2)] border border-[var(--border)] p-3 text-center text-sm text-[var(--muted)]">
            No extra XP awarded — this progress was already logged.
          </div>
        ) : (
          <div className="space-y-2.5">
            <div
              className="border border-[var(--accent)] p-3.5 text-center"
              style={{ backgroundColor: "color-mix(in srgb, var(--accent) 10%, var(--surface))" }}
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--accent)] font-bold">
                {result.quest.section === "FRONTIER"
                  ? "Milestone & Quest XP"
                  : "Quest Total XP (Activity + Bonus)"}
              </p>
              <p className="font-mono text-3xl font-extrabold text-[var(--text)] mt-0.5 tabular-nums">
                +{formatNumber(result.quest_total_xp)} XP
              </p>
              {result.quest.section !== "FRONTIER" && (
                <p className="font-mono text-[11px] text-[var(--muted)] mt-1 tabular-nums">
                  Activity: +{formatNumber(result.activity_xp_delta)} XP • Quest Bonus: +
                  {formatNumber(result.quest_bonus_delta)} XP
                </p>
              )}
            </div>

            {result.daily_bonus_xp > 0 && (
              <div
                className="border border-[var(--success)] p-3 flex items-center justify-between text-sm"
                style={{ backgroundColor: "color-mix(in srgb, var(--success) 10%, var(--surface))" }}
              >
                <span className="text-[var(--success)] font-semibold inline-flex items-center gap-1.5">
                  <AscendIcon name="mom_7" size={14} />
                  Daily All-Quests Bonus
                </span>
                <span className="font-mono text-[var(--text)] font-extrabold tabular-nums">
                  +{formatNumber(result.daily_bonus_xp)} XP
                </span>
              </div>
            )}

            {result.achievements_earned.length > 0 && (
              <div
                className="border border-[var(--warning)] p-3 space-y-2"
                style={{ backgroundColor: "color-mix(in srgb, var(--warning) 10%, var(--surface))" }}
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[var(--warning)] uppercase">
                  <span className="inline-flex items-center gap-1.5">
                    <AscendIcon name="ach_rank_a" size={14} />
                    Achievements Unlocked
                  </span>
                  <span className="tabular-nums">+{formatNumber(result.achievements_xp)} XP</span>
                </div>
                {result.achievements_earned.map((ach) => (
                  <div
                    key={ach.key}
                    className="flex items-center justify-between text-sm text-[var(--text)] gap-2"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <AscendIcon
                        name={getAchievementIconName(ach.icon || ach.key)}
                        size={16}
                        className="text-[var(--warning)]"
                      />
                      <span className="truncate">{ach.title}</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-[var(--warning)] tabular-nums flex-shrink-0">
                      +{formatNumber(ach.xp_reward)} XP
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(result.daily_bonus_xp > 0 || result.achievements_xp > 0) && (
              <div className="flex items-center justify-between text-xs text-[var(--muted)] pt-2 px-1 border-t border-[var(--border)]">
                <span>Total added to Today&apos;s XP</span>
                <span className="font-mono font-extrabold text-[var(--text)] tabular-nums">
                  +{formatNumber(result.total_xp_gained)} XP
                </span>
              </div>
            )}
          </div>
        )}

        {result.level_up && (
          <div
            className="border border-[var(--warning)] p-2.5 text-center font-display text-sm font-bold text-[var(--warning)] flex items-center justify-center gap-2"
            style={{ backgroundColor: "color-mix(in srgb, var(--warning) 12%, var(--surface))" }}
          >
            <AscendIcon name="ach_level_5" size={16} />
            LEVEL UP → Level {result.new_level}
          </div>
        )}
        {result.rank_up && (
          <div
            className="border border-[var(--accent2)] p-2.5 text-center font-display text-sm font-bold text-[var(--accent2)] flex items-center justify-center gap-2"
            style={{ backgroundColor: "color-mix(in srgb, var(--accent2) 12%, var(--surface))" }}
          >
            <AscendIcon name={getRankIconName(result.new_rank)} size={16} />
            RANK UP → Rank {result.new_rank}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="ascend-cta-primary w-full"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
