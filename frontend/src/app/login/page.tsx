"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import LivingBackground from "@/components/living-background";
import AmbientQuote from "@/components/ambient-quote";
import AscendIcon from "@/components/ascend-icon";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[var(--bg)] px-4 py-10 overflow-x-hidden">
      <LivingBackground layout="full" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 border border-[var(--accent)] bg-[var(--surface-a)] text-[var(--accent)] mb-1">
            <AscendIcon name="rank_c" size={26} />
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[0.22em] text-[var(--accent)]">
            ASCEND
          </h1>
          <p className="text-[var(--muted)] text-sm">
            Turn your real life into character progression.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="ascend-ledger p-6 space-y-5">
          <div className="text-center">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
              Player Gate
            </p>
            <h2 className="font-display text-xl font-extrabold text-[var(--text)] mt-0.5">
              Welcome back, Player
            </h2>
          </div>

          {error && (
            <div
              role="alert"
              className="border border-[var(--danger)] p-3 text-[var(--danger)] text-sm text-center flex items-center justify-center gap-2"
              style={{ backgroundColor: "color-mix(in srgb, var(--danger) 12%, var(--surface))" }}
            >
              <AscendIcon name="ui_warning" size={16} />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field w-full"
              placeholder="player@ascend.dev"
              required
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field w-full"
              placeholder="Enter password"
              required
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="ascend-cta-primary w-full"
          >
            <AscendIcon name="nav_dashboard" size={16} />
            {loading ? "Entering realm..." : "Enter"}
          </button>

          <div className="border-t border-[var(--border)] pt-4 space-y-2.5 text-center">
            <p className="text-xs text-[var(--muted)]">New to ASCEND?</p>
            <Link
              href="/register"
              className="ascend-cta-secondary w-full text-center"
            >
              <AscendIcon name="nav_profile" size={15} />
              Create account
            </Link>
          </div>
        </form>

        <div className="text-center">
          <AmbientQuote className="text-base sm:text-lg" />
        </div>
      </div>
    </div>
  );
}
