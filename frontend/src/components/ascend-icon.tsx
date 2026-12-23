"use client";

import React from "react";

/**
 * Unified ASCEND custom SVG icon set (78 chamfered geometric-hunter icons).
 * Grid: 24x24 viewBox • Stroke: 1.8px miter/square • Colors: currentColor + var(--accent2)
 */
const ICON_PATHS = {
  // Navigation
  nav_dashboard: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M9 12l2.5 2.5L15.5 9.5" stroke="var(--accent2)" />
    </>
  ),
  nav_log: (
    <>
      <path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3" />
      <path d="M12 7v10M7 12h10" stroke="var(--accent2)" />
    </>
  ),
  nav_quests: (
    <>
      <polygon points="6,3 19,3 19,21 6,21 4,19 4,5" />
      <path d="M9 8h7M9 12h7M9 16h4" />
      <path d="M9 8h2" stroke="var(--accent2)" />
    </>
  ),
  nav_progress: (
    <>
      <path d="M3 20h18" />
      <path d="M5 20V14h3v6M10.5 20V10h3v10M16 20V6h3v14" />
      <path d="M5 11l5.5-4L16 3" stroke="var(--accent2)" />
    </>
  ),
  nav_profile: (
    <>
      <polygon points="12,3 16,5.5 16,9.5 12,12 8,9.5 8,5.5" />
      <path d="M5 21l2-5h10l2 5" />
      <path d="M12 12v4" stroke="var(--accent2)" />
    </>
  ),

  // UI & States
  ui_motion: (
    <>
      <path d="M4 12h4l2-5 4 10 2-5h4" />
      <circle cx="19" cy="6" r="1.5" fill="var(--accent2)" stroke="none" />
    </>
  ),
  ui_theme: (
    <>
      <polygon points="12,3 21,12 12,21 3,12" />
      <path d="M12 3v18" stroke="var(--accent2)" />
      <polygon points="12,3 21,12 12,21" fill="var(--accent2)" fillOpacity="0.24" stroke="none" />
    </>
  ),
  ui_warning: (
    <>
      <polygon points="12,3 21,20 3,20" />
      <path d="M12 9v5M12 17v0.5" stroke="var(--accent2)" />
    </>
  ),
  ui_info: (
    <>
      <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
      <path d="M12 11v6M12 7.5v0.5" stroke="var(--accent2)" />
    </>
  ),
  ui_check: (
    <>
      <polygon points="4,4 20,4 20,20 4,20" />
      <path d="M8 12l3 3 5-6" stroke="var(--accent2)" />
    </>
  ),
  ui_lock: (
    <>
      <polygon points="6,11 18,11 18,21 6,21" />
      <path d="M8 11V8l4-4 4 4v3" />
      <path d="M12 15v2.5" stroke="var(--accent2)" />
    </>
  ),
  ui_swap: <path d="M4 8h15l-3-3M20 16H5l3 3" />,
  ui_calendar: (
    <>
      <path d="M4 6h16v14H4zM4 10h16M8 3v3M16 3v3" />
      <path d="M8 14h3M13 14h3" stroke="var(--accent2)" />
    </>
  ),
  ui_clock: (
    <>
      <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
      <path d="M12 7v5l3.5 2" stroke="var(--accent2)" />
    </>
  ),
  ui_rest: (
    <>
      <path d="M17 15a7 7 0 0 1-9-9 7.5 7.5 0 1 0 9 9z" />
      <path d="M16 5h4l-4 4h4" stroke="var(--accent2)" strokeWidth="1.5" />
    </>
  ),
  ui_goal: (
    <>
      <polygon points="12,3 21,12 12,21 3,12" />
      <polygon points="12,7.5 16.5,12 12,16.5 7.5,12" stroke="var(--accent2)" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  ui_shield: (
    <>
      <polygon points="12,3 20,6 20,13 12,21 4,13 4,6" />
      <path d="M9 12l2 2 4-4" stroke="var(--accent2)" />
    </>
  ),

  // Attributes
  attr_int: (
    <>
      <polygon points="12,3 20,8 17,19 7,19 4,8" />
      <path d="M12 3v16M4 8l8 5 8-5" stroke="var(--accent2)" />
    </>
  ),
  attr_str: (
    <>
      <path d="M4 10h3v4H4zM17 10h3v4h-3zM7 7h2v10H7zM15 7h2v10h-2z" />
      <path d="M9 12h6" stroke="var(--accent2)" />
    </>
  ),
  attr_dex: (
    <>
      <path d="M14 4l-6 9h5l-3 7 8-10h-5l1-6z" />
      <path d="M4 10h4M3 14h3" stroke="var(--accent2)" />
    </>
  ),
  attr_focus: (
    <>
      <polygon points="12,3 20,7 20,17 12,21 4,17 4,7" />
      <path d="M12 8v8M8 12h8" stroke="var(--accent2)" />
    </>
  ),
  attr_creativity: (
    <>
      <polygon points="12,3 14.5,9.5 21,12 14.5,14.5 12,21 9.5,14.5 3,12 9.5,9.5" />
      <circle cx="12" cy="12" r="2" stroke="var(--accent2)" />
    </>
  ),
  attr_vitality: (
    <>
      <polygon points="12,20 4,12 4,7 8,4 12,8 16,4 20,7 20,12" />
      <path d="M7 12h2.5l1.5-3 2 6 1.5-3H17" stroke="var(--accent2)" strokeWidth="1.5" />
    </>
  ),

  // Categories & Disciplines
  cat_study: (
    <>
      <path d="M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z" />
      <path d="M12 7v14" stroke="var(--accent2)" />
    </>
  ),
  cat_fitness: (
    <>
      <path d="M3 12h3M18 12h3M6 8v8M18 8v8M9 10v4M15 10v4" />
      <path d="M9 12h6" stroke="var(--accent2)" />
    </>
  ),
  cat_hobby: (
    <>
      <polygon points="12,3 20,8 20,16 12,21 4,16 4,8" />
      <polygon points="12,8 16,12 12,16 8,12" stroke="var(--accent2)" />
    </>
  ),
  sub_dsa: (
    <>
      <path d="M12 4v4M6 16l6-8 6 8" />
      <circle cx="12" cy="4" r="1.5" fill="var(--accent2)" stroke="none" />
      <rect x="4" y="16" width="4" height="4" />
      <rect x="16" y="16" width="4" height="4" />
      <rect x="10" y="16" width="4" height="4" />
    </>
  ),
  sub_sys: (
    <>
      <rect x="3" y="4" width="6" height="5" />
      <rect x="15" y="4" width="6" height="5" />
      <rect x="9" y="15" width="6" height="5" />
      <path d="M9 6.5h6M6 9v3.5l3 3M18 9v3.5l-3 3" stroke="var(--accent2)" />
    </>
  ),
  sub_web: (
    <>
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
      <path d="M14 5l-4 14" stroke="var(--accent2)" />
    </>
  ),
  sub_ml: (
    <>
      <polygon points="12,3 20,8 20,16 12,21 4,16 4,8" />
      <circle cx="12" cy="12" r="2.2" stroke="var(--accent2)" />
      <path d="M12 3v6.5M12 14.5V21M4 8l6 3M20 8l-6 3" />
    </>
  ),
  sub_reading: (
    <>
      <path d="M5 4h11l3 3v13H5z" />
      <path d="M15 4v4h4" />
      <path d="M8 11h8M8 15h6" stroke="var(--accent2)" />
    </>
  ),
  hob_guitar: (
    <>
      <path d="M18 3l3 3-9 9-3-3z" />
      <polygon points="5,13 9,11 13,15 11,19 6,20 4,18" />
      <path d="M16 5l3 3" stroke="var(--accent2)" />
    </>
  ),
  hob_drawing: (
    <>
      <path d="M17 3l4 4L8 20H4v-4z" />
      <path d="M14 6l4 4" stroke="var(--accent2)" />
    </>
  ),
  hob_photo: (
    <>
      <path d="M3 8h4l2-3h6l2 3h4v12H3z" />
      <polygon points="12,9.5 16,13.5 12,17.5 8,13.5" stroke="var(--accent2)" />
    </>
  ),
  hob_run: (
    <>
      <path d="M4 17h12l4-6h-6l-2-4H7l-3 5" />
      <path d="M4 20h16" stroke="var(--accent2)" />
    </>
  ),
  gym_warmup: <path d="M12 3l3 6-3 3 5 3-5 6-2-6-4-3 6-9z" />,
  gym_cool: (
    <>
      <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" />
      <path d="M9 5l3 3 3-3M9 19l3-3 3 3" stroke="var(--accent2)" />
    </>
  ),

  // Frontier Topics
  fr_rust: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M8 9l3 3-3 3M13 15h4" stroke="var(--accent2)" />
    </>
  ),
  fr_os: (
    <>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <path d="M6 8.2v7.6M18 8.2v3l-4 4H8.2" stroke="var(--accent2)" />
    </>
  ),
  fr_ui: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M3 9h18M9 9v11" />
      <path d="M12 13h6M12 16.5h4" stroke="var(--accent2)" />
    </>
  ),
  fr_speak: (
    <>
      <rect x="9" y="3" width="6" height="10" rx="1" />
      <path d="M5 11v2l4 4h6l4-4v-2M12 17v4M8 21h8" />
      <path d="M9 7h6" stroke="var(--accent2)" />
    </>
  ),
  fr_write: (
    <>
      <path d="M19 3l-9 9-2 5 5-2 9-9z" />
      <path d="M4 21h12" stroke="var(--accent2)" />
    </>
  ),
  fr_5k: (
    <>
      <path d="M4 19l4-14h11l-4 14z" />
      <path d="M6 12h11M11 5l-2 14" stroke="var(--accent2)" />
    </>
  ),
  fr_chess: (
    <>
      <path d="M6 21h12M7 18l1-4h8l1 4M9 14l1-6h4l1 6M8 8V4h2v2h4V4h2v4z" />
      <path d="M10 14h4" stroke="var(--accent2)" />
    </>
  ),
  fr_photo: (
    <>
      <path d="M3 6h14v12H3zM17 10l4-2v8l-4-2" />
      <circle cx="10" cy="12" r="2.5" stroke="var(--accent2)" />
    </>
  ),
  fr_cook: (
    <>
      <path d="M5 11h14v5l-3 4H8l-3-4zM3 11h18" />
      <path d="M9 4v3M12 3v4M15 4v3" stroke="var(--accent2)" />
    </>
  ),
  fr_cali: (
    <>
      <path d="M4 6h16M7 6v5M17 6v5M9 11l3 3 3-3M12 14v6M8 20h8" />
      <circle cx="12" cy="8.5" r="1.4" stroke="var(--accent2)" />
    </>
  ),
  fr_music: (
    <>
      <path d="M9 18V6l11-2v12" />
      <rect x="5" y="16" width="4" height="4" />
      <rect x="16" y="14" width="4" height="4" />
      <path d="M9 10l11-2" stroke="var(--accent2)" />
    </>
  ),
  fr_read: (
    <>
      <path d="M3 6h8v12H3zM13 6h8v12h-8z" />
      <path d="M11 10h2M11 14h2" stroke="var(--accent2)" />
    </>
  ),

  // Ranks (E -> SS)
  rank_e: (
    <>
      <polygon points="12,4 19,8 19,16 12,20 5,16 5,8" />
      <text x="12" y="15.5" textAnchor="middle" fill="currentColor" stroke="none" fontSize="10" fontWeight="800">E</text>
    </>
  ),
  rank_d: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M12 3v2.5M12 18.5V21" stroke="var(--accent2)" />
      <text x="12" y="15.5" textAnchor="middle" fill="currentColor" stroke="none" fontSize="10" fontWeight="800">D</text>
    </>
  ),
  rank_c: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <polygon points="12,6 17,9 17,15 12,18 7,15 7,9" stroke="var(--accent2)" strokeWidth="1.2" />
      <text x="12" y="15.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize="9.5" fontWeight="800">C</text>
    </>
  ),
  rank_b: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M2 12h3M19 12h3M12 1v2M12 21v2" stroke="var(--accent2)" />
      <text x="12" y="15.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize="9.5" fontWeight="800">B</text>
    </>
  ),
  rank_a: (
    <>
      <polygon points="12,2.5 20.5,7.2 20.5,16.8 12,21.5 3.5,16.8 3.5,7.2" />
      <polygon points="12,5.5 17.5,8.7 17.5,15.3 12,18.5 6.5,15.3 6.5,8.7" stroke="var(--accent2)" strokeWidth="1.2" />
      <path d="M2 9l2 3-2 3M22 9l-2 3 2 3" stroke="var(--accent2)" strokeWidth="1.4" />
      <text x="12" y="15.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize="9.5" fontWeight="800">A</text>
    </>
  ),
  rank_s: (
    <>
      <polygon points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7" />
      <path d="M7 2l5 3 5-3M2 12l2.5-2M22 12l-2.5-2M7 22l5-3 5 3" stroke="var(--accent2)" strokeWidth="1.4" />
      <text x="12" y="15.3" textAnchor="middle" fill="var(--accent2)" stroke="none" fontSize="10" fontWeight="800">S</text>
    </>
  ),
  rank_ss: (
    <>
      <polygon points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7" stroke="var(--accent2)" />
      <polygon points="12,4.8 18,8.4 18,15.6 12,19.2 6,15.6 6,8.4" strokeWidth="1.2" />
      <path d="M1 8l3 4-3 4M23 8l-3 4 3 4M8 1l4 2 4-2" stroke="var(--accent2)" strokeWidth="1.4" />
      <text x="12" y="15" textAnchor="middle" fill="currentColor" stroke="none" fontSize="7.8" fontWeight="800">SS</text>
    </>
  ),

  // Momentum Tiers
  mom_0: <polygon points="12,5 19,12 12,19 5,12" />,
  mom_3: (
    <>
      <polygon points="12,3 20,12 12,21 4,12" />
      <polygon points="12,8 16,12 12,16 8,12" stroke="var(--accent2)" />
    </>
  ),
  mom_7: (
    <>
      <path d="M5 17l7-7 7 7M5 11l7-7 7 7" />
      <path d="M8 20l4-4 4 4" stroke="var(--accent2)" />
    </>
  ),
  mom_30: (
    <>
      <path d="M12 2l3 7 6 3-6 3-3 7-3-7-6-3 6-3z" />
      <polygon points="12,8 15,12 12,16 9,12" stroke="var(--accent2)" />
    </>
  ),

  // All 18 DB Achievements
  ach_first_activity: (
    <>
      <polygon points="12,3 17,9 15,18 12,21 9,18 7,9" />
      <path d="M9 12h6" stroke="var(--accent2)" />
    </>
  ),
  ach_first_study: (
    <>
      <path d="M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z" />
      <path d="M7 10h2M15 10h2" stroke="var(--accent2)" />
    </>
  ),
  ach_first_fitness: (
    <>
      <path d="M4 10h3v4H4zM17 10h3v4h-3zM7 7h2v10H7zM15 7h2v10h-2zM9 12h6" />
      <path d="M12 4v3M12 17v3" stroke="var(--accent2)" />
    </>
  ),
  ach_first_hobby: (
    <>
      <polygon points="12,3 14.5,9.5 21,12 14.5,14.5 12,21 9.5,14.5 3,12 9.5,9.5" />
      <path d="M18 4l1 2 2 1" stroke="var(--accent2)" />
    </>
  ),
  ach_all_categories: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M12 3v9l8 4.5M12 12L4 16.5" stroke="var(--accent2)" />
    </>
  ),
  ach_dsa_10: (
    <>
      <rect x="4" y="4" width="7" height="7" />
      <rect x="13" y="4" width="7" height="7" />
      <rect x="4" y="13" width="7" height="7" />
      <polygon points="16.5,13 20,16.5 16.5,20 13,16.5" stroke="var(--accent2)" />
    </>
  ),
  ach_dsa_50: (
    <>
      <path d="M4 20L19 5M14 5h5v5M5 5l6 6M13 13l6 6" />
      <path d="M4 14l6 6" stroke="var(--accent2)" />
    </>
  ),
  ach_level_5: (
    <polygon points="12,3 15,9 21,10 16.5,14.5 17.5,21 12,18 6.5,21 7.5,14.5 3,10 9,9" />
  ),
  ach_level_10: (
    <>
      <polygon points="12,2 15,8 21,9 16.5,13.5 17.5,20 12,17 6.5,20 7.5,13.5 3,9 9,8" />
      <circle cx="12" cy="12" r="2.2" stroke="var(--accent2)" />
    </>
  ),
  ach_level_25: (
    <>
      <path d="M3 18l2-10 4.5 4L12 5l2.5 7L19 8l2 10z" />
      <path d="M4 21h16" stroke="var(--accent2)" />
    </>
  ),
  ach_momentum_3: (
    <>
      <path d="M12 3l6 9-6 9-6-9z" />
      <path d="M12 8l3 4-3 4-3-4z" stroke="var(--accent2)" />
    </>
  ),
  ach_momentum_7: (
    <>
      <path d="M13 2L4 14h7l-1 8 10-12h-7z" />
      <path d="M4 6h4" stroke="var(--accent2)" />
    </>
  ),
  ach_momentum_30: (
    <>
      <polygon points="7,3 17,3 21,9 12,21 3,9" />
      <path d="M3 9h18M7 3l5 6 5-6" stroke="var(--accent2)" />
    </>
  ),
  ach_rank_d: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M8 14l4-4 4 4" stroke="var(--accent2)" />
    </>
  ),
  ach_rank_c: (
    <>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M8 15l4-4 4 4M8 11l4-4 4 4" stroke="var(--accent2)" />
    </>
  ),
  ach_rank_b: (
    <>
      <polygon points="12,2 20,6 20,14 12,22 4,14 4,6" />
      <polygon points="12,7 16,11 12,15 8,11" stroke="var(--accent2)" />
    </>
  ),
  ach_rank_a: (
    <>
      <path d="M6 4h12v5l-4 5h-4L6 9zM12 14v5M8 20h8" />
      <path d="M6 6H3v3l3 2M18 6h3v3l-3 2" stroke="var(--accent2)" />
    </>
  ),
  ach_xp_1000_day: (
    <>
      <polygon points="12,2 14.5,7.5 20.5,5.5 17.5,11 22,14.5 16.5,16 17,22 12,18 7,22 7.5,16 2,14.5 6.5,11 3.5,5.5 9.5,7.5" />
      <circle cx="12" cy="12" r="2" fill="var(--accent2)" stroke="none" />
    </>
  ),
} as const satisfies Record<string, React.ReactNode>;

