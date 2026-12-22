"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getRankColor } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", shortLabel: "Home", icon: "⚔️" },
  { href: "/add", label: "Log Activity", shortLabel: "Log", icon: "➕" },
  { href: "/quests", label: "Quests", shortLabel: "Quests", icon: "📜" },
  { href: "/progress", label: "Progress", shortLabel: "Progress", icon: "📊" },
  { href: "/profile", label: "Profile", shortLabel: "Profile", icon: "👤" },
];

export default function Nav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full w-56 bg-gray-900/95 border-r border-gray-800 backdrop-blur-md flex-col z-50">
        <div className="p-5 border-b border-gray-800">
          <h1 className="text-2xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300 text-center">
            ASCEND
          </h1>
        </div>

        <nav className="flex-1 py-4 space-y-1 px-2">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? "bg-blue-600/20 text-blue-400 border-l-2 border-blue-400 shadow-lg shadow-blue-900/20"
                    : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/50"
                }`}
              >
                <span className="text-lg flex-shrink-0">{item.icon}</span>
                <span className="text-sm font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {user && (
          <div className="p-3 border-t border-gray-800">
            <div className="flex items-center gap-2 mb-3 px-2">
              <span className={`text-lg font-black ${getRankColor(user.rank)}`}>
                {user.rank}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-200 truncate">
                  {user.username}
                </p>
                <p className="text-xs text-gray-500">Lv. {user.level}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full text-xs text-gray-500 hover:text-red-400 transition-colors py-1.5 cursor-pointer"
            >
              Logout
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-gray-900/95 border-t border-gray-800 backdrop-blur-md z-50 px-1 py-1.5 flex items-center justify-around safe-area-bottom"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg min-w-[56px] transition-colors ${
                isActive ? "text-cyan-400 bg-blue-600/15" : "text-gray-400"
              }`}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span className="text-[10px] font-semibold leading-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
