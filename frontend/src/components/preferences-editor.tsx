"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ThemePicker from "./theme-picker";
import AscendIcon, { type AscendIconName } from "./ascend-icon";
import { resolveTheme, type ThemeKey } from "@/lib/themes";
import type {
  ExperienceLevel,
  GymGoal,
  HobbyPreference,
  OnboardingCatalog,
  SubjectPreference,
  UserPreferences,
} from "@/lib/types";

const WEEKDAY_LABELS: { key: string; label: string }[] = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const STEPS: { id: number; title: string; icon: AscendIconName }[] = [
  { id: 0, title: "Theme", icon: "ui_theme" },
  { id: 1, title: "Goals & Time", icon: "ui_goal" },
  { id: 2, title: "Academics", icon: "cat_study" },
  { id: 3, title: "Gym Profile", icon: "cat_fitness" },
  { id: 4, title: "Weekly Split", icon: "ui_calendar" },
  { id: 5, title: "Hobbies", icon: "cat_hobby" },
];

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

interface PreferencesEditorProps {
  catalog: OnboardingCatalog;
  initialPreferences: UserPreferences;
  isEditing: boolean;
  onSave: (prefs: UserPreferences) => Promise<void>;
}

function Chip({
  selected,
  accentToken = "var(--accent)",
  onClick,
  children,
}: {
  selected: boolean;
  accentToken?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[40px] px-3 py-1.5 text-sm font-medium border transition-colors cursor-pointer"
      style={{
        borderColor: selected ? accentToken : "var(--border)",
        backgroundColor: selected
          ? `color-mix(in srgb, ${accentToken} 14%, var(--surface))`
          : "var(--surface2)",
        color: selected ? "var(--text)" : "var(--muted)",
      }}
    >
      {children}
    </button>
  );
}

