"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import Nav from "@/components/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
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
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300 animate-pulse">
            ASCEND
          </h1>
          <p className="text-gray-500 mt-2 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !user.onboarding_completed) return null;

  return (
    <div className="min-h-screen bg-gray-950">
      <Nav />
      <main className="pb-24 md:pb-8 md:ml-56 px-3.5 py-4 md:p-8">{children}</main>
    </div>
  );
}
