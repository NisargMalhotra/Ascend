/**
 * Utility functions for the ASCEND app.
 */

/** Returns a Tailwind text color class for a given rank. */
export function getRankColor(rank: string): string {
  const colors: Record<string, string> = {
    E: "text-gray-400",
    D: "text-green-400",
    C: "text-blue-400",
    B: "text-purple-400",
    A: "text-amber-400",
    S: "text-red-400",
    SS: "text-yellow-300",
  };
  return colors[rank] ?? "text-gray-400";
}

/** Returns a Tailwind shadow/glow class for a given rank. */
export function getRankGlow(rank: string): string {
  const glows: Record<string, string> = {
    E: "shadow-gray-400/20",
    D: "shadow-green-400/20",
    C: "shadow-blue-400/20",
    B: "shadow-purple-400/20",
    A: "shadow-amber-400/20",
    S: "shadow-red-400/30",
    SS: "shadow-yellow-300/40",
  };
  return glows[rank] ?? "shadow-gray-400/20";
}

/** Returns Tailwind color prefix for a category. */
export function getCategoryColor(cat: string): string {
  const colors: Record<string, string> = {
    STUDY: "blue",
    FITNESS: "red",
    HOBBY: "purple",
  };
  return colors[cat] ?? "gray";
}

/** Returns an emoji icon for a category. */
export function getCategoryIcon(cat: string): string {
  const icons: Record<string, string> = {
    STUDY: "📚",
    FITNESS: "🏋️",
    HOBBY: "🎸",
  };
  return icons[cat] ?? "⭐";
}

/** Returns a topic-specific emoji icon for a Frontier quest. */
export function getFrontierIcon(
  topicTag?: string | null,
  category?: string | null
): string {
  const clean = (topicTag ?? "")
    .replace(/^frontier:/i, "")
    .trim()
    .toLowerCase();
  const icons: Record<string, string> = {
    rust: "🦀",
    open_source: "🌐",
    ui_design: "🎨",
    public_speaking: "🎤",
    writing: "✍️",
    running_5k: "🏃",
    chess: "♟️",
    photography: "📷",
    cooking: "🍳",
    calisthenics: "🤸",
    music_theory: "🎼",
    speed_reading: "🗂️",
  };
  return icons[clean] ?? getCategoryIcon(category ?? "STUDY");
}

/** Returns Tailwind color prefix for a difficulty. */
export function getDifficultyColor(diff: string): string {
  const colors: Record<string, string> = {
    EASY: "green",
    MEDIUM: "amber",
    HARD: "red",
  };
  return colors[diff] ?? "gray";
}

/** Formats a number with locale-specific commas. */
export function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

/** Returns an emoji icon for a character attribute. */
export function getAttributeIcon(attr: string): string {
  const icons: Record<string, string> = {
    INT: "🧠",
    STR: "💪",
    DEX: "🏃",
    FOCUS: "🎯",
    CREATIVITY: "🎨",
    VITALITY: "❤️",
  };
  return icons[attr] ?? "✨";
}