export default function PreferencesEditor({
  catalog,
  initialPreferences,
  isEditing,
  onSave,
}: PreferencesEditorProps) {
  const [step, setStep] = useState(0);
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey>(
    resolveTheme(initialPreferences.theme)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const detectedTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  const [timezone, setTimezone] = useState(
    initialPreferences.timezone && initialPreferences.timezone !== "UTC"
      ? initialPreferences.timezone
      : isEditing
      ? initialPreferences.timezone || detectedTz
      : detectedTz
  );
  const [goals, setGoals] = useState<string[]>(initialPreferences.goals || []);
  const [identityTarget, setIdentityTarget] = useState(
    initialPreferences.identity_target || ""
  );
  const [dailyTimeMinutes, setDailyTimeMinutes] = useState(
    initialPreferences.daily_time_minutes || 90
  );

  const [subjects, setSubjects] = useState<SubjectPreference[]>(
    initialPreferences.academic_subjects || []
  );
  const [customSubjectName, setCustomSubjectName] = useState("");
  const [customSubjectLevel, setCustomSubjectLevel] =
    useState<ExperienceLevel>("beginner");
  const [customSubjectGoal, setCustomSubjectGoal] = useState("");
  const [customSubjectTarget, setCustomSubjectTarget] = useState("");

  const [gymExperience, setGymExperience] = useState<ExperienceLevel>(
    initialPreferences.gym_experience || "beginner"
  );
  const [gymGoal, setGymGoal] = useState<GymGoal>(
    initialPreferences.gym_goal || "general_fitness"
  );
  const [equipment, setEquipment] = useState<string[]>(
    initialPreferences.equipment?.length
      ? initialPreferences.equipment
      : ["bodyweight"]
  );
  const [gymDaysPerWeek, setGymDaysPerWeek] = useState(
    initialPreferences.gym_days_per_week || 5
  );
  const [gymSessionMinutes, setGymSessionMinutes] = useState(
    initialPreferences.gym_session_minutes || 45
  );
  const [injuries, setInjuries] = useState<string[]>(
    initialPreferences.injuries || []
  );

  const [weeklySplit, setWeeklySplit] = useState<Record<string, string>>({
    ...catalog.default_weekly_split,
    ...(initialPreferences.weekly_split || {}),
  });

  const [hobbies, setHobbies] = useState<HobbyPreference[]>(
    initialPreferences.hobbies || []
  );
  const [customHobbyName, setCustomHobbyName] = useState("");
  const [customHobbyLevel, setCustomHobbyLevel] =
    useState<ExperienceLevel>("beginner");
  const [customHobbyGoal, setCustomHobbyGoal] = useState("");

  const [curiosities, setCuriosities] = useState<string[]>(
    initialPreferences.curiosities || []
  );
  const [customCuriosity, setCustomCuriosity] = useState("");

  const [dislikes, setDislikes] = useState<string[]>(
    initialPreferences.dislikes || []
  );
  const [customDislike, setCustomDislike] = useState("");

  const timezoneChoices = useMemo(() => {
    const set = new Set([detectedTz, timezone, ...COMMON_TIMEZONES]);
    return Array.from(set).filter(Boolean).sort();
  }, [detectedTz, timezone]);

  const nonRestDaysCount = useMemo(
    () =>
      WEEKDAY_LABELS.filter((d) => weeklySplit[d.key] && weeklySplit[d.key] !== "rest")
        .length,
    [weeklySplit]
  );

  const toggleStringItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    item: string
  ) => {
    setter((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const toggleCatalogSubject = (key: string, label: string) => {
    if (subjects.some((s) => s.key === key)) {
      setSubjects(subjects.filter((s) => s.key !== key));
    } else {
      setSubjects([
        ...subjects,
        {
          key,
          label,
          is_custom: false,
          current_level: "beginner",
          goal: "",
          target: "",
        },
      ]);
    }
  };

  const addCustomSubject = () => {
    setError("");
    const label = customSubjectName.trim();
    const goal = customSubjectGoal.trim();
    const key = slugify(label);
    if (!label || !key) {
      setError("Enter a name for your custom subject.");
      return;
    }
    if (!goal) {
      setError(
        `Tell us what you want to achieve in "${label}" so quests stay concrete.`
      );
      return;
    }
    if (subjects.some((s) => s.key === key)) {
      setError(`"${label}" is already in your subject list.`);
      return;
    }
    setSubjects([
      ...subjects,
      {
        key,
        label,
        is_custom: true,
        current_level: customSubjectLevel,
        goal,
        target: customSubjectTarget.trim(),
      },
    ]);
    setCustomSubjectName("");
    setCustomSubjectGoal("");
    setCustomSubjectTarget("");
    setCustomSubjectLevel("beginner");
  };

  const updateSubjectField = (
    key: string,
    patch: Partial<SubjectPreference>
  ) => {
    setSubjects(subjects.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const toggleCatalogHobby = (key: string, label: string) => {
    setError("");
    if (hobbies.some((h) => h.key === key)) {
      setHobbies(hobbies.filter((h) => h.key !== key));
    } else {
      if (dislikes.includes(key)) {
        setDislikes(dislikes.filter((d) => d !== key));
      }
      setHobbies([
        ...hobbies,
        {
          key,
          label,
          is_custom: false,
          current_level: "beginner",
          goal: "",
        },
      ]);
    }
  };

  const addCustomHobby = () => {
    setError("");
    const label = customHobbyName.trim();
    const goal = customHobbyGoal.trim();
    const key = slugify(label);
    if (!label || !key) {
      setError("Enter a name for your custom hobby.");
      return;
    }
    if (!goal) {
      setError(
        `Tell us what you want to achieve in "${label}" so quests stay concrete.`
      );
      return;
    }
    if (hobbies.some((h) => h.key === key)) {
      setError(`"${label}" is already in your hobby list.`);
      return;
    }
    if (dislikes.includes(key)) {
      setError(`"${label}" is in your dislikes list. Remove it there first.`);
      return;
    }
    setHobbies([
      ...hobbies,
      {
        key,
        label,
        is_custom: true,
        current_level: customHobbyLevel,
        goal,
      },
    ]);
    setCustomHobbyName("");
    setCustomHobbyGoal("");
    setCustomHobbyLevel("beginner");
  };

  const updateHobbyField = (key: string, patch: Partial<HobbyPreference>) => {
    setHobbies(hobbies.map((h) => (h.key === key ? { ...h, ...patch } : h)));
  };

  const addCustomCuriosity = () => {
    const key = slugify(customCuriosity);
    if (!key) return;
    if (dislikes.includes(key)) {
      setError("That item is marked as disliked. Remove it from dislikes first.");
      return;
    }
    if (!curiosities.includes(key)) {
      setCuriosities([...curiosities, key]);
    }
    setCustomCuriosity("");
    setError("");
  };

  const addCustomDislike = () => {
    const key = slugify(customDislike);
    if (!key) return;
    if (hobbies.some((h) => h.key === key) || curiosities.includes(key)) {
      setError("Remove that item from hobbies or curiosities before disliking it.");
      return;
    }
    if (!dislikes.includes(key)) {
      setDislikes([...dislikes, key]);
    }
    setCustomDislike("");
    setError("");
  };

  const validateStep = (targetStep: number): boolean => {
    setError("");
    if (targetStep === 1) {
      if (!timezone.trim()) {
        setError("Please select your timezone.");
        return false;
      }
      if (dailyTimeMinutes < 15 || dailyTimeMinutes > 600) {
        setError("Daily time available must be between 15 and 600 minutes.");
        return false;
      }
    }
    if (targetStep === 2) {
      const missingCustom = subjects.find((s) => s.is_custom && !s.goal.trim());
      if (missingCustom) {
        setError(
          `Custom subject "${missingCustom.label}" needs a goal describing what you want to achieve.`
        );
        return false;
      }
    }
    if (targetStep === 3) {
      if (nonRestDaysCount > 0 && gymSessionMinutes > dailyTimeMinutes) {
        setError(
          `Gym session length (${gymSessionMinutes} min) cannot exceed your daily time budget (${dailyTimeMinutes} min).`
        );
        return false;
      }
    }
    if (targetStep === 5) {
      const missingCustom = hobbies.find((h) => h.is_custom && !h.goal.trim());
      if (missingCustom) {
        setError(
          `Custom hobby "${missingCustom.label}" needs a goal describing what you want to achieve.`
        );
        return false;
      }
      const dislikeSet = new Set(dislikes);
      const conflictHobby = hobbies.find((h) => dislikeSet.has(h.key));
      if (conflictHobby) {
        setError(`"${conflictHobby.label}" cannot be in both hobbies and dislikes.`);
        return false;
      }
      const conflictCuriosity = curiosities.find((c) => dislikeSet.has(c));
      if (conflictCuriosity) {
        setError(`"${conflictCuriosity}" cannot be in both curiosities and dislikes.`);
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(5, s + 1));
  };

  const handleSubmit = async () => {
    for (let s = 1; s <= 5; s++) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        timezone: timezone.trim(),
        goals,
        identity_target: identityTarget.trim(),
        academic_subjects: subjects,
        gym_experience: gymExperience,
        gym_goal: gymGoal,
        equipment: equipment.length ? equipment : ["bodyweight"],
        gym_days_per_week: gymDaysPerWeek,
        gym_session_minutes: gymSessionMinutes,
        injuries,
        weekly_split: weeklySplit,
        hobbies,
        curiosities,
        dislikes,
        daily_time_minutes: dailyTimeMinutes,
        theme: selectedTheme,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-6 px-4">
      <header className="ascend-panel px-5 py-4 flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
            {isEditing ? "Player Build Configuration" : "Onboarding Setup"}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text)] mt-0.5">
            {isEditing ? "Edit Your Build" : "Build Your Character"}
          </h1>
          <p className="text-[var(--muted)] text-xs sm:text-sm mt-1">
            {isEditing
              ? "Updating preferences changes future quests only. Your XP history stays untouched."
              : "Quests will match only what you pick here — no random guitar quests if you don't play guitar."}
          </p>
        </div>
        {isEditing && (
          <Link href="/profile" className="ascend-cta-secondary text-xs flex-shrink-0">
            Cancel
          </Link>
        )}
      </header>

      {/* Stepper */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {STEPS.map((s) => {
          const isCurrent = s.id === step;
          const isDone = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (isEditing || s.id <= step || validateStep(step)) {
                  setStep(s.id);
                }
              }}
              className="min-h-[54px] border px-2 py-2 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              style={{
                borderColor: isCurrent
                  ? "var(--accent)"
                  : isDone
                  ? "var(--accent2)"
                  : "var(--border)",
                backgroundColor: isCurrent
                  ? "color-mix(in srgb, var(--accent) 14%, var(--surface))"
                  : "var(--surface-a)",
                color: isCurrent
                  ? "var(--accent)"
                  : isDone
                  ? "var(--text)"
                  : "var(--muted)",
              }}
            >
              <AscendIcon name={s.icon} size={17} />
              <span className="font-mono text-[10px] font-bold hidden sm:block truncate max-w-full">
                {s.title}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[var(--danger)] p-3 text-[var(--danger)] text-sm flex items-center gap-2"
          style={{ backgroundColor: "color-mix(in srgb, var(--danger) 12%, var(--surface))" }}
        >
          <AscendIcon name="ui_warning" size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Step Body */}
      <div className="ascend-ledger p-5 sm:p-6 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Choose Your World Theme
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Pick one of 7 visual themes — the living background previews right behind this setup. Switch anytime from Profile.
              </p>
            </div>
            <ThemePicker
              persist={false}
              showMotionSwitch
              onChange={(key) => setSelectedTheme(key)}
            />
          </div>
        )}

        {step === 1 && (
          <>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Goals &amp; Daily Time
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Choose what you are working toward and how much time you have on a normal day.
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-2">
                Main Goals
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.goals.map((g) => (
                  <Chip
                    key={g.key}
                    selected={goals.includes(g.key)}
                    onClick={() => toggleStringItem(setGoals, g.key)}
                  >
                    {g.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pref-identity" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                Who do you want to become?
              </label>
              <textarea
                id="pref-identity"
                value={identityTarget}
                onChange={(e) => setIdentityTarget(e.target.value)}
                rows={3}
                maxLength={300}
                className="input-field w-full"
                placeholder="e.g. A confident systems engineer who trains consistently and ships creative side projects."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-daily-min" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Daily Time Available (minutes)
                </label>
                <input
                  id="pref-daily-min"
                  type="number"
                  min={15}
                  max={600}
                  value={dailyTimeMinutes}
                  onChange={(e) =>
                    setDailyTimeMinutes(parseInt(e.target.value, 10) || 15)
                  }
                  className="input-field w-full font-mono"
                />
                <p className="text-xs text-[var(--muted)] mt-1">
                  Today&apos;s generated quests will fit inside this budget.
                </p>
              </div>
              <div>
                <label htmlFor="pref-tz" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Local Timezone
                </label>
                <select
                  id="pref-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="input-field w-full font-mono"
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[var(--muted)] mt-1">
                  Used for your weekday gym split and daily reset.
                </p>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Academic Subjects &amp; Targets
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Pick subjects you actually study. For custom subjects, include your level and goal so quests stay concrete.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {catalog.academic_subjects.map((opt) => (
                <Chip
                  key={opt.key}
                  selected={subjects.some((s) => s.key === opt.key)}
                  onClick={() => toggleCatalogSubject(opt.key, opt.label)}
                >
                  {opt.label}
                </Chip>
              ))}
            </div>

            {subjects.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                  Selected Subjects ({subjects.length})
                </h3>
                {subjects.map((subj) => (
                  <div
                    key={subj.key}
                    className="bg-[var(--surface2)] border border-[var(--border)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text)] text-sm">
                        {subj.label}
                        {subj.is_custom && (
                          <span className="ml-2 font-mono text-[10px] text-[var(--accent)] uppercase">
                            custom
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjects(subjects.filter((s) => s.key !== subj.key))
                        }
                        className="font-mono text-xs text-[var(--danger)] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={subj.current_level}
                        onChange={(e) =>
                          updateSubjectField(subj.key, {
                            current_level: e.target.value as ExperienceLevel,
                          })
                        }
                        className="input-field py-2 text-sm"
                      >
                        {catalog.experience_levels.map((lvl) => (
                          <option key={lvl.key} value={lvl.key}>
                            {lvl.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={subj.goal}
                        onChange={(e) =>
                          updateSubjectField(subj.key, { goal: e.target.value })
                        }
                        placeholder={
                          subj.is_custom ? "Goal (required)" : "Goal (optional)"
                        }
                        className="input-field py-2 text-sm sm:col-span-2"
                      />
                    </div>
                    <input
                      type="text"
                      value={subj.target}
                      onChange={(e) =>
                        updateSubjectField(subj.key, { target: e.target.value })
                      }
                      placeholder="Target (e.g. 2 problems/session, exam in 3 weeks)"
                      className="input-field py-2 text-sm w-full"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="bg-[var(--surface2)] border border-dashed border-[var(--border)] p-4 space-y-3">
              <h3 className="font-display text-sm font-bold text-[var(--text)]">
                Add a Custom Subject
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customSubjectName}
                  onChange={(e) => setCustomSubjectName(e.target.value)}
                  placeholder="Subject name (e.g. Compiler Design)"
                  className="input-field py-2 text-sm"
                />
                <select
                  value={customSubjectLevel}
                  onChange={(e) =>
                    setCustomSubjectLevel(e.target.value as ExperienceLevel)
                  }
                  className="input-field py-2 text-sm"
                >
                  {catalog.experience_levels.map((lvl) => (
                    <option key={lvl.key} value={lvl.key}>
                      Current level: {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={customSubjectGoal}
                onChange={(e) => setCustomSubjectGoal(e.target.value)}
                placeholder="What do you want to achieve? (required)"
                className="input-field py-2 text-sm w-full"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customSubjectTarget}
                  onChange={(e) => setCustomSubjectTarget(e.target.value)}
                  placeholder="Target pace (optional, e.g. 1 chapter/week)"
                  className="input-field py-2 text-sm flex-1"
                />
                <button
                  type="button"
                  onClick={addCustomSubject}
                  className="ascend-cta-secondary text-sm"
                >
                  + Add
                </button>
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Gym Profile
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Workouts match your experience, equipment, session length, and reported limitations.
              </p>
            </div>

            <div
              className="border border-[var(--warning)] p-3 text-xs text-[var(--text)] flex items-start gap-2"
              style={{ backgroundColor: "color-mix(in srgb, var(--warning) 10%, var(--surface))" }}
            >
              <AscendIcon name="ui_shield" size={16} className="text-[var(--warning)] mt-0.5" />
              <span>{catalog.safety_note}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-gym-exp" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Experience Level
                </label>
                <select
                  id="pref-gym-exp"
                  value={gymExperience}
                  onChange={(e) =>
                    setGymExperience(e.target.value as ExperienceLevel)
                  }
                  className="input-field w-full"
                >
                  {catalog.gym_experience.map((e) => (
                    <option key={e.key} value={e.key}>
                      {e.label}
                    </option>
                  ))}
                </select>
                {gymExperience === "beginner" && (
                  <p className="text-xs text-[var(--accent)] mt-1">
                    Beginners receive conservative volume and never get max-effort lifts.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="pref-gym-goal" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Training Goal
                </label>
                <select
                  id="pref-gym-goal"
                  value={gymGoal}
                  onChange={(e) => setGymGoal(e.target.value as GymGoal)}
                  className="input-field w-full"
                >
                  {catalog.gym_goals.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pref-gym-days" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Target Days per Week
                </label>
                <input
                  id="pref-gym-days"
                  type="number"
                  min={1}
                  max={7}
                  value={gymDaysPerWeek}
                  onChange={(e) =>
                    setGymDaysPerWeek(
                      Math.max(1, Math.min(7, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="input-field w-full font-mono"
                />
              </div>

              <div>
                <label htmlFor="pref-gym-len" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
                  Session Length (minutes)
                </label>
                <input
                  id="pref-gym-len"
                  type="number"
                  min={15}
                  max={180}
                  value={gymSessionMinutes}
                  onChange={(e) =>
                    setGymSessionMinutes(parseInt(e.target.value, 10) || 45)
                  }
                  className="input-field w-full font-mono"
                />
                <p className="text-xs text-[var(--muted)] mt-1">
                  Must fit within your {dailyTimeMinutes} min daily budget.
                </p>
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-2">
                Available Equipment
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.equipment.map((eq) => (
                  <Chip
                    key={eq.key}
                    selected={equipment.includes(eq.key)}
                    accentToken="var(--accent)"
                    onClick={() => toggleStringItem(setEquipment, eq.key)}
                  >
                    {eq.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-2">
                Injuries or Limitations (optional)
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.injuries.map((inj) => (
                  <Chip
                    key={inj.key}
                    selected={injuries.includes(inj.key)}
                    accentToken="var(--warning)"
                    onClick={() => toggleStringItem(setInjuries, inj.key)}
                  >
                    {inj.label}
                  </Chip>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Weekly Muscle Split
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Customize each day using your local timezone ({timezone}). Rest days never reduce momentum.
              </p>
            </div>

            <div className="space-y-2.5">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[var(--surface2)] border border-[var(--border)] p-3"
                >
                  <span className="font-display font-bold text-[var(--text)] w-32 text-sm">
                    {day.label}
                  </span>
                  <select
                    value={weeklySplit[day.key] || "rest"}
                    onChange={(e) =>
                      setWeeklySplit({
                        ...weeklySplit,
                        [day.key]: e.target.value,
                      })
                    }
                    className="input-field py-2 text-sm flex-1"
                  >
                    {catalog.split_options.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <p className="font-mono text-xs text-[var(--muted)]">
              Configured training days:{" "}
              <span className="text-[var(--accent)] font-bold">
                {nonRestDaysCount} / 7
              </span>{" "}
              (Rest days:{" "}
              <span className="text-[var(--success)] font-bold">
                {7 - nonRestDaysCount}
              </span>
              )
            </p>
          </>
        )}

        {step === 5 && (
          <>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--text)] mb-1">
                Hobbies, Curiosities &amp; Dislikes
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Daily hobby quests only use hobbies you pick here. Frontier quests explore your curiosities and never touch your dislikes.
              </p>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                Hobbies You Actually Have
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.hobbies.map((opt) => (
                  <Chip
                    key={opt.key}
                    selected={hobbies.some((h) => h.key === opt.key)}
                    accentToken="var(--accent2)"
                    onClick={() => toggleCatalogHobby(opt.key, opt.label)}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </div>

              {hobbies.length > 0 && (
                <div className="space-y-2 pt-2">
                  {hobbies.map((h) => (
                    <div
                      key={h.key}
                      className="bg-[var(--surface2)] border border-[var(--border)] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text)] text-sm">
                          {h.label}
                          {h.is_custom && (
                            <span className="ml-2 font-mono text-[10px] text-[var(--accent)] uppercase">
                              custom
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setHobbies(hobbies.filter((x) => x.key !== h.key))
                          }
                          className="font-mono text-xs text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={h.current_level}
                          onChange={(e) =>
                            updateHobbyField(h.key, {
                              current_level: e.target.value as ExperienceLevel,
                            })
                          }
                          className="input-field py-2 text-sm"
                        >
                          {catalog.experience_levels.map((lvl) => (
                            <option key={lvl.key} value={lvl.key}>
                              {lvl.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={h.goal}
                          onChange={(e) =>
                            updateHobbyField(h.key, { goal: e.target.value })
                          }
                          placeholder={
                            h.is_custom
                              ? "Goal (required)"
                              : "What do you want to achieve? (optional)"
                          }
                          className="input-field py-2 text-sm sm:col-span-2"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-[var(--surface2)] border border-dashed border-[var(--border)] p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-[var(--text)]">
                  Add a Custom Hobby
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customHobbyName}
                    onChange={(e) => setCustomHobbyName(e.target.value)}
                    placeholder="Hobby name (e.g. Origami)"
                    className="input-field py-2 text-sm"
                  />
                  <select
                    value={customHobbyLevel}
                    onChange={(e) =>
                      setCustomHobbyLevel(e.target.value as ExperienceLevel)
                    }
                    className="input-field py-2 text-sm"
                  >
                    {catalog.experience_levels.map((lvl) => (
                      <option key={lvl.key} value={lvl.key}>
                        Current level: {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customHobbyGoal}
                    onChange={(e) => setCustomHobbyGoal(e.target.value)}
                    placeholder="What do you want to achieve? (required)"
                    className="input-field py-2 text-sm flex-1"
                  />
                  <button
                    type="button"
                    onClick={addCustomHobby}
                    className="ascend-cta-secondary text-sm"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                New Things You&apos;re Curious to Try (Frontier Quests)
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.curiosities.map((opt) => (
                  <Chip
                    key={opt.key}
                    selected={curiosities.includes(opt.key)}
                    accentToken="var(--accent)"
                    onClick={() => {
                      if (!curiosities.includes(opt.key) && dislikes.includes(opt.key)) {
                        setDislikes(dislikes.filter((d) => d !== opt.key));
                      }
                      toggleStringItem(setCuriosities, opt.key);
                    }}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={customCuriosity}
                  onChange={(e) => setCustomCuriosity(e.target.value)}
                  placeholder="Add custom curiosity..."
                  className="input-field py-2 text-sm flex-1"
                />
                <button
                  type="button"
                  onClick={addCustomCuriosity}
                  className="ascend-cta-secondary text-sm"
                >
                  + Add
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                Things You Dislike (strictly excluded everywhere)
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.dislikes.map((opt) => (
                  <Chip
                    key={opt.key}
                    selected={dislikes.includes(opt.key)}
                    accentToken="var(--danger)"
                    onClick={() => {
                      if (
                        !dislikes.includes(opt.key) &&
                        (hobbies.some((h) => h.key === opt.key) ||
                          curiosities.includes(opt.key))
                      ) {
                        setError(
                          `Remove "${opt.label}" from hobbies/curiosities before adding to dislikes.`
                        );
                        return;
                      }
                      setError("");
                      toggleStringItem(setDislikes, opt.key);
                    }}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={customDislike}
                  onChange={(e) => setCustomDislike(e.target.value)}
                  placeholder="Add custom dislike..."
                  className="input-field py-2 text-sm flex-1"
                />
                <button
                  type="button"
                  onClick={addCustomDislike}
                  className="ascend-cta-secondary text-sm"
                >
                  + Add
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer Nav */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setError("");
            setStep((s) => Math.max(0, s - 1));
          }}
          disabled={step === 0}
          className="ascend-cta-secondary disabled:opacity-40"
        >
          ← Back
        </button>

        <span className="font-mono text-xs text-[var(--muted)]">
          Step {step + 1} of {STEPS.length}
        </span>

        {step < 5 ? (
          <button type="button" onClick={handleNext} className="ascend-cta-primary">
            Next →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="ascend-cta-primary"
          >
            <AscendIcon name="ui_check" size={16} />
            {saving
              ? "Saving..."
              : isEditing
              ? "Save Preferences"
              : "Finish & Enter Dashboard"}
          </button>
        )}
      </div>
    </div>
  );
}
