/*
 * Docket's wallpaper collection. Each theme is a painted picture
 * (scripts/theme-wallpapers.mjs, from scripts/themes/looks.mjs) in a light
 * and a dark version, plus the accent colour that belongs to it
 * (src/styles/themes.css). Colour gathers at the edges so the middle,
 * where the work sits under the glass, stays calm.
 *
 * Older scenes are retired. A free one someone was using moves to its
 * closest match here (LEGACY_THEME_MAP). One that was bought with gems
 * stays available to its owner under "Earlier themes".
 */

export type ThemeGroup = "Glow" | "Forms" | "Places" | "Quiet";

export interface ThemeInfo {
  id: string;
  name: string;
  group: ThemeGroup;
  /** One short line in Customize. */
  blurb: string;
  /** Shown first in the onboarding picker. */
  featured?: boolean;
}

export const THEMES = [
  { id: "bloom", name: "Bloom", group: "Glow", blurb: "Periwinkle, lilac and a little blush", featured: true },
  { id: "tide", name: "Tide", group: "Glow", blurb: "Sea glass and open water", featured: true },
  { id: "daybreak", name: "Daybreak", group: "Glow", blurb: "Peach and coral, early light", featured: true },
  { id: "meadow", name: "Meadow", group: "Glow", blurb: "Sage, lime and warm sun" },
  { id: "prism", name: "Prism", group: "Glow", blurb: "Every colour, softly" },
  { id: "orchid", name: "Orchid", group: "Glow", blurb: "Rose and violet, warm and bright" },
  { id: "silk", name: "Silk", group: "Forms", blurb: "Two ribbons of violet light", featured: true },
  { id: "sandstone", name: "Sandstone", group: "Forms", blurb: "Warm dunes with lit edges" },
  { id: "ripple", name: "Ripple", group: "Forms", blurb: "Calm blue water in layers" },
  { id: "horizon", name: "Horizon", group: "Places", blurb: "Sea and sky meeting at dawn" },
  { id: "alpenglow", name: "Alpenglow", group: "Places", blurb: "Rose light on distant peaks", featured: true },
  { id: "borealis", name: "Borealis", group: "Places", blurb: "Northern lights over a still sky" },
  { id: "frost", name: "Frost", group: "Quiet", blurb: "Clear winter air" },
  { id: "pearl", name: "Pearl", group: "Quiet", blurb: "Barely there, a soft sheen" },
  { id: "graphite", name: "Graphite", group: "Quiet", blurb: "Neutral and focused" },
] as const satisfies readonly ThemeInfo[];

export type ThemeId = (typeof THEMES)[number]["id"];

export const THEME_GROUPS: { name: ThemeGroup; note: string }[] = [
  { name: "Glow", note: "Soft colour fields" },
  { name: "Forms", note: "Shapes catching the light" },
  { name: "Places", note: "Atmosphere, not detail" },
  { name: "Quiet", note: "Almost nothing at all" },
];

export const THEME_IDS: readonly string[] = THEMES.map((t) => t.id);
export const isThemeId = (id: string | null | undefined): id is ThemeId => !!id && THEME_IDS.includes(id);

/** Bump a theme's number when its picture is repainted, so browsers and
 * the service worker fetch the new one. */
const THEME_VERSION: Partial<Record<ThemeId, string>> = {};

export function themeAsset(id: string, mode: "light" | "dark", size: "full" | "thumb" = "full") {
  const v = THEME_VERSION[id as ThemeId];
  return `/themes/${id}-${mode}${size === "thumb" ? "-thumb" : ""}.webp${v ? `?v=${v}` : ""}`;
}

/** Free scenes that are gone, and the theme each one becomes. */
export const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  paper: "pearl",
  linen: "pearl",
  porcelain: "pearl",
  dunes: "sandstone",
  ridgeline: "alpenglow",
  tidal: "tide",
  ocean: "horizon",
  alpine: "alpenglow",
  rain: "ripple",
  forest: "meadow",
  aurora: "borealis",
  sunset: "daybreak",
  garden: "meadow",
  sakura: "bloom",
  reef: "tide",
  beach: "daybreak",
  dino: "meadow",
};

/** Scenes that were bought with gems. They stay with whoever owns them. */
export const EARLIER_THEMES = [
  { id: "cedar", name: "Cedar" },
  { id: "cove", name: "Cove" },
  { id: "observatory", name: "Observatory" },
  { id: "terrace", name: "Terraces" },
  { id: "lagoon", name: "Lagoon" },
  { id: "moonrise", name: "Moonrise" },
  { id: "racing", name: "Circuit" },
  { id: "city", name: "Metropolis" },
  { id: "synthwave", name: "Night Drive" },
  { id: "dragon", name: "Ember" },
  { id: "space", name: "Deep Space" },
] as const;

export const SEASONAL_THEMES = [{ id: "village", name: "Christmas Eve", blurb: "String lights and falling snow" }] as const;

/** Christmas Eve shows from November through the holidays. */
export function seasonalThemesVisible(now = new Date()) {
  const md = (now.getMonth() + 1) * 100 + now.getDate();
  return md >= 1101 || md <= 104;
}
