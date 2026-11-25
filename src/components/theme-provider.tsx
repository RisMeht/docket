"use client";

import { saveLookSoon } from "@/lib/look-client";
import { applyAccent, getAccent } from "@/lib/appearance-prefs";
import { SIDEBAR_INIT_SCRIPT } from "@/lib/sidebar-settings";
import { DISPLAY_INIT_SCRIPT } from "@/lib/display-settings";
import { flushSync } from "react-dom";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ATELIER_SCENES } from "@/lib/theme-scenes";
import type { ExtractedTheme } from "@/lib/image-theme";

export type Theme = "light" | "dark";
export type Scene = typeof ATELIER_SCENES[number] | "classic" | "ocean" | "forest" | "beach" | "sunset" | "aurora" | "dragon" | "sakura" | "dino" | "space" | "racing" | "synthwave" | "city" | "alpine" | "reef" | "rain" | "garden" | "custom";
const STORAGE_KEY = "docket-theme";
const SCENE_STORAGE_KEY = "docket-scene";
const CUSTOM_THEME_KEY = "docket-custom-theme";
export type SceneGroup = "Minimal" | "Landscapes" | "Detailed" | "Quiet" | "Cinematic" | "Living";
export const SCENES: { id: Exclude<Scene, "custom">; label: string; group: SceneGroup }[] = [
  { id: "paper", label: "Paper", group: "Minimal" },
  { id: "dunes", label: "Dunes", group: "Landscapes" },
  { id: "lagoon", label: "Lagoon", group: "Landscapes" },
  { id: "moonrise", label: "Moonrise", group: "Landscapes" },
  { id: "linen", label: "Linen", group: "Minimal" },
  { id: "porcelain", label: "Porcelain", group: "Minimal" },
  { id: "ridgeline", label: "Ridgeline", group: "Landscapes" },
  { id: "tidal", label: "Tidal", group: "Landscapes" },
  { id: "cedar", label: "Cedar", group: "Detailed" },
  { id: "cove", label: "Cove", group: "Detailed" },
  { id: "observatory", label: "Observatory", group: "Detailed" },
  { id: "terrace", label: "Terraces", group: "Detailed" },
  { id: "village", label: "Winter village", group: "Detailed" },
  { id: "classic", label: "Studio", group: "Quiet" },
  { id: "ocean", label: "Coast", group: "Quiet" },
  { id: "alpine", label: "Alpine", group: "Quiet" },
  { id: "rain", label: "Rainfall", group: "Quiet" },
  { id: "forest", label: "Woodland", group: "Quiet" },
  { id: "aurora", label: "Aurora", group: "Quiet" },
  { id: "sunset", label: "Dusk", group: "Quiet" },
  { id: "racing", label: "Circuit", group: "Cinematic" },
  { id: "city", label: "Metropolis", group: "Cinematic" },
  { id: "synthwave", label: "Night Drive", group: "Cinematic" },
  { id: "dragon", label: "Ember", group: "Cinematic" },
  { id: "space", label: "Deep Space", group: "Cinematic" },
  { id: "garden", label: "Wildflower", group: "Living" },
  { id: "sakura", label: "Blossom", group: "Living" },
  { id: "reef", label: "Reef", group: "Living" },
  { id: "beach", label: "Sol", group: "Living" },
  { id: "dino", label: "Mesozoic", group: "Living" },
];

function applyCustomTheme(custom: ExtractedTheme) {
  const root = document.documentElement.style;
  root.setProperty("--accent", custom.accent);
  root.setProperty("--accent-hover", custom.accentHover);
  root.setProperty("--accent-soft", `${custom.accent}1a`);
  root.setProperty("--accent-ring", `${custom.accent}59`);
}

function clearCustomThemeOverrides() {
  const root = document.documentElement.style;
  root.removeProperty("--accent");
  root.removeProperty("--accent-hover");
  root.removeProperty("--accent-soft");
  root.removeProperty("--accent-ring");
  // A custom background's colors are gone; the accent you picked stays.
  const accent = getAccent();
  if (accent) applyAccent(accent);
}

