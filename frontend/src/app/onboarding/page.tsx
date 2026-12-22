"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import PreferencesEditor from "@/components/preferences-editor";
import type { OnboardingCatalog, UserPreferences } from "@/lib/types";

export default function OnboardingPage() {
  const { user, isLoading, refreshUser } = useAuth();
  const router = useRouter();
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
    const load = async () => {
      try {
        const [cat, existing] = await Promise.all([
          api.getOnboardingCatalog(),
          api.getPreferences(),
        ]);
        setCatalog(cat);
        setPrefs(existing);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load onboarding options."
        );
      }
    };
    load();
  }, [user]);

  const handleSave = async (updated: UserPreferences) => {
    await api.updatePreferences(updated);
    await refreshUser();
    router.push("/");
  };

  if (isLoading || !user || (!catalog && !error)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300 animate-pulse">
            ASCEND
          </h1>
          <p className="text-gray-500 mt-2 text-sm">Loading setup...</p>
        </div>
      </div>
    );
  }

  if (error || !catalog || !prefs) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
        <div className="card max-w-md text-center space-y-3">
          <p className="text-red-300 text-sm">{error || "Unable to load setup."}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <PreferencesEditor
        catalog={catalog}
        initialPreferences={prefs}
        isEditing={Boolean(prefs.onboarding_completed)}
        onSave={handleSave}
      />
    </div>
  );
}
