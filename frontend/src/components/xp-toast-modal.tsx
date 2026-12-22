"use client";

import { formatNumber } from "@/lib/utils";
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
    ? "Milestone Completed!"
    : isPartial
    ? `Progress Saved (${pct}%)`
    : "Quest Completed!";

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="card-glow w-full max-w-md space-y-4 border-cyan-500/40 shadow-2xl shadow-cyan-950/50">
        <div className="text-center">
          <div className="text-4xl mb-2">
            {result.level_up
              ? "🎉"
              : result.rank_up
              ? "👑"
              : isPartial
              ? "📈"
              : "⚡"}
          </div>
          <h2 className="text-xl font-black text-white">{heading}</h2>
          <p className="text-xs text-gray-400 mt-1">
            {result.quest.payload?.title ?? result.quest.topic_tag ?? "Quest"}
          </p>
        </div>

        {/* Real Total XP Breakdown */}
        {result.already_completed ? (
          <div className="bg-gray-800/70 border border-gray-700 rounded-lg p-3 text-center text-sm text-gray-300">
            No extra XP awarded — this progress was already logged.
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="bg-cyan-950/40 border border-cyan-700/40 rounded-lg p-3.5 text-center">
              <p className="text-[11px] uppercase tracking-wider text-cyan-300/80 font-semibold">
                {result.quest.section === "FRONTIER"
                  ? "Milestone & Quest XP"
                  : "Quest Total XP (Activity + Bonus)"}
              </p>
              <p className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-cyan-200 mt-0.5">
                +{formatNumber(result.quest_total_xp)} XP
              </p>
              {result.quest.section !== "FRONTIER" && (
                <p className="text-xs text-gray-400 mt-1">
                  Activity: +{formatNumber(result.activity_xp_delta)} XP • Quest
                  Bonus: +{formatNumber(result.quest_bonus_delta)} XP
                </p>
              )}
            </div>

            {result.daily_bonus_xp > 0 && (
              <div className="bg-emerald-950/40 border border-emerald-600/40 rounded-lg p-3 flex items-center justify-between text-sm">
                <span className="text-emerald-300 font-semibold">
                  🔥 Daily All-Quests Bonus
                </span>
                <span className="text-emerald-200 font-black">
                  +{formatNumber(result.daily_bonus_xp)} XP
                </span>
              </div>
            )}

            {result.achievements_earned.length > 0 && (
              <div className="bg-yellow-950/35 border border-yellow-600/40 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-yellow-300">
                  <span>🏆 Achievements Unlocked</span>
                  <span>+{formatNumber(result.achievements_xp)} XP</span>
                </div>
                {result.achievements_earned.map((ach) => (
                  <div
                    key={ach.key}
                    className="flex items-center justify-between text-sm text-yellow-100"
                  >
                    <span>
                      {ach.icon} {ach.title}
                    </span>
                    <span className="text-xs font-bold text-yellow-300">
                      +{formatNumber(ach.xp_reward)} XP
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(result.daily_bonus_xp > 0 || result.achievements_xp > 0) && (
              <div className="flex items-center justify-between text-xs text-gray-400 pt-1 px-1 border-t border-gray-800">
                <span>Total added to Today&apos;s XP</span>
                <span className="font-bold text-white">
                  +{formatNumber(result.total_xp_gained)} XP
                </span>
              </div>
            )}
          </div>
        )}

        {result.level_up && (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-lg p-2.5 text-center text-sm font-bold text-amber-300">
            🆙 LEVEL UP → Level {result.new_level}
          </div>
        )}
        {result.rank_up && (
          <div className="bg-purple-500/15 border border-purple-500/40 rounded-lg p-2.5 text-center text-sm font-bold text-purple-300">
            👑 RANK UP → Rank {result.new_rank}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="btn-primary w-full cursor-pointer"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
