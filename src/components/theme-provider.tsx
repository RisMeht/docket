"use client";

import { saveLookSoon } from "@/lib/look-client";
import { applyAccent, getAccent } from "@/lib/appearance-prefs";
import { SIDEBAR_INIT_SCRIPT } from "@/lib/sidebar-settings";
import { DISPLAY_INIT_SCRIPT } from "@/lib/display-settings";
import { flushSync } from "react-dom";

import { createContext, useContext, useEffect, useEffectEvent, useState, useSyncExternalStore, type ReactNode } from "react";
import { ATELIER_SCENES } from "@/lib/theme-scenes";
import { THEMES, THEME_IDS, EARLIER_THEMES, SEASONAL_THEMES, LEGACY_THEME_MAP, type ThemeGroup, type ThemeId } from "@/lib/theme-catalog";
import { THEME_COOKIE } from "@/lib/look-storage";
import type { ExtractedTheme } from "@/lib/image-theme";

export type Theme = "light" | "dark";
/** What the student picked: a fixed brightness, or follow the device. */
export type Appearance = Theme | "auto";
type EarlierId = (typeof EARLIER_THEMES)[number]["id"];
export type Scene = ThemeId | EarlierId | "village" | "classic" | "custom";
const STORAGE_KEY = "docket-theme";
const APPEARANCE_KEY = "docket-appearance";
const SCENE_STORAGE_KEY = "docket-scene";
const CUSTOM_THEME_KEY = "docket-custom-theme";
export type SceneGroup = ThemeGroup | "Earlier" | "Seasonal" | "Plain";
/** Every background that can be shown. Customize lists the collection;
 * earlier themes only for their owners, the village only in season. */
export const SCENES: { id: Exclude<Scene, "custom">; label: string; group: SceneGroup }[] = [
  ...THEMES.map((t) => ({ id: t.id, label: t.name, group: t.group })),
  { id: "classic", label: "Plain", group: "Plain" },
  ...SEASONAL_THEMES.map((t) => ({ id: t.id, label: t.name, group: "Seasonal" as const })),
  ...EARLIER_THEMES.map((t) => ({ id: t.id, label: t.name, group: "Earlier" as const })),
];
const VALID_SCENES: string[] = [...SCENES.map((s) => s.id), "custom"];

/** A saved scene, brought up to date: a retired free scene becomes its
 * closest theme; anything unknown becomes the default. */
