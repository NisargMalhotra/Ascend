"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { formatNumber, getDifficultyBadgeClass } from "@/lib/utils";
import GymQuestCard from "@/components/gym-quest-card";
import FrontierTab from "@/components/frontier-tab";
import QuestCompletionModal from "@/components/xp-toast-modal";
import AscendIcon, { type AscendIconName } from "@/components/ascend-icon";
import AmbientQuote from "@/components/ambient-quote";
import type {
  ExerciseLogInput,
  FrontierOverviewResponse,
  QuestCompleteResponse,
  QuestSection,
  TodayQuestsResponse,
  UserQuest,
} from "@/lib/types";

const TABS: { key: QuestSection; label: string; icon: AscendIconName }[] = [
  { key: "GYM", label: "Gym", icon: "cat_fitness" },
  { key: "ACADEMICS", label: "Academics", icon: "cat_study" },
  { key: "HOBBIES", label: "Hobbies", icon: "cat_hobby" },
  { key: "FRONTIER", label: "Frontier", icon: "ui_goal" },
];

function TaskQuestCard({
  quest,
  icon,
  accentToken,
  submitting,
  onComplete,
}: {
  quest: UserQuest;
  icon: AscendIconName;
  accentToken: string;
  submitting: boolean;
  onComplete: (ratio: number) => Promise<void>;
}) {
  const p = quest.payload || {};
  const pct = Math.round((quest.completion_ratio || 0) * 100);
  const diff = p.difficulty_tag || null;

  return (
    <div
      className="ascend-ledger p-4 sm:p-5 space-y-4 border-l-4"
      style={{ borderLeftColor: accentToken }}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <AscendIcon name={icon} size={20} className="text-[var(--accent)]" />
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text)]">
              {p.title || quest.topic_tag || "Quest"}
            </h2>
            {diff && (
              <span className={`ascend-chip ${getDifficultyBadgeClass(diff)}`}>
                {diff}
              </span>
            )}
            {quest.completed && (
              <span className="ascend-chip text-[var(--success)] border-[var(--success)]">
                <AscendIcon name="ui_check" size={11} />
                COMPLETED
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-[var(--muted)]">
            {p.subject_or_hobby_label ? `${p.subject_or_hobby_label} • ` : ""}
            {p.estimated_minutes ? `~${p.estimated_minutes} min` : ""}
            {quest.topic_tag ? ` • ${quest.topic_tag}` : ""}
          </p>
        </div>

        <div className="sm:text-right flex-shrink-0 bg-[var(--surface2)] border border-[var(--border)] px-3 py-2">
          <p className="font-mono text-base sm:text-lg font-extrabold text-[var(--accent)] leading-tight tabular-nums">
            {quest.completed
              ? `${formatNumber(quest.total_xp_earned)} XP earned`
              : `~${formatNumber(quest.estimated_total_xp)} XP total`}
          </p>
          <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
            {formatNumber(quest.estimated_activity_xp)} act +{" "}
            {formatNumber(quest.quest_bonus_xp)} bonus
          </p>
          {!quest.completed && quest.total_xp_earned > 0 && (
            <p className="font-mono text-[11px] text-[var(--success)] mt-0.5 tabular-nums">
              Earned so far: {formatNumber(quest.total_xp_earned)} XP ({pct}%)
            </p>
          )}
        </div>
      </div>

      {/* Detailed concrete task */}
      <div className="space-y-3 bg-[var(--surface2)] border border-[var(--border)] p-4 text-sm">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] font-bold text-[var(--muted)]">
            Task
          </p>
          <p className="text-[var(--text)] mt-0.5">{p.task || p.description}</p>
        </div>
        {p.expected_output && (
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] font-bold text-[var(--muted)]">
              Expected Output
            </p>
            <p className="text-[var(--text)] mt-0.5">{p.expected_output}</p>
          </div>
        )}
        {p.done_criteria && (
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] font-bold text-[var(--success)]">
              What Counts As Done
            </p>
            <p className="text-[var(--text)] mt-0.5">{p.done_criteria}</p>
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="ascend-xp-rail">
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${Math.min(100, pct)}%`,
              backgroundColor: quest.completed ? "var(--success)" : accentToken,
            }}
          />
        </div>
        <p className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
          Progress: {pct}%
        </p>
      </div>

      {!quest.completed && (
        <div className="flex flex-col sm:flex-row gap-2.5">
          {pct < 50 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onComplete(0.5)}
              className="ascend-cta-secondary flex-1"
            >
              {submitting ? "Saving..." : "Log 50% Progress"}
            </button>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => onComplete(1.0)}
            className="ascend-cta-primary flex-1"
          >
            <AscendIcon name="ui_check" size={16} />
            {submitting ? "Saving..." : "Mark Complete"}
          </button>
        </div>
      )}
    </div>
  );
}

function QuestsContent() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("tab")?.toUpperCase() as QuestSection | undefined;
  const initialTab: QuestSection =
    initialParam && TABS.some((t) => t.key === initialParam)
      ? initialParam
      : "GYM";

  const [tab, setTab] = useState<QuestSection>(initialTab);
  const [today, setToday] = useState<TodayQuestsResponse | null>(null);
  const [frontier, setFrontier] = useState<FrontierOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [frontierBusy, setFrontierBusy] = useState<string | null>(null);
  const [popup, setPopup] = useState<QuestCompleteResponse | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [todayData, frontierData] = await Promise.all([
        api.getTodayQuests(),
        api.getFrontierOverview(),
      ]);
      setToday(todayData);
      setFrontier(frontierData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [todayData, frontierData] = await Promise.all([
          api.getTodayQuests(),
          api.getFrontierOverview(),
        ]);
        if (!active) return;
        setToday(todayData);
        setFrontier(frontierData);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load quests.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCompleteGym = async (
    questId: string,
    payload: {
      completed_exercises: string[];
      completion_ratio?: number;
      sets_data?: ExerciseLogInput[];
    }
  ) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await api.completeQuest(questId, payload);
      setPopup(res);
      await loadAll();
      return res;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save workout progress."
      );
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteTask = async (questId: string, ratio: number) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await api.completeQuest(questId, { completion_ratio: ratio });
      setPopup(res);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete quest.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFrontierAccept = async (frontierKey: string) => {
    setFrontierBusy(`accept:${frontierKey}`);
    setError("");
    try {
      await api.acceptFrontier(frontierKey);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to accept Frontier quest."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const handleFrontierSwap = async (questId: string, newKey: string) => {
    setFrontierBusy(`swap:${questId}:${newKey}`);
    setError("");
    try {
      await api.swapFrontier(questId, newKey);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to swap Frontier quest."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const handleFrontierMilestone = async (questId: string, msIndex: number) => {
    setFrontierBusy(`ms:${questId}:${msIndex}`);
    setError("");
    try {
      const res = await api.completeFrontierMilestone(questId, msIndex);
      setPopup(res);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete milestone."
      );
    } finally {
      setFrontierBusy(null);
    }
  };

  const sectionQuest = (sec: "GYM" | "ACADEMICS" | "HOBBIES") =>
    today?.quests.find((q) => q.section === sec) ?? null;

  const budgetPct = today
    ? Math.min(
        100,
        Math.round(
          (today.time_budget.total_estimated_minutes /
            Math.max(1, today.time_budget.daily_time_minutes)) *
            100
        )
      )
    : 0;

  return (
    <div className="w-full space-y-5">
      <header className="ascend-panel px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <AscendIcon name="nav_quests" size={22} className="text-[var(--accent)]" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-[var(--text)] leading-none">
              Quests
            </h1>
            {today && (
              <p className="font-mono text-[11px] text-[var(--muted)] mt-1 truncate">
                {today.local_date} ({today.weekday.toUpperCase()}) • {today.timezone}
              </p>
            )}
          </div>
        </div>
        {today && (
          <span
            className={`ascend-chip py-1 px-2.5 self-start sm:self-auto ${
              today.daily_bonus_earned
                ? "text-[var(--success)] border-[var(--success)]"
                : "text-[var(--accent2)] border-[var(--accent2)]"
            }`}
          >
            <AscendIcon name={today.daily_bonus_earned ? "ui_check" : "ui_goal"} size={11} />
            {today.daily_bonus_earned
              ? `Daily Bonus Earned +${today.daily_bonus_xp} XP`
              : `Daily All-Clear Bonus +${today.daily_bonus_xp} XP`}
          </span>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.75fr)_minmax(240px,0.9fr)] gap-5 items-start">
        {/* LEFT: Tabs & Active Quest */}
        <section className="space-y-4 min-w-0">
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
              <p className="text-xs sm:text-sm text-[var(--danger)] flex items-center gap-2">
                <AscendIcon name="ui_warning" size={16} />
                <span>{error}</span>
              </p>
              <button
                type="button"
                onClick={loadAll}
                className="ascend-cta-secondary min-h-[38px] text-xs px-3 flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="ascend-panel p-5 animate-pulse space-y-3">
              <div className="h-5 bg-[var(--surface2)] w-1/3" />
              <div className="h-4 bg-[var(--surface2)] w-2/3" />
              <div className="h-32 bg-[var(--surface2)]" />
            </div>
          ) : error && !today ? null : tab === "GYM" ? (
            sectionQuest("GYM") ? (
              <GymQuestCard
                key={sectionQuest("GYM")!.id}
                quest={sectionQuest("GYM")!}
                submitting={submitting}
                onSaveProgress={(payload) =>
                  handleCompleteGym(sectionQuest("GYM")!.id, payload)
                }
              />
            ) : (
              <div className="ascend-panel text-center py-10 px-4 space-y-3">
                <p className="text-[var(--text)] font-bold">
                  No gym quest scheduled today
                </p>
                <Link href="/onboarding?edit=1" className="ascend-cta-secondary">
                  Configure weekly split →
                </Link>
              </div>
            )
          ) : tab === "ACADEMICS" ? (
            sectionQuest("ACADEMICS") ? (
              <TaskQuestCard
                quest={sectionQuest("ACADEMICS")!}
                icon="cat_study"
                accentToken="var(--accent)"
                submitting={submitting}
                onComplete={(ratio) =>
                  handleCompleteTask(sectionQuest("ACADEMICS")!.id, ratio)
                }
              />
            ) : (
              <div className="ascend-panel text-center py-10 px-4 space-y-3">
                <p className="text-[var(--text)] font-bold">
                  No academic subjects active
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Add subjects in preferences to generate daily academic quests.
                </p>
                <Link href="/onboarding?edit=1" className="ascend-cta-secondary">
                  Edit preferences →
                </Link>
              </div>
            )
          ) : tab === "HOBBIES" ? (
            sectionQuest("HOBBIES") ? (
              <TaskQuestCard
                quest={sectionQuest("HOBBIES")!}
                icon="cat_hobby"
                accentToken="var(--accent2)"
                submitting={submitting}
                onComplete={(ratio) =>
                  handleCompleteTask(sectionQuest("HOBBIES")!.id, ratio)
                }
              />
            ) : (
              <div className="ascend-panel text-center py-10 px-4 space-y-3">
                <p className="text-[var(--text)] font-bold">
                  No hobbies configured yet
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Pick the hobbies you actually practice — unrelated quests will never appear.
                </p>
                <Link href="/onboarding?edit=1" className="ascend-cta-secondary">
                  Edit preferences →
                </Link>
              </div>
            )
          ) : frontier ? (
            <FrontierTab
              data={frontier}
              busyKey={frontierBusy}
              onAccept={handleFrontierAccept}
              onSwap={handleFrontierSwap}
              onCompleteMilestone={handleFrontierMilestone}
            />
          ) : (
            <div className="ascend-panel text-center py-10 text-[var(--muted)] text-sm">
              Unable to load Frontier quests.
            </div>
          )}
        </section>

        {/* RIGHT: Session Budget & Notes */}
        <aside className="flex flex-col gap-4 min-w-0">
          {today && (
            <div className="ascend-panel p-4 space-y-3">
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                Daily Time Budget
              </p>
              <div className="flex items-baseline gap-2">
                <strong className="font-mono text-2xl font-extrabold text-[var(--text)] tabular-nums">
                  {today.time_budget.total_estimated_minutes}
                </strong>
                <span className="font-mono text-xs text-[var(--muted)]">
                  / {today.time_budget.daily_time_minutes} min
                </span>
              </div>
              <div className="ascend-xp-rail">
                <div className="ascend-xp-fill" style={{ width: `${budgetPct}%` }} />
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                {today.quests.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      if (
                        q.section === "GYM" ||
                        q.section === "ACADEMICS" ||
                        q.section === "HOBBIES"
                      ) {
                        setTab(q.section);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2 text-xs py-1.5 px-2 bg-[var(--surface2)] border border-[var(--border)] hover:border-[var(--accent)] cursor-pointer text-left"
                  >
                    <span className="font-semibold text-[var(--text)] truncate">
                      {q.section}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold flex-shrink-0 ${
                        q.completed
                          ? "text-[var(--success)]"
                          : q.payload?.is_rest_day
                          ? "text-[var(--accent2)]"
                          : "text-[var(--muted)]"
                      }`}
                    >
                      {q.completed
                        ? "DONE"
                        : q.payload?.is_rest_day
                        ? "REST"
                        : `${q.payload?.estimated_minutes ?? 0}m`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {today && today.time_budget.notes.length > 0 && (
            <div className="ascend-panel p-4 space-y-2">
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--muted)] flex items-center gap-1.5">
                <AscendIcon name="ui_info" size={13} className="text-[var(--accent)]" />
                Scheduling Notes
              </p>
              <div className="space-y-1.5 text-xs text-[var(--muted)]">
                {today.time_budget.notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            </div>
          )}

          <div className="ascend-panel p-4 space-y-2">
            <Link href="/add" className="ascend-cta-secondary w-full text-xs">
              + Log Activity Manually
            </Link>
            <Link href="/onboarding?edit=1" className="ascend-cta-ghost w-full text-xs">
              Edit Preferences &amp; Split
            </Link>
          </div>
        </aside>
      </div>

      <AmbientQuote className="text-lg sm:text-[24px] max-w-[740px] pt-1" />

      {popup && (
        <QuestCompletionModal result={popup} onClose={() => setPopup(null)} />
      )}
    </div>
  );
}

export default function QuestsPage() {
  return (
    <Suspense fallback={<div className="ascend-panel animate-pulse h-48 w-full" />}>
      <QuestsContent />
    </Suspense>
  );
}
