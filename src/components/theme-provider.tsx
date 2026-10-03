"use client";

import { flushSync } from "react-dom";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { ExtractedTheme } from "@/lib/image-theme";

export type Theme = "light" | "dark";
export type Scene = "classic" | "ocean" | "forest" | "beach" | "sunset" | "aurora" | "dragon" | "sakura" | "dino" | "space" | "racing" | "synthwave" | "city" | "alpine" | "reef" | "rain" | "garden" | "custom";
const STORAGE_KEY = "docket-theme";
const SCENE_STORAGE_KEY = "docket-scene";
const CUSTOM_THEME_KEY = "docket-custom-theme";
export type SceneGroup = "Quiet" | "Cinematic" | "Living";
export const SCENES: { id: Exclude<Scene, "custom">; label: string; group: SceneGroup }[] = [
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

/** Inline, runs before paint (see next/script strategy="beforeInteractive"
 * in the root layout) so there's never a flash of the wrong theme/scene. */
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    // Weaker machines (most school Chromebooks) get a lighter glass so
    // blur doesn't eat every frame. See [data-perf="lite"] in globals.css.
    var cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
    if (cores <= 4 || mem <= 4) document.documentElement.setAttribute('data-perf', 'lite');
  } catch (e) {}
  try {
    var t = localStorage.getItem('${STORAGE_KEY}');
    if (t !== 'light' && t !== 'dark') t = 'light';
    var s = localStorage.getItem('${SCENE_STORAGE_KEY}');
    if (!s || !['classic','ocean','forest','beach','sunset','aurora','dragon','sakura','dino','space','racing','synthwave','city','alpine','reef','rain','garden','custom'].includes(s)) s = 'classic';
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
    }
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-scene', s);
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

/** Applies a theme/scene change as one GPU crossfade of the whole page
 * (View Transitions) with every per-element CSS transition switched off
 * for that frame. Without this, hundreds of elements each animate their
 * colors while every blurred glass panel re-renders, which stutters. */
function crossfade(apply: () => void) {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("theme-switching");
  const done = () => requestAnimationFrame(() => root.classList.remove("theme-switching"));
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  // While a window (e.g. Customize) is open, a whole-page snapshot crossfade
  // is heavy and stutters behind the glass. Swap instantly and let just the
  // scene fade in instead.
  // Everywhere — windows included — the switch is one quick crossfade of
  // the whole screen on the GPU. (Easing every element's colors instead
  // re-blurred every glass panel on every frame, which lagged.)
  if (!reduce && doc.startViewTransition) {
    doc.startViewTransition(() => flushSync(apply)).finished.finally(done);
  } else {
    apply();
    done();
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [scene, setSceneState] = useState<Scene>("classic");
  const [customTheme, setCustomThemeState] = useState<ExtractedTheme | null>(null);

  useEffect(() => {
    const storedTheme = localStorage.getItem(STORAGE_KEY);
    setThemeState(storedTheme === "dark" ? "dark" : "light");
    const stored = readStoredCustomTheme();
    setCustomThemeState(stored);
    const storedScene = localStorage.getItem(SCENE_STORAGE_KEY);
    const validScenes = [...SCENES.map((s) => s.id), "custom"];
    setSceneState(validScenes.includes(storedScene as Scene) && (storedScene !== "custom" || stored) ? (storedScene as Scene) : "classic");
  }, []);

  function applyTheme(next: Theme) {
    setThemeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.setAttribute("data-theme", next);
  }

  function setTheme(next: Theme) {
    crossfade(() => applyTheme(next));
  }

  function setScene(next: Scene) {
    crossfade(() => {
      setSceneState(next);
      localStorage.setItem(SCENE_STORAGE_KEY, next);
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
