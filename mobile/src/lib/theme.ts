import { useEffect } from "react";
import { Appearance, useColorScheme } from "react-native";
import { useStore } from "./store";
import { sceneId } from "./look";
import { useChristmas } from "./rewards";

/*
 * Docket's design tokens for iPhone and Android, translated from the
 * website's src/styles/liquid-glass.css and themes.css.
 *
 * Four layers, like the web: the scene (the theme picture), content glass
 * (cards you read), chrome (bars, toolbars and floating controls, real
 * Liquid Glass on iOS 26+) and overlays (sheets and pop-ups). Text always
 * sits on a surface, never straight on the picture, and every colour here
 * is semantic so nothing is ever hard-coded black or white.
 */

const light = {
  dark: false,
  mode: "light" as "light" | "dark",
  /** Under the picture while it loads: the theme's sky colour. */
  background: "#EEF2F8",
  /** Glass tint for content panels: keeps text crisp over busy pictures. */
  glassTint: "rgba(255,255,255,0.42)",
  /** Fallback content surface where there's no live glass (Android, old iOS). */
  card: "rgba(255,255,255,0.82)",
  cardPressed: "rgba(255,255,255,0.95)",
  /** The lit rim around glass. */
  cardBorder: "rgba(255,255,255,0.75)",
  /** A region inside a card (never glass on glass). */
  platter: "rgba(30,41,59,0.055)",
  /** Sheets, inputs and pop-ups on surfaces without glass. */
  solid: "#FFFFFF",
  /** A picked segment or tab on a fill track. */
  selected: "#FFFFFF",
  elevated: "#F7F8FB",
  fill: "rgba(120,120,128,0.13)",
  fillStrong: "rgba(120,120,128,0.22)",
  label: "#0b1220",
  secondary: "rgba(30,41,59,0.70)",
  tertiary: "rgba(30,41,59,0.42)",
  separator: "rgba(30,41,59,0.12)",
  accent: "#2d6aa3",
  accentSoft: "rgba(45,106,163,0.13)",
  /** Text and icons on a filled accent. */
  onAccent: "#ffffff",
  red: "#d70015",
  redSoft: "rgba(215,0,21,0.10)",
  orange: "#c93400",
  orangeSoft: "rgba(201,52,0,0.10)",
  gold: "#a86a00",
  goldSoft: "rgba(214,140,0,0.14)",
  green: "#248A3D",
  greenSoft: "rgba(36,138,61,0.12)",
  purple: "#7a4bd8",
  purpleSoft: "rgba(122,75,216,0.12)",
  shadow: "#1e2a44",
  shadowOpacity: 0.1,
};

const dark: typeof light = {
  dark: true,
  mode: "dark",
  background: "#060a18",
  glassTint: "rgba(10,12,20,0.38)",
  card: "rgba(22,26,38,0.86)",
  cardPressed: "rgba(44,50,68,0.92)",
  cardBorder: "rgba(255,255,255,0.10)",
  platter: "rgba(255,255,255,0.065)",
  solid: "#1C1C1E",
  selected: "rgba(255,255,255,0.2)",
  elevated: "#242428",
  fill: "rgba(118,118,128,0.24)",
  fillStrong: "rgba(118,118,128,0.36)",
  label: "#FFFFFF",
  secondary: "rgba(235,235,245,0.72)",
  tertiary: "rgba(235,235,245,0.42)",
  separator: "rgba(255,255,255,0.11)",
  accent: "#90c2ef",
  accentSoft: "rgba(144,194,239,0.18)",
  onAccent: "#0b0f19",
  red: "#ff6961",
  redSoft: "rgba(255,105,97,0.17)",
  orange: "#ff9f0a",
  orangeSoft: "rgba(255,159,10,0.16)",
  gold: "#ffcc33",
  goldSoft: "rgba(255,204,51,0.16)",
  green: "#30D158",
  greenSoft: "rgba(48,209,88,0.16)",
  purple: "#c6a9ff",
  purpleSoft: "rgba(198,169,255,0.17)",
  shadow: "#000000",
  shadowOpacity: 0.35,
};

export type Theme = typeof light;

/** Each theme's own accent and sky, light then dark (src/styles/themes.css). */
const SCENES: Record<string, [accent: string, sky: string, darkAccent: string, darkSky: string]> = {
  bloom: ["#5856d6", "#ece8fb", "#aeabff", "#0d0b1d"],
  tide: ["#0e7586", "#e3f3f5", "#72d2de", "#04121a"],
  daybreak: ["#c04f2b", "#fbeee6", "#ffae8c", "#170a0c"],
  meadow: ["#3b7a37", "#eef4e6", "#a3d993", "#08110b"],
  prism: ["#7a4bd8", "#f1eef8", "#c6a9ff", "#0b0b16"],
  orchid: ["#b0347a", "#f8eaf3", "#f4a6cf", "#170a17"],
  silk: ["#6a4cc8", "#ecefff", "#bba5ff", "#0b0b1c"],
  sandstone: ["#a15330", "#f7e4d3", "#f1b791", "#140e1e"],
  ripple: ["#2f5fc6", "#e6eefc", "#94b4ff", "#060b18"],
  horizon: ["#2d6aa3", "#cfe0f3", "#90c2ef", "#060a18"],
  alpenglow: ["#ad4268", "#f3dcd8", "#f5a7c3", "#0c0c1e"],
  borealis: ["#0d7563", "#e8f2f4", "#72e0c2", "#03060e"],
  frost: ["#376aa2", "#e9f1f8", "#accaf0", "#060c18"],
  pearl: ["#3a6cd4", "#f6f6f8", "#9fbcff", "#131316"],
  graphite: ["#3c3f46", "#e8e9ec", "#d9dbe0", "#0b0b0d"],
  village: ["#c0392b", "#e9eef6", "#ffb4a9", "#0b1020"],
};

