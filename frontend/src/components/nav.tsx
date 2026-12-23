"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import AscendIcon, { type AscendIconName } from "./ascend-icon";
import RankCrest from "./rank-crest";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: AscendIconName;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", shortLabel: "Home", icon: "nav_dashboard" },
  { href: "/add", label: "Log Activity", shortLabel: "Log", icon: "nav_log" },
  { href: "/quests", label: "Quests", shortLabel: "Quests", icon: "nav_quests" },
  { href: "/progress", label: "Progress", shortLabel: "Progress", icon: "nav_progress" },
  { href: "/profile", label: "Profile", shortLabel: "Profile", icon: "nav_profile" },
];

export default function Nav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { motionEnabled, setMotionEnabled, reducedMotion } = useTheme();

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full w-[196px] bg-[var(--surface-a)] border-r border-[var(--border)] backdrop-blur-md flex-col z-40 shadow-[var(--panel-shadow)]">
        <div className="px-4 pt-6 pb-4 border-b border-[var(--border)]">
          <Link
            href="/"
            className="block font-display text-2xl font-extrabold tracking-[0.22em] text-[var(--accent)] px-2"
          >
            ASCEND
          </Link>
        </div>

        <nav aria-label="Main navigation" className="flex-1 py-4 px-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2.5 px-3 min-h-[44px] text-sm font-semibold border-l-[3px] transition-colors ${
                  isActive
                    ? "bg-[var(--surface2-a)] text-[var(--text)] border-[var(--accent)]"
                    : "text-[var(--muted)] border-transparent hover:text-[var(--text)] hover:bg-[var(--surface2-a)]"
                }`}
              >
                <AscendIcon
                  name={item.icon}
                  size={18}
                  className={isActive ? "text-[var(--accent)]" : ""}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border)] space-y-2.5">
          {/* Persistent Motion Toggle */}
          <button
            type="button"
            id="motionToggle"
            data-testid="motion-toggle"
            aria-pressed={motionEnabled}
            disabled={reducedMotion}
            onClick={() => setMotionEnabled(!motionEnabled)}
            title={
              reducedMotion
                ? "Disabled by OS reduced-motion setting"
                : "Toggle living background animations"
            }
            className="w-full min-h-[44px] px-3 border border-[var(--border)] bg-[var(--surface2-a)] text-[var(--text)] flex items-center justify-between font-mono text-[11px] font-bold transition-colors hover:border-[var(--accent)] cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{
                  backgroundColor: motionEnabled
                    ? "var(--success)"
                    : "var(--muted)",
                }}
              />
              <AscendIcon name="ui_motion" size={14} className="text-[var(--accent)]" />
              MOTION
            </span>
            <span data-testid="motion-label">
              {motionEnabled ? "ON" : "OFF"}
              {reducedMotion ? " (OS)" : ""}
            </span>
          </button>

          {user && (
            <div className="flex items-center gap-2.5 pt-1">
              <RankCrest rank={user.rank} size={34} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold text-[var(--text)] truncate">
                  {user.username}
                </p>
                <p className="font-mono text-[10px] text-[var(--muted)]">
                  Lv.{user.level} • Rank {user.rank}
                </p>
              </div>
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[38px] text-xs font-semibold text-[var(--muted)] hover:text-[var(--danger)] border border-transparent hover:border-[var(--border)] transition-colors cursor-pointer"
            >
              Logout
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-[62px] bg-[var(--surface)] border-t border-[var(--border)] z-40 px-1 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[58px] min-h-[48px] px-2 border-t-2 text-[10px] font-bold transition-colors ${
                isActive
                  ? "text-[var(--accent)] border-[var(--accent)]"
                  : "text-[var(--muted)] border-transparent"
              }`}
            >
              <AscendIcon name={item.icon} size={18} />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
