/**
 * Single data-driven registry for all 7 ASCEND themes.
 *
 * Swapping background paintings or adding separated figure/cape layers later
 * only requires updating files in `public/themes/<slug>/` and this registry —
 * zero component edits needed.
 */

export type ThemeKey =
  | "abyssal_aether"
  | "crimson_eclipse"
  | "jade_tempest"
  | "ivory_cobalt_crest"
  | "astral_airy_blue"
  | "iron_bastion_lava"
  | "petal_horizon_sakura";

export type ParticleKind =
  | "motes"
  | "crimson_embers"
  | "leaves"
  | "feathers"
  | "crystals"
  | "bastion_ash"
  | "petals";

export type AtmoKind =
  | "rift"
  | "eclipse"
  | "jade_wind"
  | "sky_sheen"
  | "astral_shafts"
  | "lava_breath"
  | "sakura_sun";

export interface ClothLayerConfig {
  /** Public path to transparent PNG cape/scarf sprite */
  src: string;
  /** Source background pixel coordinates (1344×756 reference canvas) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Wind wave displacement amplitude in px */
  amp: number;
  /** Oscillation frequency (rad/s) */
  freq: number;
}

export interface ThemeConfig {
  key: ThemeKey;
  code: string;
  name: string;
  shortName: string;
  mood: string;
  rankTitle: string;
  isLight: boolean;
  /** Preview swatches for ThemePicker */
  swatches: {
    bg: string;
    surface: string;
    accent: string;
    accent2: string;
  };
  /** Asset paths under /public/themes/<slug>/ */
  bgSrc: string;
  bgPos: "right center" | "left center" | "center center";
  /** Source art dimensions for exact cover-aligned canvas sprite math */
  srcWidth: number;
  srcHeight: number;
  /**
   * Normalized horizontal focal center (0..1 of srcWidth) of the hero figure
   * (or sanctuary spire for figure-free themes). Used in Layout B (>= 1360px)
   * to shift the entire painting (+ cloth + overlay together) right into the
   * unobstructed art strip.
   */
  figureAnchorX: number;
  /** Whether this painting features a foreground character silhouette */
  hasFigure: boolean;
  figureSrc?: string;
  overlaySrc?: string;
  cloth?: ClothLayerConfig;
  particle: ParticleKind;
  atmoKind: AtmoKind;
  particleLabel: string;
  /** Original anime-spirit quotes cycled quietly in empty space (24s default) */
  quotes: string[];
  /** Minimum verified WCAG AA contrast ratio across all text/chip/button pairs */
  minWcag: string;
}

export const DEFAULT_THEME: ThemeKey = "abyssal_aether";
export const THEME_STORAGE_KEY = "ascend_theme";
export const MOTION_STORAGE_KEY = "ascend_motion";

