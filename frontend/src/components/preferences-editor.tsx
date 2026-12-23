"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ThemePicker from "./theme-picker";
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

const STEPS = [
  { id: 0, title: "Theme", icon: "🎨" },
  { id: 1, title: "Goals & Time", icon: "🎯" },
  { id: 2, title: "Academics", icon: "📚" },
  { id: 3, title: "Gym Profile", icon: "🏋️" },
  { id: 4, title: "Weekly Split", icon: "📅" },
  { id: 5, title: "Hobbies & Interests", icon: "✨" },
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

  // Form state initialized from existing prefs (or browser-detected tz)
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
    const exists = subjects.some((s) => s.key === key);
    if (exists) {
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
    const exists = hobbies.some((h) => h.key === key);
    if (exists) {
      setHobbies(hobbies.filter((h) => h.key !== key));
    } else {
      // Remove from dislikes if user actively selects it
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
        setError(
          `"${conflictHobby.label}" cannot be in both hobbies and dislikes.`
        );
        return false;
      }
      const conflictCuriosity = curiosities.find((c) => dislikeSet.has(c));
      if (conflictCuriosity) {
        setError(
          `"${conflictCuriosity}" cannot be in both curiosities and dislikes.`
        );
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
      setError(
        err instanceof Error ? err.message : "Failed to save preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-6 px-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
            {isEditing ? "Edit Your Build" : "Build Your Character"}
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {isEditing
              ? "Updating preferences changes future quests only. Your XP history stays untouched."
              : "Quests will match only what you pick here — no random guitar quests if you don't play guitar."}
          </p>
        </div>
        {isEditing && (
          <Link href="/profile" className="btn-secondary text-sm flex-shrink-0">
            Cancel
          </Link>
        )}
      </div>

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
              className={`rounded-lg border px-2 py-2.5 text-center transition-all cursor-pointer ${
                isCurrent
                  ? "bg-blue-600/20 border-blue-500 text-blue-300"
                  : isDone
                  ? "bg-gray-900 border-cyan-800 text-cyan-300"
                  : "bg-gray-900/60 border-gray-800 text-gray-500 hover:border-gray-700"
              }`}
            >
              <div className="text-base">{s.icon}</div>
              <div className="text-xs font-semibold hidden sm:block mt-0.5 truncate">
                {s.title}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-lg p-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Step Body */}
      <div className="card space-y-6">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text)] mb-1">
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
              <h2 className="text-lg font-bold text-white mb-1">
                Goals & Daily Time
              </h2>
              <p className="text-xs text-gray-400">
                Choose what you are working toward and how much time you have on a normal day.
              </p>
            </div>

            <div>
              <label className="block text-sm text-gray-300 font-medium mb-2">
                Main Goals
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.goals.map((g) => {
                  const selected = goals.includes(g.key);
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => toggleStringItem(setGoals, g.key)}
                      className={`px-3 py-2 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-blue-600/20 border-blue-500 text-blue-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 font-medium mb-1.5">
                Who do you want to become?
              </label>
              <textarea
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
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Daily Time Available (minutes)
                </label>
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={dailyTimeMinutes}
                  onChange={(e) =>
                    setDailyTimeMinutes(parseInt(e.target.value, 10) || 15)
                  }
                  className="input-field w-full"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Today&apos;s generated quests will fit inside this budget.
                </p>
              </div>
              <div>
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Local Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="input-field w-full"
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Used for your weekday gym split and daily reset.
                </p>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h2 className="text-lg font-bold text-white mb-1">
                Academic Subjects & Targets
              </h2>
              <p className="text-xs text-gray-400">
                Pick subjects you actually study. For custom subjects, include your level and goal so quests stay concrete.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {catalog.academic_subjects.map((opt) => {
                const selected = subjects.some((s) => s.key === opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleCatalogSubject(opt.key, opt.label)}
                    className={`px-3 py-2 rounded-lg text-sm border transition-all cursor-pointer ${
                      selected
                        ? "bg-blue-600/20 border-blue-500 text-blue-200"
                        : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Selected subjects config */}
            {subjects.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Selected Subjects ({subjects.length})
                </h3>
                {subjects.map((subj) => (
                  <div
                    key={subj.key}
                    className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white text-sm">
                        {subj.label}
                        {subj.is_custom && (
                          <span className="ml-2 text-xs text-cyan-400">
                            custom
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjects(subjects.filter((s) => s.key !== subj.key))
                        }
                        className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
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

            {/* Add custom subject */}
            <div className="bg-gray-900 border border-dashed border-gray-700 rounded-lg p-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-200">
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
              <div className="flex gap-2">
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
                  className="btn-secondary text-sm cursor-pointer"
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
              <h2 className="text-lg font-bold text-white mb-1">Gym Profile</h2>
              <p className="text-xs text-gray-400">
                Workouts match your experience, equipment, session length, and reported limitations.
              </p>
            </div>

            <div className="bg-amber-950/30 border border-amber-700/50 rounded-lg p-3 text-xs text-amber-200">
              ⚠️ {catalog.safety_note}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Experience Level
                </label>
                <select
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
                  <p className="text-xs text-cyan-400 mt-1">
                    Beginners receive conservative volume and never get max-effort lifts.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Training Goal
                </label>
                <select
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
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Target Days per Week
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={gymDaysPerWeek}
                  onChange={(e) =>
                    setGymDaysPerWeek(
                      Math.max(1, Math.min(7, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="input-field w-full"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300 font-medium mb-1.5">
                  Session Length (minutes)
                </label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={gymSessionMinutes}
                  onChange={(e) =>
                    setGymSessionMinutes(parseInt(e.target.value, 10) || 45)
                  }
                  className="input-field w-full"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Must fit within your {dailyTimeMinutes} min daily budget.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 font-medium mb-2">
                Available Equipment
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.equipment.map((eq) => {
                  const selected = equipment.includes(eq.key);
                  return (
                    <button
                      key={eq.key}
                      type="button"
                      onClick={() =>
                        toggleStringItem(setEquipment, eq.key)
                      }
                      className={`px-3 py-2 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-red-600/20 border-red-500 text-red-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {eq.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 font-medium mb-2">
                Injuries or Limitations (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.injuries.map((inj) => {
                  const selected = injuries.includes(inj.key);
                  return (
                    <button
                      key={inj.key}
                      type="button"
                      onClick={() =>
                        toggleStringItem(setInjuries, inj.key)
                      }
                      className={`px-3 py-2 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-amber-600/20 border-amber-500 text-amber-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {inj.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <h2 className="text-lg font-bold text-white mb-1">
                Weekly Muscle Split
              </h2>
              <p className="text-xs text-gray-400">
                Customize each day using your local timezone ({timezone}). Rest days never reduce momentum.
              </p>
            </div>

            <div className="space-y-3">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gray-800/40 border border-gray-700 rounded-lg p-3"
                >
                  <span className="font-semibold text-gray-200 w-32">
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

            <p className="text-xs text-gray-400">
              Configured training days:{" "}
              <span className="text-cyan-400 font-semibold">
                {nonRestDaysCount} / 7
              </span>{" "}
              (Rest days:{" "}
              <span className="text-green-400 font-semibold">
                {7 - nonRestDaysCount}
              </span>
              )
            </p>
          </>
        )}

        {step === 5 && (
          <>
            <div>
              <h2 className="text-lg font-bold text-white mb-1">
                Hobbies, Curiosities & Dislikes
              </h2>
              <p className="text-xs text-gray-400">
                Daily hobby quests only use hobbies you pick here. Frontier quests explore your curiosities and never touch your dislikes.
              </p>
            </div>

            {/* Hobbies */}
            <div className="space-y-3">
              <label className="block text-sm text-gray-300 font-medium">
                Hobbies You Actually Have
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.hobbies.map((opt) => {
                  const selected = hobbies.some((h) => h.key === opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleCatalogHobby(opt.key, opt.label)}
                      className={`px-3 py-2 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-purple-600/20 border-purple-500 text-purple-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {hobbies.length > 0 && (
                <div className="space-y-2 pt-2">
                  {hobbies.map((h) => (
                    <div
                      key={h.key}
                      className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-sm">
                          {h.label}
                          {h.is_custom && (
                            <span className="ml-2 text-xs text-cyan-400">
                              custom
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setHobbies(hobbies.filter((x) => x.key !== h.key))
                          }
                          className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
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

              {/* Add custom hobby */}
              <div className="bg-gray-900 border border-dashed border-gray-700 rounded-lg p-4 space-y-3">
                <h3 className="text-sm font-semibold text-gray-200">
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
                <div className="flex gap-2">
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
                    className="btn-secondary text-sm cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>

            {/* Curiosities */}
            <div className="space-y-2 border-t border-gray-800 pt-4">
              <label className="block text-sm text-gray-300 font-medium">
                New Things You&apos;re Curious to Try (Frontier Quests)
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.curiosities.map((opt) => {
                  const selected = curiosities.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (!selected && dislikes.includes(opt.key)) {
                          setDislikes(dislikes.filter((d) => d !== opt.key));
                        }
                        toggleStringItem(setCuriosities, opt.key);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-cyan-600/20 border-cyan-500 text-cyan-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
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
                  className="btn-secondary text-sm cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>

            {/* Dislikes */}
            <div className="space-y-2 border-t border-gray-800 pt-4">
              <label className="block text-sm text-gray-300 font-medium">
                Things You Dislike (strictly excluded everywhere)
              </label>
              <div className="flex flex-wrap gap-2">
                {catalog.dislikes.map((opt) => {
                  const selected = dislikes.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (
                          !selected &&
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
                      className={`px-3 py-1.5 rounded-lg text-sm border transition-all cursor-pointer ${
                        selected
                          ? "bg-red-900/40 border-red-500 text-red-200"
                          : "bg-gray-800/70 border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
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
                  className="btn-secondary text-sm cursor-pointer"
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
          className="btn-secondary disabled:opacity-40 cursor-pointer"
        >
          ← Back
        </button>

        <span className="text-xs text-[var(--muted)]">
          Step {step + 1} of {STEPS.length}
        </span>

        {step < 5 ? (
          <button
            type="button"
            onClick={handleNext}
            className="btn-primary cursor-pointer"
          >
            Next →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="btn-primary disabled:opacity-50 cursor-pointer"
          >
            {saving
              ? "Saving..."
              : isEditing
              ? "Save Preferences"
              : "⚔️ Finish & Enter Dashboard"}
          </button>
        )}
      </div>
    </div>
  );
}
