import { useEffect } from "react";
import { Appearance, useColorScheme } from "react-native";
import { useStore } from "./store";
import { sceneId } from "./look";

/*
 * Docket's design system for iPhone, translated from the website's
 * src/styles/liquid-glass.css and themes.css.
 *
 * Four layers, like the web: the scene (the theme picture), content glass
 * (cards you read), chrome (system bars, real Liquid Glass on iOS 26) and
 * overlays (sheets, thick and nearly opaque). Text always sits on glass,
 * never straight on the picture.
 */

const light = {
  dark: false,
  /** Under the picture while it loads: the theme's sky colour. */
  background: "#EEF2F8",
  /** Content glass: the website's regular material, frosted and quiet. */
  card: "rgba(255,255,255,0.74)",
  cardPressed: "rgba(255,255,255,0.92)",
  /** The lit rim around glass. */
  cardBorder: "rgba(255,255,255,0.85)",
  /** A region inside a card (no glass on glass). */
  platter: "rgba(30,41,59,0.055)",
  /** Sheets and pop-ups: thick glass, nearly opaque so long reading stays crisp. */
  thick: "rgba(248,249,252,0.97)",
  solid: "#FFFFFF",
  fill: "rgba(120,120,128,0.14)",
  label: "#0b1220",
  secondary: "rgba(30,41,59,0.68)",
  tertiary: "rgba(30,41,59,0.38)",
  separator: "rgba(30,41,59,0.12)",
  accent: "#2d6aa3",
  accentSoft: "rgba(45,106,163,0.13)",
  /** Text on a filled accent (white on light accents, ink on dark ones). */
  onAccent: "#ffffff",
  red: "#d70015",
  redSoft: "rgba(215,0,21,0.10)",
  gold: "#a86a00",
  goldSoft: "rgba(214,140,0,0.13)",
  green: "#248A3D",
  greenSoft: "rgba(36,138,61,0.12)",
  shadow: "rgba(15,23,42,0.10)",
};

const dark: typeof light = {
  dark: true,
  background: "#060a18",
  card: "rgba(20,24,36,0.70)",
  cardPressed: "rgba(44,50,68,0.82)",
  cardBorder: "rgba(255,255,255,0.10)",
  platter: "rgba(255,255,255,0.06)",
  thick: "rgba(22,24,32,0.97)",
  solid: "#1C1C1E",
  fill: "rgba(118,118,128,0.26)",
  label: "#FFFFFF",
  secondary: "rgba(235,235,245,0.70)",
  tertiary: "rgba(235,235,245,0.36)",
  separator: "rgba(255,255,255,0.10)",
  accent: "#90c2ef",
  accentSoft: "rgba(144,194,239,0.18)",
  onAccent: "#0b0f19",
  red: "#ff6961",
  redSoft: "rgba(255,105,97,0.16)",
  gold: "#ffcc33",
  goldSoft: "rgba(255,204,51,0.15)",
  green: "#30D158",
  greenSoft: "rgba(48,209,88,0.15)",
  shadow: "rgba(0,0,0,0.35)",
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
  const s = SCENES[scene] ?? SCENES.horizon;
  return mode === "dark" ? s[2] : s[0];
}

export function soft(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Relative luminance, to pick readable text on a filled colour. */
function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function inkOn(hex: string): string {
  return lum(hex) > 0.45 ? "#0b0f19" : "#ffffff";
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
 * Keeps the system's own UI (sheets, menus, the tab bar, alerts, keyboards)
 * in the same light or dark as Docket. Without this the app drew Docket's
 * colours over UIKit surfaces that followed the phone instead: a light
 * Docket on a dark phone put dark text on black sheets.
 */
export function useAppearanceSync() {
  const look = useStore().me?.look;
  const forced = look && !look.auto && look.theme ? look.theme : null;
  useEffect(() => {
    Appearance.setColorScheme(forced ?? "auto");
  }, [forced]);
}

export function useTheme(): Theme {
  const mode = useMode();
  const look = useStore().me?.look;
  const base = mode === "dark" ? dark : light;
  const scene = sceneId(look?.scene);
  const s = SCENES[scene];
  const custom = look?.accent && /^#[0-9a-f]{6}$/i.test(look.accent) ? look.accent : null;
  const accent = custom ?? (s ? (mode === "dark" ? s[2] : s[0]) : base.accent);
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
  largeTitle: { fontSize: 34, fontWeight: "700" as const, letterSpacing: 0.37 },
  title1: { fontSize: 28, fontWeight: "700" as const, letterSpacing: 0.36 },
  title2: { fontSize: 22, fontWeight: "700" as const, letterSpacing: -0.26 },
  title3: { fontSize: 20, fontWeight: "600" as const, letterSpacing: -0.45 },
  headline: { fontSize: 17, fontWeight: "600" as const, letterSpacing: -0.43 },
  body: { fontSize: 17, fontWeight: "400" as const, letterSpacing: -0.43 },
  callout: { fontSize: 16, fontWeight: "400" as const, letterSpacing: -0.31 },
  subhead: { fontSize: 15, fontWeight: "400" as const, letterSpacing: -0.23 },
  footnote: { fontSize: 13, fontWeight: "400" as const, letterSpacing: -0.08 },
  caption: { fontSize: 12, fontWeight: "400" as const, letterSpacing: 0 },
  caption2: { fontSize: 11, fontWeight: "500" as const, letterSpacing: 0.06 },
  /** SF Rounded, for big friendly numbers (streaks, counts). */
  rounded: { fontFamily: "ui-rounded", fontVariant: ["tabular-nums" as const] },
  num: { fontVariant: ["tabular-nums" as const] },
};

/** Radii (website --r-*): concentric, outer = inner + padding. */
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 26, xxl: 32 };