export function readStoredCustomTheme(): ExtractedTheme | null {
  try {
    const raw = localStorage.getItem(CUSTOM_THEME_KEY);
    return raw ? (JSON.parse(raw) as ExtractedTheme) : null;
  } catch {
    return null;
  }
}

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggle: () => void;
  scene: Scene;
  setScene: (scene: Scene) => void;
  customTheme: ExtractedTheme | null;
  setCustomTheme: (theme: ExtractedTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Inline, runs before paint (a plain <script> in the root layout's
 * head) so there's never a flash of the wrong theme/scene. */
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    // Weaker machines (most school Chromebooks) get a lighter glass so
    // blur doesn't eat every frame. See [data-perf="lite"] in globals.css.
    // iPhones and iPads blur with ease, but Safari reports few cores, so
    // they'd lose the blur behind every window for nothing.
    var cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
    var apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!apple && (cores <= 4 || mem <= 4)) document.documentElement.setAttribute('data-perf', 'lite');
  } catch (e) {}
  try {
    // Christmas mode's background, remembered so it's there from the first
    // frame (see ChristmasMode). Only in December and early January.
    var d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate();
    if (localStorage.getItem('docket-xmas-scene') === '1' && (md >= 1101 || md <= 104)) document.documentElement.setAttribute('data-xmas-scene', '');
  } catch (e) {}
  try {
    var t = localStorage.getItem('${STORAGE_KEY}');
    if (t !== 'light' && t !== 'dark') t = 'light';
    var s = localStorage.getItem('${SCENE_STORAGE_KEY}');
    if (!s || !${JSON.stringify([...SCENES.map((scene) => scene.id), 'custom'])}.includes(s)) s = 'classic';
    if (s === 'custom') {
      var raw = localStorage.getItem('${CUSTOM_THEME_KEY}');
      var custom = raw ? JSON.parse(raw) : null;
      if (custom && custom.accent) {
        t = custom.isDark ? 'dark' : 'light';
        var root = document.documentElement.style;
        root.setProperty('--accent', custom.accent);
        root.setProperty('--accent-hover', custom.accentHover);
        root.setProperty('--accent-soft', custom.accent + '1a');
        root.setProperty('--accent-ring', custom.accent + '59');
      } else {
        s = 'classic';
      }
    }
    // The marketing page always renders in its own neutral look, never the
    // visitor's saved theme.
    if (location.pathname === '/') {
      t = 'light';
      s = 'classic';
      var st = document.documentElement.style;
      ['--accent','--accent-hover','--accent-soft','--accent-ring'].forEach(function (k) { st.removeProperty(k); });
    }
    // Custom accent color and paused backgrounds (Customize → Appearance).
    if (location.pathname !== '/') {
      var accent = localStorage.getItem('docket-accent');
      if (accent && /^#[0-9a-fA-F]{6}$/.test(accent)) {
        var r = document.documentElement.style;
        r.setProperty('--accent', accent);
        r.setProperty('--accent-hover', 'color-mix(in srgb, ' + accent + ' 85%, black)');
        r.setProperty('--accent-soft', 'color-mix(in srgb, ' + accent + ' 14%, transparent)');
        r.setProperty('--accent-ring', 'color-mix(in srgb, ' + accent + ' 35%, transparent)');
      }
      if (localStorage.getItem('docket-still') === '1') document.documentElement.setAttribute('data-still', '');
      ${DISPLAY_INIT_SCRIPT}
      ${SIDEBAR_INIT_SCRIPT}
    }
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-scene', s);
    // Start downloading the background picture now, before the app loads.
    if (s !== 'classic' && s !== 'custom' && location.pathname !== '/') {
      var pre = document.createElement('link');
      pre.rel = 'preload';
      pre.as = 'image';
      pre.href = '/scenes/' + s + '-' + t + (${JSON.stringify(ATELIER_SCENES)}.includes(s) ? '.svg' : '-bg.webp');
      pre.setAttribute('fetchpriority', 'high');
      document.head.appendChild(pre);
    }
  } catch (e) {}
})();
`;

/** Mounted by the landing page: pins the document to the neutral light
 * look while it's showing, then restores the visitor's own theme when they
 * navigate into the app. */
export function NeutralThemeScope() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", "light");
    root.setAttribute("data-scene", "classic");
    clearCustomThemeOverrides();
    // Restore from saved settings, not from the attributes present on
    // mount: the init script has already neutralized those on "/".
    return () => {
      const storedTheme = localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
      const storedScene = localStorage.getItem(SCENE_STORAGE_KEY) ?? "classic";
      const custom = readStoredCustomTheme();
      if (storedScene === "custom" && custom) {
        applyCustomTheme(custom);
        root.setAttribute("data-theme", custom.isDark ? "dark" : "light");
      } else {
        root.setAttribute("data-theme", storedTheme);
      }
      root.setAttribute("data-scene", storedScene === "custom" && !custom ? "classic" : storedScene);
    };
  }, []);
  return null;
}

/** Applies a theme/scene change in one frame with every per-element CSS
 * transition switched off, so hundreds of elements don't each ease their
 * colors while the glass re-blurs. The background scene crossfades on its
 * own (see SceneBackground). A whole-page View Transition used to do this,
 * but its snapshot was taken half-painted behind open windows (missing
 * titles, blank tiles, the blur dropping out), which is what made
 * switching look buggy. */
function crossfade(apply: () => void) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  // A microtask later (still before paint), so a change made from an effect
  // doesn't call flushSync while React is rendering (it errored on Today).
  queueMicrotask(() => flushSync(apply));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
}

const subscribeHydration = () => () => {};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [scene, setSceneState] = useState<Scene>("classic");
  const [customTheme, setCustomThemeState] = useState<ExtractedTheme | null>(null);

  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [restored, setRestored] = useState(false);
  // Read browser preferences once after hydration, before rendering the
  // themed children. The init script already applied their CSS before paint.
  if (hydrated && !restored) {
    setRestored(true);
    try {
      const storedTheme = localStorage.getItem(STORAGE_KEY);
      setThemeState(storedTheme === "dark" ? "dark" : "light");
      const stored = readStoredCustomTheme();
      setCustomThemeState(stored);
      const storedScene = localStorage.getItem(SCENE_STORAGE_KEY);
      const validScenes = [...SCENES.map((s) => s.id), "custom"];
      setSceneState(validScenes.includes(storedScene as Scene) && (storedScene !== "custom" || stored) ? (storedScene as Scene) : "classic");
    } catch { /* Storage can be unavailable in private browsing. */ }
  }

  function applyTheme(next: Theme) {
    setThemeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    saveLookSoon();
    document.documentElement.setAttribute("data-theme", next);
  }

  function setTheme(next: Theme) {
    crossfade(() => applyTheme(next));
  }

  function setScene(next: Scene) {
    crossfade(() => {
      setSceneState(next);
      localStorage.setItem(SCENE_STORAGE_KEY, next);
      saveLookSoon();
      document.documentElement.setAttribute("data-scene", next);
      if (next !== "custom") clearCustomThemeOverrides();
      else if (customTheme) applyCustomTheme(customTheme);
    });
  }

  function setCustomTheme(next: ExtractedTheme) {
    setCustomThemeState(next);
    localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify(next));
    crossfade(() => {
      applyCustomTheme(next);
      applyTheme(next.isDark ? "dark" : "light");
      setSceneState("custom");
      localStorage.setItem(SCENE_STORAGE_KEY, "custom");
      document.documentElement.setAttribute("data-scene", "custom");
    });
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggle: () => setTheme(theme === "light" ? "dark" : "light"),
        scene,
        setScene,
        customTheme,
        setCustomTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
