"use client";

import { useTheme } from "@/lib/theme-context";
import { THEMES, type ThemeKey } from "@/lib/themes";
import AscendIcon from "./ascend-icon";

interface ThemePickerProps {
  /** Called immediately when user picks a theme (e.g. to sync Onboarding form state). */
  onChange?: (theme: ThemeKey) => void;
  /** Whether picking should immediately persist via PATCH /profile/theme. Defaults to true. */
  persist?: boolean;
  /** Show compact horizontal cards (Profile) vs richer grid (Onboarding Step 1). */
  compact?: boolean;
  /** Include the Animations ON/OFF toggle right below the picker. */
  showMotionSwitch?: boolean;
}

export default function ThemePicker({
  onChange,
  persist = true,
  compact = false,
  showMotionSwitch = false,
}: ThemePickerProps) {
  const {
    theme,
    setTheme,
    savingTheme,
    themeError,
    motionEnabled,
    setMotionEnabled,
    reducedMotion,
  } = useTheme();

  const handleSelect = async (key: ThemeKey) => {
    onChange?.(key);
    await setTheme(key, { persist });
  };

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="Visual theme"
        className={`grid gap-2.5 ${
          compact
            ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {THEMES.map((item) => {
          const active = item.key === theme;
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => void handleSelect(item.key)}
              className={`group text-left p-2.5 transition-all cursor-pointer min-h-[44px] flex flex-col gap-2 border ${
                active
                  ? "border-[var(--accent)] bg-[var(--surface2-a)] ring-1 ring-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface-a)] hover:border-[var(--accent)]"
              }`}
              style={{ borderRadius: "2px" }}
            >
              {/* Mini painted preview banner */}
              <div
                className="relative w-full overflow-hidden border border-[var(--border)]"
                style={{
                  height: compact ? 52 : 76,
                  backgroundColor: item.swatches.bg,
                  backgroundImage: `url('${item.bgSrc}')`,
                  backgroundSize: "cover",
                  backgroundPosition: item.bgPos,
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background: item.isLight
                      ? "linear-gradient(95deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.08) 65%)"
                      : "linear-gradient(95deg, rgba(8,11,20,0.72) 0%, rgba(8,11,20,0.08) 65%)",
                  }}
                />
                <div className="absolute left-2 top-2 flex items-center gap-1">
                  <span
                    className="w-3 h-3 border border-[var(--border)]"
                    style={{ backgroundColor: item.swatches.bg }}
                  />
                  <span
                    className="w-3 h-3 border border-[var(--border)]"
                    style={{ backgroundColor: item.swatches.accent }}
                  />
                  <span
                    className="w-3 h-3 border border-[var(--border)]"
                    style={{ backgroundColor: item.swatches.accent2 }}
                  />
                </div>
                <span
                  className="absolute right-2 bottom-1.5 font-mono text-[10px] font-bold px-1.5 py-0.5 border inline-flex items-center gap-1"
                  style={{
                    backgroundColor: item.swatches.surface,
                    borderColor: item.swatches.accent,
                    color: item.isLight ? "#0F172A" : "#F3F4F6",
                  }}
                >
                  {active ? (
                    <>
                      <AscendIcon name="ui_check" size={11} />
                      <span>ACTIVE</span>
                    </>
                  ) : (
                    item.code
                  )}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm leading-tight text-[var(--text)] truncate" title={item.name}>
                    {item.code === "04B" ? "Ivory Cobalt Crest" : item.name}
                  </p>
                  <p className="text-[11px] text-[var(--muted)] leading-snug mt-0.5">
                    {item.isLight ? "Light" : "Dark"} • {item.particleLabel}
                  </p>
                </div>
                {item.key === "abyssal_aether" && (
                  <span className="ascend-chip text-[9px] flex-shrink-0">
                    DEFAULT
                  </span>
                )}
              </div>
              {!compact && (
                <p className="text-[11px] text-[var(--muted)] leading-snug">
                  {item.mood}
                </p>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-h-[20px]">
          {savingTheme && (
            <span className="font-mono text-[var(--muted)]">
              Saving theme to your account…
            </span>
          )}
          {!savingTheme && themeError && (
            <span className="text-[var(--danger)] font-medium">
              Theme previewed locally — account save failed: {themeError}
            </span>
          )}
          {!savingTheme && !themeError && (
            <span className="text-[var(--muted)]">
              Changes apply instantly and save to your account.
            </span>
          )}
        </div>

        {showMotionSwitch && (
          <button
            type="button"
            data-testid="motion-toggle-picker"
            aria-pressed={motionEnabled}
            disabled={reducedMotion}
            onClick={() => setMotionEnabled(!motionEnabled)}
            className="ascend-cta-secondary font-mono text-xs min-h-[44px] px-3.5"
          >
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{
                backgroundColor: motionEnabled
                  ? "var(--success)"
                  : "var(--muted)",
              }}
            />
            Animations: {motionEnabled ? "ON" : "OFF"}
            {reducedMotion ? " (OS reduced motion)" : ""}
          </button>
        )}
      </div>
    </div>
  );
}
