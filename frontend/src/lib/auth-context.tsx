"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { DEFAULT_THEME, THEME_STORAGE_KEY, resolveTheme } from "./themes";
import type { AuthUser } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.getMe();
      setUser(me);
    } catch {
      setUser(null);
      setToken(null);
      api.clearToken();
    }
  }, []);

  // Check for existing token on mount
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      if (api.hasToken()) {
        try {
          const existingToken = localStorage.getItem("ascend_token");
          setToken(existingToken);
          const me = await api.getMe();
          setUser(me);
        } catch {
          api.clearToken();
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };
    init();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api.login(email, password);
      setToken(data.access_token);
      const me = await api.getMe();
      setUser(me);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, resolveTheme(me.theme));
      } catch {
        // Ignore storage errors
      }
      router.push(me.onboarding_completed ? "/" : "/onboarding");
    },
    [router]
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const timezone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";
      const data = await api.register(username, email, password, timezone);
      setToken(data.access_token);
      const me = await api.getMe();
      setUser(me);
      router.push("/onboarding");
    },
    [router]
  );

  const logout = useCallback(() => {
    api.clearToken();
    try {
      localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME);
      document.documentElement.dataset.theme = DEFAULT_THEME;
    } catch {
      // Ignore storage errors
    }
    setToken(null);
    setUser(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, isLoading, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
