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

// Mirrors src/lib/theme-catalog.ts and src/lib/theme-scenes.ts.
const THEMES = new Set(["bloom", "tide", "daybreak", "meadow", "prism", "orchid", "silk", "sandstone", "ripple", "horizon", "alpenglow", "borealis", "frost", "pearl", "graphite", "village"]);
const LEGACY: Record<string, string> = {
  paper: "pearl", linen: "pearl", porcelain: "pearl", dunes: "sandstone", ridgeline: "alpenglow", tidal: "tide", ocean: "horizon",
  alpine: "alpenglow", rain: "ripple", forest: "meadow", aurora: "borealis", sunset: "daybreak", garden: "meadow", sakura: "bloom",
  reef: "tide", beach: "daybreak", dino: "meadow",
};
const ATELIER = new Set(["lagoon", "moonrise", "cedar", "cove", "observatory", "terrace"]);

/** The scene a student's look points at, with retired ones mapped. */
export function sceneId(scene: string | undefined | null): string {
  return scene ? (LEGACY[scene] ?? scene) : "horizon";
}

export function wallpaperUrl(scene: string | undefined, mode: "light" | "dark", thumb = false): string | null {
  const id = sceneId(scene);
  if (!/^[a-z-]{1,24}$/.test(id)) return null;
  if (THEMES.has(id)) return `${DOCKET_URL}/themes/${id}-${mode}${thumb ? "-thumb" : ""}.webp`;
  if (ATELIER.has(id)) return `${DOCKET_URL}/scenes/${id}-${mode}.svg`;
  return `${DOCKET_URL}/scenes/${id}-${mode}-bg.webp`;
}
