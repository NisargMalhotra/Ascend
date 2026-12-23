/**
 * Theme-token utility functions for the ASCEND app.
 * No emojis and no hard-coded dark-only colors.
 */

import {
  getAttributeIconName,
  getCategoryIconName,
  getFrontierIconName,
  type AscendIconName,
} from "@/components/ascend-icon";

/** Returns a theme-aware text color class for a given rank. */
export function getRankColor(rank: string): string {
  const colors: Record<string, string> = {
    E: "text-[var(--muted)]",
    D: "text-[var(--success)]",
    C: "text-[var(--accent)]",
    B: "text-[var(--accent2)]",
    A: "text-[var(--warning)]",
    S: "text-[var(--danger)]",
    SS: "text-[var(--accent)]",
  };
  return colors[rank] ?? "text-[var(--muted)]";
}

/** Returns a subtle border accent class for a given rank. */
export function getRankGlow(rank: string): string {
  const glows: Record<string, string> = {
    E: "border-[var(--border)]",
    D: "border-[var(--success)]",
    C: "border-[var(--accent)]",
    B: "border-[var(--accent2)]",
    A: "border-[var(--warning)]",
    S: "border-[var(--danger)]",
    SS: "border-[var(--accent)]",
  };
  return glows[rank] ?? "border-[var(--border)]";
}

/** Returns CSS token color for a category. */
export function getCategoryToken(cat: string): string {
  switch (cat.toUpperCase()) {
    case "STUDY":
    case "ACADEMICS":
      return "var(--accent)";
    case "FITNESS":
    case "GYM":
      return "var(--warning)";
    case "HOBBY":
    case "HOBBIES":
      return "var(--accent2)";
    default:
      return "var(--accent)";
  }
}

/** Returns custom SVG icon key for a category. */
export function getCategoryIcon(cat: string): AscendIconName {
  return getCategoryIconName(cat);
}

/** Returns topic-specific custom SVG icon key for a Frontier quest. */
export function getFrontierIcon(
  topicTag?: string | null,
  category?: string | null
): AscendIconName {
  return getFrontierIconName(topicTag, category);
}

/** Returns custom SVG icon key for a character attribute. */
export function getAttributeIcon(attr: string): AscendIconName {
  return getAttributeIconName(attr);
}

/** Returns theme-aware badge style tokens for a difficulty level. */
export function getDifficultyBadgeClass(diff: string): string {
  switch (diff.toUpperCase()) {
    case "EASY":
      return "text-[var(--success)] border-[var(--success)] bg-[var(--surface2)]";
    case "MEDIUM":
      return "text-[var(--warning)] border-[var(--warning)] bg-[var(--surface2)]";
    case "HARD":
      return "text-[var(--danger)] border-[var(--danger)] bg-[var(--surface2)]";
    default:
      return "text-[var(--muted)] border-[var(--border)] bg-[var(--surface2)]";
  }
}

/** Formats a number with locale-specific commas. */
export function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}
