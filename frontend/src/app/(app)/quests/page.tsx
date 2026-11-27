"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getCategoryIcon, getCategoryColor, formatNumber } from "@/lib/utils";
import type { QuestTemplate, UserQuest } from "@/lib/types";

export default function QuestsPage() {
  const [available, setAvailable] = useState<QuestTemplate[]>([]);
  const [active, setActive] = useState<UserQuest[]>([]);
  const [tab, setTab] = useState<"DAILY" | "WEEKLY">("DAILY");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [avail, act] = await Promise.all([
        api.getAvailableQuests(tab),
        api.getActiveQuests(tab),
      ]);
      setAvailable(avail);
      setActive(act);
    } catch (err) {
      console.error("Quest fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tab]);

  const handleAccept = async (templateId: string) => {
    setAccepting(templateId);
    try {
      await api.acceptQuest(templateId);
      await fetchData();
    } catch (err) {
      console.error("Accept error:", err);
    } finally {
      setAccepting(null);
    }
  };

  const getDiffBadge = (diff: string | null) => {
    if (!diff) return null;
    const styles: Record<string, string> = {
      EASY: "bg-green-500/20 text-green-300 border-green-500/30",
      MEDIUM: "bg-amber-500/20 text-amber-300 border-amber-500/30",
      HARD: "bg-red-500/20 text-red-300 border-red-500/30",
    };
    return (
      <span
        className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${styles[diff] ?? ""}`}
      >
        {diff}
      </span>
    );
  };

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-black text-white tracking-wide">
        📜 Quests
      </h1>

      {/* Tab selector */}
      <div className="flex gap-2">
        {(["DAILY", "WEEKLY"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg font-semibold text-sm transition-all ${
              tab === t
                ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25"
                : "bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700"
            }`}
          >
            {t === "DAILY" ? "⚔️ Daily" : "🏆 Weekly"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-5 bg-gray-800 rounded w-1/3 mb-3" />
              <div className="h-3 bg-gray-800 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Active Quests */}
          {active.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
                Active ({active.length})
              </h2>
              <div className="space-y-3">
                {active.map((quest) => {
                  const pct = Math.min(100, (quest.progress / quest.target) * 100);
                  const catColor = getCategoryColor(quest.template.category);
                  return (
                    <div
                      key={quest.id}
                      className={`card border-l-4 ${
                        quest.completed
                          ? "border-l-green-500"
                          : `border-l-${catColor}-500`
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span>{getCategoryIcon(quest.template.category)}</span>
                          <div>
                            <h3 className="font-bold text-white">
                              {quest.template.title}
                            </h3>
                            <p className="text-xs text-gray-400">
                              {quest.template.description}
                            </p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className="text-cyan-400 font-bold text-sm">
                            +{quest.template.xp_reward} XP
                          </span>
                          {getDiffBadge(quest.template.difficulty_tag)}
                        </div>
                      </div>
                      <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            quest.completed
                              ? "bg-green-500"
                              : "bg-gradient-to-r from-blue-600 to-cyan-400"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1.5">
                        <span className="text-xs text-gray-500">
                          {quest.progress} / {quest.target}
                        </span>
                        {quest.completed ? (
                          <span className="text-xs text-green-400 font-semibold">
                            ✓ Complete
                          </span>
                        ) : (
                          <span className="text-xs text-gray-500">
                            Due: {quest.due_date}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Available Quests */}
          <div>
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Available Quests ({available.length})
            </h2>
            {available.length === 0 ? (
              <div className="card text-center py-8">
                <p className="text-gray-500">
                  All quests accepted! Complete them to earn XP.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {available.map((tmpl) => {
                  const isHigh = tmpl.xp_reward >= 150;
                  return (
                    <div
                      key={tmpl.id}
                      className={`card transition-all hover:border-gray-600 ${
                        isHigh ? "border-amber-700/40" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">
                            {getCategoryIcon(tmpl.category)}
                          </span>
                          <div>
                            <h3 className="font-bold text-white text-sm">
                              {tmpl.title}
                              {isHigh && (
                                <span className="ml-1.5 text-xs text-amber-400">
                                  ⭐ HIGH VALUE
                                </span>
                              )}
                            </h3>
                            <p className="text-xs text-gray-400">
                              {tmpl.description}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-cyan-400 font-bold text-sm">
                            +{tmpl.xp_reward} XP
                          </span>
                          {getDiffBadge(tmpl.difficulty_tag)}
                        </div>
                        <button
                          onClick={() => handleAccept(tmpl.id)}
                          disabled={accepting === tmpl.id}
                          className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
                        >
                          {accepting === tmpl.id ? "..." : "Accept"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
