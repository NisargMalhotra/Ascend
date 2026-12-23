"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { api } from "./api";
import { useAuth } from "./auth-context";
import {
  DEFAULT_THEME,
  MOTION_STORAGE_KEY,
  THEME_MAP,
  THEME_STORAGE_KEY,
  isThemeKey,
  resolveTheme,
  type ThemeConfig,
  type ThemeKey,
} from "./themes";

const AUTH_PATHS = new Set(["/login", "/login/register", "/register"]);

interface ThemeContextValue {
  theme: ThemeKey;
  themeConfig: ThemeConfig;
  setTheme: (next: ThemeKey, options?: { persist?: boolean }) => Promise<void>;
  motionEnabled: boolean;
  setMotionEnabled: (enabled: boolean) => void;
  reducedMotion: boolean;
  savingTheme: boolean;
  themeError: string;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const storageListeners = new Set<() => void>();

function notifyStorage() {
  for (const cb of storageListeners) cb();
}

function subscribeStorage(cb: () => void) {
  storageListeners.add(cb);
  const onStorage = () => cb();
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    storageListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function readStoredTheme(): ThemeKey {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeKey(val) ? val : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function readStoredMotion(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(MOTION_STORAGE_KEY);
    if (val === "true") return true;
    if (val === "false") return false;
    return null;
  } catch {
    return null;
  }
}

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyThemeToDom(key: ThemeKey) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = key;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const isAuthPage = AUTH_PATHS.has(pathname || "");

  const storedTheme = useSyncExternalStore(
    subscribeStorage,
    readStoredTheme,
    () => DEFAULT_THEME
  );
  const storedMotion = useSyncExternalStore(
    subscribeStorage,
    readStoredMotion,
    () => null
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );

  // Local immediate override so clicking a swatch updates UI before API roundtrip completes
  const [override, setOverride] = useState<{
    userId: string | null;
    theme: ThemeKey;
  } | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeError, setThemeError] = useState("");

  const activeOverride =
    override && override.userId === (user?.id ?? null) ? override.theme : null;
  const userTheme = user?.theme && isThemeKey(user.theme) ? user.theme : null;
  const resolvedUserTheme: ThemeKey = activeOverride ?? userTheme ?? storedTheme;
  const effectiveTheme: ThemeKey = isAuthPage ? DEFAULT_THEME : resolvedUserTheme;

  // Sync DOM data-theme attribute and localStorage cache for no-flash reload
  useEffect(() => {
    applyThemeToDom(effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    if (!userTheme || activeOverride) return;
    try {
      if (localStorage.getItem(THEME_STORAGE_KEY) !== userTheme) {
        localStorage.setItem(THEME_STORAGE_KEY, userTheme);
      }
    } catch {
      // Ignore storage errors
    }
  }, [userTheme, activeOverride]);

  const motionEnabled = reducedMotion ? false : (storedMotion ?? true);

  const setMotionEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage errors
    }
    notifyStorage();
  }, []);

  const setTheme = useCallback(
    async (next: ThemeKey, options: { persist?: boolean } = {}) => {
      const safe = resolveTheme(next);
      setThemeError("");
      setOverride({ userId: user?.id ?? null, theme: safe });
      applyThemeToDom(isAuthPage ? DEFAULT_THEME : safe);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, safe);
      } catch {
        // Ignore storage errors
      }
      notifyStorage();

      if (options.persist !== false && user) {
        setSavingTheme(true);
        try {
          await api.updateTheme(safe);
        } catch (err) {
          setThemeError(
            err instanceof Error ? err.message : "Could not save theme."
          );
        } finally {
          setSavingTheme(false);
        }
      }
    },
    [isAuthPage, user]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: effectiveTheme,
      themeConfig: THEME_MAP[effectiveTheme],
      setTheme,
      motionEnabled,
      setMotionEnabled,
      reducedMotion,
      savingTheme,
      themeError,
    }),
    [
      effectiveTheme,
      setTheme,
      motionEnabled,
      setMotionEnabled,
      reducedMotion,
      savingTheme,
      themeError,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