export const DEFAULT_SCENE: ThemeId = "bloom";
export function resolveScene(stored: string | null | undefined): Exclude<Scene, "custom"> | "custom" {
  if (stored && LEGACY_THEME_MAP[stored]) return LEGACY_THEME_MAP[stored];
  return stored && VALID_SCENES.includes(stored) ? (stored as Scene) : DEFAULT_SCENE;
}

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
  /** Light, dark, or follow the device ("auto"). */
  appearance: Appearance;
  setAppearance: (appearance: Appearance) => void;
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
  var xmasScene = false;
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
    // The installed Home Screen app (no browser bars), before first paint.
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) {
      document.documentElement.setAttribute('data-standalone', '');
      // Once per launch: the launch screen carries on into the page (LaunchSplash).
      if (!sessionStorage.getItem('docket-launched')) { sessionStorage.setItem('docket-launched', '1'); document.documentElement.setAttribute('data-launching', ''); }
    }
  } catch (e) {}
  try {
    // Christmas mode's background, remembered so it's there from the first
    // frame (see ChristmasMode). Only in December and early January.
    var d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate();
    if (localStorage.getItem('docket-xmas-scene-v2') === '1' && (md >= 1101 || md <= 104)) {
      document.documentElement.setAttribute('data-xmas-scene', '');
      xmasScene = true;
      var xl = document.createElement('link'), dk = localStorage.getItem('${STORAGE_KEY}') === 'dark' || (localStorage.getItem('${APPEARANCE_KEY}') === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
      xl.rel = 'preload'; xl.as = 'image'; xl.href = '/themes/village-' + (dk ? 'dark' : 'light') + '.webp'; xl.setAttribute('fetchpriority', 'high');
      document.head.appendChild(xl);
      // Painted by SceneBackground's placeholder before the app has loaded.
      document.documentElement.style.setProperty('--scene-boot', 'url(' + xl.href + '), url(/themes/village-' + (dk ? 'dark' : 'light') + '-thumb.webp)');
      document.documentElement.style.setProperty('--scene-boot-pos', '82% 50%');
    }
  } catch (e) {}
  try {
    var t = localStorage.getItem('${STORAGE_KEY}');
    // Nothing saved yet (a new device): follow the device, like the launch
    // screen does, so the first paint doesn't go light and then dark.
    var fresh = t !== 'light' && t !== 'dark';
    if (fresh) t = 'light';
    // "Auto" follows the device, decided here so the first frame is right.
    // ...unless sign-in left the account's own choice in a cookie.
    var ck = fresh ? (document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/) || [])[1] : null;
    if (ck) t = ck;
    else if (fresh || localStorage.getItem('${APPEARANCE_KEY}') === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var s = localStorage.getItem('${SCENE_STORAGE_KEY}');
    // A retired free scene becomes its closest new theme, once.
    var moved = ${JSON.stringify(LEGACY_THEME_MAP)}[s];
    if (moved) { s = moved; localStorage.setItem('${SCENE_STORAGE_KEY}', s); }
    if (!s || !${JSON.stringify(VALID_SCENES)}.includes(s)) s = '${DEFAULT_SCENE}';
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
        s = '${DEFAULT_SCENE}';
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
    // Start downloading the background picture now, before the app loads,
    // and paint it from the first frame (SceneBackground's placeholder).
    // Not when Christmas Eve covers it: that one is already on its way.
    if (s !== 'classic' && s !== 'custom' && location.pathname !== '/' && !xmasScene) {
      var pre = document.createElement('link');
      var collection = ${JSON.stringify([...THEME_IDS, "village"])}.includes(s);
      pre.rel = 'preload';
      pre.as = 'image';
      pre.href = collection ? '/themes/' + s + '-' + t + '.webp' : '/scenes/' + s + '-' + t + (${JSON.stringify(ATELIER_SCENES)}.includes(s) ? '.svg' : '-bg.webp');
      pre.setAttribute('fetchpriority', 'high');
      document.head.appendChild(pre);
      document.documentElement.style.setProperty('--scene-boot', 'url(' + pre.href + ')' + (collection ? ', url(/themes/' + s + '-' + t + '-thumb.webp)' : ''));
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
      const storedScene = resolveScene(localStorage.getItem(SCENE_STORAGE_KEY));
      const custom = readStoredCustomTheme();
      if (storedScene === "custom" && custom) {
        applyCustomTheme(custom);
        root.setAttribute("data-theme", custom.isDark ? "dark" : "light");
      } else {
        root.setAttribute("data-theme", storedTheme);
      }
      root.setAttribute("data-scene", storedScene === "custom" && !custom ? DEFAULT_SCENE : storedScene);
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
  const [scene, setSceneState] = useState<Scene>(DEFAULT_SCENE);
  const [appearance, setAppearanceState] = useState<Appearance>("light");
  const [customTheme, setCustomThemeState] = useState<ExtractedTheme | null>(null);

  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [restored, setRestored] = useState(false);
  // Read browser preferences once after hydration, before rendering the
  // themed children. The init script already applied their CSS before paint.
  if (hydrated && !restored) {
    setRestored(true);
    try {
      const storedTheme = localStorage.getItem(STORAGE_KEY);
      const resolved = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : storedTheme === "dark" ? "dark" : "light";
      setThemeState(resolved);
      setAppearanceState(localStorage.getItem(APPEARANCE_KEY) === "auto" || (storedTheme !== "light" && storedTheme !== "dark") ? "auto" : resolved);
      const stored = readStoredCustomTheme();
      setCustomThemeState(stored);
      const storedScene = resolveScene(localStorage.getItem(SCENE_STORAGE_KEY));
      setSceneState(storedScene !== "custom" || stored ? storedScene : DEFAULT_SCENE);
    } catch { /* Storage can be unavailable in private browsing. */ }
  }

  function applyTheme(next: Theme) {
    setThemeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    saveLookSoon();
    document.documentElement.setAttribute("data-theme", next);
  }

  function setTheme(next: Theme) {
    // Picking a brightness by hand stops following the device.
    try { localStorage.removeItem(APPEARANCE_KEY); } catch {}
    setAppearanceState(next);
    crossfade(() => applyTheme(next));
  }

  function setAppearance(next: Appearance) {
    if (next !== "auto") return setTheme(next);
    try { localStorage.setItem(APPEARANCE_KEY, "auto"); } catch {}
    setAppearanceState("auto");
    const device: Theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    if (device !== theme) crossfade(() => applyTheme(device));
  }

  // On "auto", follow the device as it changes (sunset on a Mac, say).
  const followDevice = useEffectEvent((dark: boolean) => {
    const next: Theme = dark ? "dark" : "light";
    if (next !== theme) crossfade(() => applyTheme(next));
  });
  useEffect(() => {
    if (appearance !== "auto") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = (e: MediaQueryListEvent) => followDevice(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [appearance]);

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
        appearance,
        setAppearance,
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