export type AscendIconName = keyof typeof ICON_PATHS;

interface AscendIconProps {
  name: AscendIconName;
  size?: number;
  className?: string;
  label?: string;
}

export default function AscendIcon({
  name,
  size = 18,
  className = "",
  label,
}: AscendIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={`flex-shrink-0 inline-block ${className}`}
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

export function isAscendIconName(value: string): value is AscendIconName {
  return value in ICON_PATHS;
}

export function getCategoryIconName(cat: string): AscendIconName {
  switch (cat.toUpperCase()) {
    case "STUDY":
    case "ACADEMICS":
      return "cat_study";
    case "FITNESS":
    case "GYM":
      return "cat_fitness";
    case "HOBBY":
    case "HOBBIES":
      return "cat_hobby";
    case "FRONTIER":
      return "ui_goal";
    default:
      return "ui_goal";
  }
}

export function getAttributeIconName(attr: string): AscendIconName {
  switch (attr.toUpperCase()) {
    case "INT":
      return "attr_int";
    case "STR":
      return "attr_str";
    case "DEX":
      return "attr_dex";
    case "FOCUS":
      return "attr_focus";
    case "CREATIVITY":
      return "attr_creativity";
    case "VITALITY":
      return "attr_vitality";
    default:
      return "attr_creativity";
  }
}

export function getFrontierIconName(
  topicTag?: string | null,
  category?: string | null
): AscendIconName {
  const clean = (topicTag ?? "")
    .replace(/^frontier:/i, "")
    .trim()
    .toLowerCase();
  const map: Record<string, AscendIconName> = {
    rust: "fr_rust",
    open_source: "fr_os",
    ui_design: "fr_ui",
    public_speaking: "fr_speak",
    writing: "fr_write",
    running_5k: "fr_5k",
    chess: "fr_chess",
    photography: "fr_photo",
    cooking: "fr_cook",
    calisthenics: "fr_cali",
    music_theory: "fr_music",
    speed_reading: "fr_read",
  };
  return map[clean] ?? getCategoryIconName(category ?? "STUDY");
}

export function getMomentumIconName(days: number): AscendIconName {
  if (days >= 30) return "mom_30";
  if (days >= 7) return "mom_7";
  if (days >= 3) return "mom_3";
  return "mom_0";
}

export function getRankIconName(rank: string): AscendIconName {
  const key = `rank_${rank.toLowerCase()}`;
  return isAscendIconName(key) ? key : "rank_e";
}

export function getAchievementIconName(iconOrKey: string): AscendIconName {
  if (isAscendIconName(iconOrKey)) return iconOrKey;
  const prefixed = `ach_${iconOrKey}`;
  if (isAscendIconName(prefixed)) return prefixed;
  return "ach_rank_a";
}