export function sceneAccent(scene: string, mode: "light" | "dark"): string {
  const s = SCENES[sceneId(scene)] ?? SCENES.bloom;
  return mode === "dark" ? s[2] : s[0];
}

export function soft(hex: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Relative luminance, to pick readable text on a filled colour. */
export function lum(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return 0.5;
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Ink for text on a filled colour: white on deep colours, near-black on light ones. */
export function inkOn(hex: string): string {
  return lum(hex) > 0.42 ? "#0b0f19" : "#ffffff";
}

/** A class colour made readable as text on the current surface. */
export function readable(hex: string | null | undefined, t: Theme): string {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return t.secondary;
  const l = lum(hex);
  if (t.dark && l < 0.12) return mix(hex, "#ffffff", 0.45);
  if (!t.dark && l > 0.5) return mix(hex, "#000000", 0.4);
  return hex;
}

export function mix(a: string, b: string, w: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - w) + ((y >> s) & 255) * w);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

/** Light or dark follows the student's Docket setting (or the phone when
 * they chose Automatic). */
export function useMode(): "light" | "dark" {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const look = useStore().me?.look;
  if (!look || look.auto || !look.theme) return system;
  return look.theme;
}

/**
 * Keeps the system's own UI (sheets, menus, the tab bar, alerts, keyboards,
 * date pickers) in the same light or dark as Docket. Without this, a light
 * Docket on a dark phone drew dark sheets under dark text: the "black
 * assignment screen".
 */
export function useAppearanceSync() {
  const look = useStore().me?.look;
  const forced = look && !look.auto && look.theme ? look.theme : null;
  useEffect(() => {
    Appearance.setColorScheme?.(forced ?? "unspecified");
  }, [forced]);
}

/** The background showing: the student's theme, or Christmas Eve while
 * Christmas mode's background is on (html[data-xmas-scene] on the web). */
export function useScene(): string {
  const look = useStore().me?.look;
  const xmas = useChristmas();
  return xmas.scene ? "village" : sceneId(look?.scene);
}

export function useTheme(): Theme {
  const mode = useMode();
  const look = useStore().me?.look;
  const scene = useScene();
  const base = mode === "dark" ? dark : light;
  const s = SCENES[scene];
  const custom = look?.accent && /^#[0-9a-f]{6}$/i.test(look.accent) ? look.accent : null;
  // Christmas mode's red (globals.css html[data-xmas][data-xmas-scene]).
  const festive = scene === "village" ? (mode === "dark" ? "#f87171" : "#c0392b") : null;
  let accent = custom ?? festive ?? (s ? (mode === "dark" ? s[2] : s[0]) : base.accent);
  // A custom accent that would vanish on this surface gets nudged readable.
  accent = readable(accent, base);
  return {
    ...base,
    background: s ? (mode === "dark" ? s[3] : s[1]) : base.background,
    accent,
    accentSoft: soft(accent, mode === "dark" ? 0.2 : 0.13),
    onAccent: inkOn(accent),
  };
}

/** iOS text styles (points), with the website's weights and tracking. */
export const type = {
  hero: { fontSize: 40, fontWeight: "800" as const, letterSpacing: -0.6 },
  largeTitle: { fontSize: 34, fontWeight: "700" as const, letterSpacing: 0.37 },
  title1: { fontSize: 28, fontWeight: "700" as const, letterSpacing: 0.2 },
  title2: { fontSize: 22, fontWeight: "700" as const, letterSpacing: -0.26 },
  title3: { fontSize: 20, fontWeight: "600" as const, letterSpacing: -0.45 },
  headline: { fontSize: 17, fontWeight: "600" as const, letterSpacing: -0.43 },
  body: { fontSize: 17, fontWeight: "400" as const, letterSpacing: -0.43 },
  callout: { fontSize: 16, fontWeight: "400" as const, letterSpacing: -0.31 },
  subhead: { fontSize: 15, fontWeight: "400" as const, letterSpacing: -0.23 },
  footnote: { fontSize: 13, fontWeight: "400" as const, letterSpacing: -0.08 },
  caption: { fontSize: 13, fontWeight: "400" as const, letterSpacing: -0.08 },
  caption2: { fontSize: 13, fontWeight: "500" as const, letterSpacing: -0.08 },
  /** Small group labels: sentence case, never under 13pt (design system). */
  eyebrow: { fontSize: 13, fontWeight: "600" as const, letterSpacing: -0.08 },
  /** SF Rounded, for big friendly numbers (streaks, gems, counts). */
  rounded: { fontFamily: "ui-rounded", fontVariant: ["tabular-nums" as const] },
  num: { fontVariant: ["tabular-nums" as const] },
};

/** Radii (website --r-*): concentric, outer = inner + padding. */
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 26, xxl: 32 };

/** Spacing scale (pt). */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

/** One motion language: Apple-like springs, short and interruptible. */
export const motion = {
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  pop: { damping: 14, stiffness: 260, mass: 0.8 },
  settle: { damping: 22, stiffness: 220, mass: 1 },
};
