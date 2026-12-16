/** Pure, self-contained functions are also serialized into the pre-paint
 * bootstrap. Keep their dependencies inside the functions so the optimized
 * client bundle and the initial document use identical normalization. */
export type DisplayPreferences = {
  density: "comfortable" | "compact" | "spacious";
  panels: "glass" | "frosted";
  corners: "rounded" | "soft";
  background: number;
  glassOpacity: number;
  glassBlur: number;
  glassTint: string;
  glassTintStrength: number;
  glassReflections: number;
  glassDepth: number;
  /** The assignment window opens full screen on computers (3.23.2). */
  assignmentFull: boolean;
  /** Extra pages turned off in Settings > Features: gone from More, search
   * and the sidebar (lib/extra-pages.ts). Everything is on by default. */
  hiddenPages: string[];
};

export function parseDisplay(raw: string | null): DisplayPreferences {
  let value: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw ?? "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) value = parsed;
  } catch { /* A corrupt preference must never prevent the app opening. */ }
  const bounded = (input: unknown, min: number, max: number, fallback: number) =>
    typeof input === "number" && Number.isFinite(input) ? Math.round(Math.max(min, Math.min(max, input))) : fallback;
  const tint = value.glassTint;
  return {
    density: value.density === "compact" || value.density === "spacious" ? value.density : "comfortable",
    panels: value.panels === "frosted" ? "frosted" : "glass",
    corners: value.corners === "soft" ? "soft" : "rounded",
    background: bounded(value.background, 30, 100, 100),
    glassOpacity: bounded(value.glassOpacity, 55, 98, 66),
    glassBlur: bounded(value.glassBlur, 0, 28, 22),
    glassTint: typeof tint === "string" && (/^#[0-9a-f]{6}$/i.test(tint) || ["neutral", "warm", "cool", "accent"].includes(tint)) ? tint.toLowerCase() : "neutral",
    glassTintStrength: bounded(value.glassTintStrength, 0, 18, 0),
    glassReflections: bounded(value.glassReflections, 0, 100, 70),
    glassDepth: bounded(value.glassDepth, 0, 100, 34),
    assignmentFull: value.assignmentFull === true,
    hiddenPages: Array.isArray(value.hiddenPages)
      ? value.hiddenPages.filter((x): x is string => typeof x === "string" && ["flashcards", "scans", "notes", "analytics", "office-hours", "groups", "projects", "activity", "files"].includes(x))
      : [],
  };
}

export const DEFAULT_DISPLAY = parseDisplay(null);
export type MaterialPreferences = Pick<DisplayPreferences, "panels" | "glassOpacity" | "glassBlur" | "glassTint" | "glassTintStrength" | "glassReflections" | "glassDepth">;
export const DEFAULT_MATERIAL: MaterialPreferences = {
  // Apple-style liquid glass: a light fill, a real blur behind text and a
  // bright rim. Older saved settings are kept as they are.
  panels: "glass", glassOpacity: 66, glassBlur: 22, glassTint: "neutral", glassTintStrength: 0, glassReflections: 70, glassDepth: 34,
};
export const MATERIAL_PRESETS: { id: string; label: string; description: string; settings: MaterialPreferences }[] = [
  { id: "clear", label: "Clear", description: "The most see-through.", settings: { panels: "glass", glassOpacity: 57, glassBlur: 18, glassTint: "neutral", glassTintStrength: 0, glassReflections: 65, glassDepth: 38 } },
  { id: "balanced", label: "Liquid glass", description: "Clear like Apple's glass, still easy to read.", settings: DEFAULT_MATERIAL },
  { id: "soft", label: "Soft", description: "A warmer, frostier finish.", settings: { panels: "glass", glassOpacity: 84, glassBlur: 24, glassTint: "warm", glassTintStrength: 5, glassReflections: 25, glassDepth: 22 } },
  { id: "focus", label: "Focus", description: "Solid panels, fewer reflections.", settings: { panels: "frosted", glassOpacity: 98, glassBlur: 0, glassTint: "neutral", glassTintStrength: 0, glassReflections: 10, glassDepth: 12 } },
];

export function writeDisplay(root: { dataset: Record<string, string | undefined>; style: { setProperty: (key: string, value: string) => void } }, preferences: DisplayPreferences) {
  const tints: Record<string, string> = { neutral: "#a2aab0", warm: "#bda987", cool: "#8baec4", accent: "var(--accent)" };
  root.dataset.material = "custom";
  root.dataset.density = preferences.density;
  root.dataset.panels = preferences.panels;
  root.dataset.corners = preferences.corners;
  const variables: Record<string, string> = {
    "--scene-strength": String(preferences.background / 100),
    "--material-opacity": String(preferences.glassOpacity / 100),
    "--material-blur": `${preferences.glassBlur}px`,
    "--material-tint": tints[preferences.glassTint] ?? preferences.glassTint,
    "--material-tint-strength": `${preferences.glassTintStrength}%`,
    "--material-reflection": String(preferences.glassReflections / 100),
    "--material-depth": String(preferences.glassDepth / 100),
  };
  for (const [key, value] of Object.entries(variables)) root.style.setProperty(key, value);
}

export const DISPLAY_INIT_SCRIPT = `(${writeDisplay.toString()})(document.documentElement,(${parseDisplay.toString()})(localStorage.getItem('docket-display')));`;
