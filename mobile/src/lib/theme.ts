import { useColorScheme } from "react-native";
import { useStore } from "./store";
import { themeAccent } from "./look";

// Docket's palette for phone: the website's accent and priority colours
// (src/app/globals.css), and content cards as translucent glass over the
// student's wallpaper, like Docket on the web. Text keeps Apple's system
// label colours for contrast.
const light = {
  dark: false,
  background: "#EEF2F8",
  card: "rgba(255,255,255,0.66)",
  cardPressed: "rgba(255,255,255,0.88)",
  cardBorder: "rgba(255,255,255,0.7)",
  solid: "#FFFFFF",
  fill: "rgba(120,120,128,0.14)",
  label: "#0b1220",
  secondary: "rgba(30,41,59,0.66)",
  tertiary: "rgba(30,41,59,0.34)",
  separator: "rgba(30,41,59,0.14)",
  accent: "#1b76d0",
  accentSoft: "rgba(27,118,208,0.13)",
  /** Text and icons on an accent fill (dark mode accents are light, so
   * they take dark text, as on the web). */
  onAccent: "#ffffff",
  red: "#d70015",
  gold: "#a86a00",
  green: "#248A3D",
};

const dark: typeof light = {
  dark: true,
  background: "#0b0f19",
  card: "rgba(22,26,38,0.62)",
  cardPressed: "rgba(40,46,62,0.78)",
  cardBorder: "rgba(255,255,255,0.08)",
  solid: "#1C1C1E",
  fill: "rgba(118,118,128,0.26)",
  label: "#FFFFFF",
  secondary: "rgba(235,235,245,0.66)",
  tertiary: "rgba(235,235,245,0.32)",
  separator: "rgba(255,255,255,0.1)",
  accent: "#5b9eff",
  accentSoft: "rgba(91,158,255,0.18)",
  onAccent: "#0b1018",
  red: "#ff6961",
  gold: "#ffcc33",
  green: "#30D158",
};

export type Theme = typeof light;

function soft(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Light or dark follows the student's Docket setting (or the phone when
 * they chose Automatic); their accent colour carries over too. */
export function useMode(): "light" | "dark" {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const look = useStore().me?.look;
  if (!look || look.auto || !look.theme) return system;
  return look.theme;
}

export function useTheme(): Theme {
  const mode = useMode();
  const look = useStore().me?.look;
  const accent = look?.accent || themeAccent(look?.scene, mode);
  const base = mode === "dark" ? dark : light;
  return accent && /^#[0-9a-f]{6}$/i.test(accent) ? { ...base, accent, accentSoft: soft(accent, mode === "dark" ? 0.2 : 0.13) } : base;
}

/** iOS text styles (points). */
export const type = {
  largeTitle: { fontSize: 34, fontWeight: "700" as const, letterSpacing: 0.37 },
  title2: { fontSize: 22, fontWeight: "700" as const, letterSpacing: -0.26 },
  title3: { fontSize: 20, fontWeight: "600" as const, letterSpacing: -0.45 },
  headline: { fontSize: 17, fontWeight: "600" as const, letterSpacing: -0.43 },
  body: { fontSize: 17, fontWeight: "400" as const, letterSpacing: -0.43 },
  callout: { fontSize: 16, fontWeight: "400" as const, letterSpacing: -0.31 },
  subhead: { fontSize: 15, fontWeight: "400" as const, letterSpacing: -0.23 },
  footnote: { fontSize: 13, fontWeight: "400" as const, letterSpacing: -0.08 },
  caption: { fontSize: 12, fontWeight: "400" as const, letterSpacing: 0 },
};
