import { DOCKET_URL } from "./api";

/** The student's Docket look, saved on their account (see the web app's
 * src/lib/saved-look.ts) and returned by /api/auth/me as `look`. */
export interface Look {
  theme?: "light" | "dark";
  auto?: boolean;
  scene?: string;
  accent?: string | null;
  still?: boolean;
  display?: string;
}

/** The wallpaper collection in Customize order (src/lib/theme-catalog.ts),
 * with each theme's own accent in light and dark (src/styles/themes.css). */
export const THEME_LIST = [
  { id: "bloom", name: "Bloom", accent: ["#5856d6", "#aeabff"] },
  { id: "tide", name: "Tide", accent: ["#0e7586", "#72d2de"] },
  { id: "daybreak", name: "Daybreak", accent: ["#c04f2b", "#ffae8c"] },
  { id: "meadow", name: "Meadow", accent: ["#3b7a37", "#a3d993"] },
  { id: "prism", name: "Prism", accent: ["#7a4bd8", "#c6a9ff"] },
  { id: "orchid", name: "Orchid", accent: ["#b0347a", "#f4a6cf"] },
  { id: "silk", name: "Silk", accent: ["#6a4cc8", "#bba5ff"] },
  { id: "sandstone", name: "Sandstone", accent: ["#a15330", "#f1b791"] },
  { id: "ripple", name: "Ripple", accent: ["#2f5fc6", "#94b4ff"] },
  { id: "horizon", name: "Horizon", accent: ["#2d6aa3", "#90c2ef"] },
  { id: "alpenglow", name: "Alpenglow", accent: ["#ad4268", "#f5a7c3"] },
  { id: "borealis", name: "Borealis", accent: ["#0d7563", "#72e0c2"] },
  { id: "frost", name: "Frost", accent: ["#376aa2", "#accaf0"] },
  { id: "pearl", name: "Pearl", accent: ["#3a6cd4", "#9fbcff"] },
  { id: "graphite", name: "Graphite", accent: ["#3c3f46", "#d9dbe0"] },
] as const;

/** The accent the theme brings when the student hasn't picked their own. */
export function themeAccent(scene: string | undefined, mode: "light" | "dark"): string | null {
  const id = scene ? (LEGACY[scene] ?? scene) : DEFAULT_SCENE;
  const hit = THEME_LIST.find((x) => x.id === id);
  return hit ? hit.accent[mode === "dark" ? 1 : 0] : null;
}

/** The website's default theme (src/components/theme-provider.tsx). */
export const DEFAULT_SCENE = "bloom";

export const thumbUrl = (id: string, mode: "light" | "dark") => `${DOCKET_URL}/themes/${id}-${mode}-thumb.webp`;

// Mirrors src/lib/theme-catalog.ts and src/lib/theme-scenes.ts.
const THEMES = new Set(["bloom", "tide", "daybreak", "meadow", "prism", "orchid", "silk", "sandstone", "ripple", "horizon", "alpenglow", "borealis", "frost", "pearl", "graphite", "village"]);
const LEGACY: Record<string, string> = {
  paper: "pearl", linen: "pearl", porcelain: "pearl", dunes: "sandstone", ridgeline: "alpenglow", tidal: "tide", ocean: "horizon",
  alpine: "alpenglow", rain: "ripple", forest: "meadow", aurora: "borealis", sunset: "daybreak", garden: "meadow", sakura: "bloom",
  reef: "tide", beach: "daybreak", dino: "meadow",
};
const ATELIER = new Set(["lagoon", "moonrise", "cedar", "cove", "observatory", "terrace"]);

export function wallpaperUrl(scene: string | undefined, mode: "light" | "dark"): string | null {
  const id = scene ? (LEGACY[scene] ?? scene) : DEFAULT_SCENE;
  if (!/^[a-z-]{1,24}$/.test(id)) return null;
  if (THEMES.has(id)) return `${DOCKET_URL}/themes/${id}-${mode}.webp`;
  if (ATELIER.has(id)) return `${DOCKET_URL}/scenes/${id}-${mode}.svg`;
  return `${DOCKET_URL}/scenes/${id}-${mode}-bg.webp`;
}

/** The current theme id, with retired names mapped to their replacements. */
export function sceneId(scene: string | undefined): string {
  return scene ? (LEGACY[scene] ?? scene) : DEFAULT_SCENE;
}
