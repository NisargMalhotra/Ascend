"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import LivingBackground from "./living-background";
import AscendIcon from "./ascend-icon";

export default function RegisterForm() {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedName = username.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Player name must be at least 2 characters.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await register(trimmedName, trimmedEmail, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[var(--bg)] px-4 py-8 overflow-x-hidden">
      <LivingBackground layout="full" />

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[0.22em] text-[var(--accent)]">
            ASCEND
          </h1>
          <p className="text-[var(--muted)] text-sm">
            Create your character, then set up your personalized quests.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="ascend-ledger p-6 space-y-4">
          <div className="text-center">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
              New Player Registration
            </p>
            <h2 className="font-display text-xl font-extrabold text-[var(--text)] mt-0.5">
              Create Account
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
            <label htmlFor="reg-username" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Player Name
            </label>
            <input
              id="reg-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field w-full"
              placeholder="Your character name"
              required
              minLength={2}
              maxLength={50}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Email
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field w-full"
              placeholder="At least 6 characters"
              required
              minLength={6}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)] mb-1.5">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field w-full"
              placeholder="Re-enter password"
              required
              minLength={6}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="ascend-cta-primary w-full"
          >
            <AscendIcon name="ui_check" size={16} />
            {loading ? "Creating character..." : "Create Account & Personalize"}
          </button>

          <p className="text-center text-sm text-[var(--muted)] pt-2 border-t border-[var(--border)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-[var(--accent)] hover:underline font-semibold"
            >
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
