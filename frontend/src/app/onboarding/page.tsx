"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import LivingBackground from "@/components/living-background";
import PreferencesEditor from "@/components/preferences-editor";
import AscendIcon from "@/components/ascend-icon";
import type { OnboardingCatalog, UserPreferences } from "@/lib/types";

function OnboardingContent() {
  const { user, isLoading, refreshUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEditMode = searchParams.get("edit") === "1";

  const [catalog, setCatalog] = useState<OnboardingCatalog | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const [cat, existing] = await Promise.all([
          api.getOnboardingCatalog(),
          api.getPreferences(),
        ]);
        if (!active) return;
        setCatalog(cat);
        setPrefs(existing);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load onboarding options."
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const handleSave = async (updated: UserPreferences) => {
    await api.updatePreferences(updated);
    await refreshUser();
    router.push(isEditMode ? "/profile" : "/");
  };

  if (isLoading || !user || (!catalog && !error)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-[0.22em] text-[var(--accent)] animate-pulse">
            ASCEND
          </h1>
          <p className="font-mono text-xs text-[var(--muted)] mt-2">
            Loading setup...
          </p>
        </div>
      </div>
    );
  }

  if (error || !catalog || !prefs) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4">
        <div className="ascend-ledger p-6 max-w-md w-full text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-[var(--danger)] text-sm">
            <AscendIcon name="ui_warning" size={18} />
            <span>{error || "Unable to load setup."}</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ascend-cta-primary"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[var(--bg)] overflow-x-hidden">
      <LivingBackground layout="full" />
      <div className="relative z-10">
        <PreferencesEditor
          catalog={catalog}
          initialPreferences={prefs}
          isEditing={isEditMode || Boolean(prefs.onboarding_completed)}
          onSave={handleSave}
        />
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] font-mono text-[var(--muted)] text-sm">
          Loading setup...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