export const THEMES: ThemeConfig[] = [
  {
    key: "abyssal_aether",
    code: "01",
    name: "Abyssal Aether",
    shortName: "Abyssal",
    mood: "Midnight slate-indigo with cyan & violet sky rift.",
    rankTitle: "Rift Walker",
    isLight: false,
    swatches: { bg: "#080B14", surface: "#101626", accent: "#38D9F5", accent2: "#A78BFA" },
    bgSrc: "/themes/abyssal_aether/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.815,
    hasFigure: true,
    cloth: {
      src: "/themes/abyssal_aether/cloth.png",
      x: 1136,
      y: 396,
      w: 28,
      h: 34,
      amp: 3.4,
      freq: 2.35,
    },
    particle: "motes",
    atmoKind: "rift",
    particleLabel: "Spirit motes",
    quotes: [
      "Rise before doubt writes your story.",
      "Quiet nights forge sharp tomorrows.",
      "Every logged hour tilts the skyline.",
    ],
    minWcag: "5.95:1",
  },
  {
    key: "crimson_eclipse",
    code: "02",
    name: "Crimson Eclipse",
    shortName: "Crimson",
    mood: "Obsidian charcoal beneath an eclipsed crimson moon.",
    rankTitle: "Ember Vanguard",
    isLight: false,
    swatches: { bg: "#0E090B", surface: "#1A1115", accent: "#FF5A5F", accent2: "#F5B942" },
    bgSrc: "/themes/crimson_eclipse/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.745,
    hasFigure: true,
    particle: "crimson_embers",
    atmoKind: "eclipse",
    particleLabel: "Crimson embers",
    quotes: [
      "Steel remembers every quiet rep.",
      "Hold the line when the eclipse rises.",
      "Momentum grows in ordinary hours.",
    ],
    minWcag: "5.60:1",
  },
  {
    key: "jade_tempest",
    code: "03",
    name: "Jade Tempest",
    shortName: "Jade",
    mood: "Cedar-pine ink lit by drifting jade spirit wind.",
    rankTitle: "Ridge Disciple",
    isLight: false,
    swatches: { bg: "#071110", surface: "#0F1F1D", accent: "#34E0A1", accent2: "#E9C46A" },
    bgSrc: "/themes/jade_tempest/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.715,
    hasFigure: true,
    cloth: {
      src: "/themes/jade_tempest/cloth.png",
      x: 1001,
      y: 310,
      w: 26,
      h: 17,
      amp: 3.1,
      freq: 2.8,
    },
    particle: "leaves",
    atmoKind: "jade_wind",
    particleLabel: "Jade leaves",
    quotes: [
      "One calm step outweighs a thousand vows.",
      "Steady breath moves mountains slowly.",
      "Return to the path without regret.",
    ],
    minWcag: "5.40:1",
  },
  {
    key: "ivory_cobalt_crest",
    code: "04B",
    name: "Ivory Vanguard — Cobalt Crest",
    shortName: "Cobalt Crest",
    mood: "Crisp alabaster above sunlit sky aqueducts & crimson banners.",
    rankTitle: "Sky Sentinel",
    isLight: true,
    swatches: { bg: "#F7F9FC", surface: "#FFFFFF", accent: "#1D4ED8", accent2: "#BE123C" },
    bgSrc: "/themes/ivory_cobalt_crest/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.765,
    hasFigure: true,
    particle: "feathers",
    atmoKind: "sky_sheen",
    particleLabel: "Ivory feathers",
    quotes: [
      "Clear skies favor steady blades.",
      "Climb higher than yesterday's comfort.",
      "Discipline turns ambition into footing.",
    ],
    minWcag: "4.77:1",
  },
  {
    key: "astral_airy_blue",
    code: "05",
    name: "Astral",
    shortName: "Astral",
    mood: "Soft airy sky-mist blue floating crystal sanctuary.",
    rankTitle: "Spire Scholar",
    isLight: true,
    swatches: { bg: "#EBF3FA", surface: "#F5FAFE", accent: "#0E649B", accent2: "#4F4F9F" },
    bgSrc: "/themes/astral_airy_blue/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.78,
    hasFigure: false,
    particle: "crystals",
    atmoKind: "astral_shafts",
    particleLabel: "Crystal light",
    quotes: [
      "Clarity turns weight into light.",
      "Small crystal habits build the spire.",
      "Move lightly, aim unmistakably true.",
    ],
    minWcag: "5.10:1",
  },
  {
    key: "iron_bastion_lava",
    code: "06",
    name: "Iron Bastion",
    shortName: "Bastion",
    mood: "Neutral graphite citadel over warm molten lava orange.",
    rankTitle: "Iron Warden",
    isLight: false,
    swatches: { bg: "#141619", surface: "#1E2126", accent: "#FF7A2F", accent2: "#8CB8DE" },
    bgSrc: "/themes/iron_bastion_lava/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.82,
    hasFigure: true,
    overlaySrc: "/themes/iron_bastion_lava/overlay.png",
    particle: "bastion_ash",
    atmoKind: "lava_breath",
    particleLabel: "Embers & ash",
    quotes: [
      "Forged in silence, proven in motion.",
      "Heat shapes steel that refuses to bend.",
      "Endure the storm, keep the forge lit.",
    ],
    minWcag: "5.32:1",
  },
  {
    key: "petal_horizon_sakura",
    code: "07",
    name: "Petal Horizon",
    shortName: "Sakura",
    mood: "Soft blush daylight under drifting sakura boughs.",
    rankTitle: "Petal Drifter",
    isLight: true,
    swatches: { bg: "#FFF4F7", surface: "#FFFFFF", accent: "#BE185D", accent2: "#433878" },
    bgSrc: "/themes/petal_horizon_sakura/bg.jpg",
    bgPos: "right center",
    srcWidth: 1344,
    srcHeight: 756,
    figureAnchorX: 0.755,
    hasFigure: true,
    particle: "petals",
    atmoKind: "sakura_sun",
    particleLabel: "Sakura petals",
    quotes: [
      "Every quiet season shapes the bloom.",
      "Show up gently, grow relentlessly.",
      "Soft days build unbreakable roots.",
    ],
    minWcag: "5.06:1",
  },
];

export const THEME_MAP: Record<ThemeKey, ThemeConfig> = Object.fromEntries(
  THEMES.map((t) => [t.key, t])
) as Record<ThemeKey, ThemeConfig>;

export function isThemeKey(value: unknown): value is ThemeKey {
  return typeof value === "string" && value in THEME_MAP;
}

export function resolveTheme(value: unknown): ThemeKey {
  return isThemeKey(value) ? value : DEFAULT_THEME;
}
