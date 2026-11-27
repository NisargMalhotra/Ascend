"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getRankColor } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: "⚔️" },
  { href: "/add", label: "Log Activity", icon: "➕" },
  { href: "/quests", label: "Quests", icon: "📜" },
  { href: "/progress", label: "Progress", icon: "📊" },
  { href: "/profile", label: "Profile", icon: "👤" },
];

export default function Nav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="fixed left-0 top-0 h-full w-16 md:w-56 bg-gray-900/90 border-r border-gray-800 backdrop-blur-md flex flex-col z-50">
      {/* Logo */}
      <div className="p-4 md:p-5 border-b border-gray-800">
        <h1 className="text-lg md:text-2xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300 text-center">
          <span className="hidden md:inline">ASCEND</span>
          <span className="md:hidden text-xl">A</span>
        </h1>
      </div>

      {/* Nav links */}
      <nav className="flex-1 py-4 space-y-1 px-2">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 group ${
                isActive
                  ? "bg-blue-600/20 text-blue-400 border-l-2 border-blue-400 shadow-lg shadow-blue-900/20"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/50"
              }`}
            >
              <span className="text-lg flex-shrink-0">{item.icon}</span>
              <span className="hidden md:inline text-sm font-medium">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* User badge + logout */}
      {user && (
        <div className="p-3 border-t border-gray-800">
          <div className="hidden md:flex items-center gap-2 mb-3 px-2">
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
            className="w-full text-xs text-gray-500 hover:text-red-400 transition-colors py-2 md:py-1"
          >
            <span className="md:hidden">🚪</span>
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      )}
    </aside>
  );
}
