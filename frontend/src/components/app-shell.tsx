"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import Nav from "@/components/nav";
import LivingBackground from "@/components/living-background";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.push("/login");
    } else if (!user.onboarding_completed) {
      router.push("/onboarding");
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-[0.22em] text-[var(--accent)] animate-pulse">
            ASCEND
          </h1>
          <p className="text-[var(--muted)] mt-2 text-sm font-mono">
            Loading player data…
          </p>
        </div>
      </div>
    );
  }

  if (!user || !user.onboarding_completed) return null;

  return (
    <div className="relative min-h-screen bg-[var(--bg)] overflow-x-hidden">
      <LivingBackground layout="strip" />
      <Nav />
      <main className="relative z-10 min-h-screen ascend-main-shell">
        <div className="w-full max-w-[1280px]">
          {children}
        </div>
      </main>
    </div>
  );
}
