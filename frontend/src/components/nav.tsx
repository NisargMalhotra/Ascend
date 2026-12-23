"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import RankCrest from "./rank-crest";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

function IconSword() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="m13 19 6-6" />
      <path d="m16 16 4 4" />
      <path d="m19 21 2-2" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IconScroll() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="m7 14 4-4 3 3 5-6" />
    </svg>
  );
}

function IconUser() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", shortLabel: "Home", icon: <IconSword /> },
  { href: "/add", label: "Log Activity", shortLabel: "Log", icon: <IconPlus /> },
  { href: "/quests", label: "Quests", shortLabel: "Quests", icon: <IconScroll /> },
  { href: "/progress", label: "Progress", shortLabel: "Progress", icon: <IconChart /> },
  { href: "/profile", label: "Profile", shortLabel: "Profile", icon: <IconUser /> },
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
                <span className={isActive ? "text-[var(--accent)]" : ""}>
                  {item.icon}
                </span>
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
              {item.icon}
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
