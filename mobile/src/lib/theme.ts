import { useColorScheme } from "react-native";

// Apple's system palette (iOS Human Interface Guidelines values) with
// Docket's accent and priority colours from src/app/globals.css.
const light = {
  dark: false,
  background: "#F2F2F7",
  card: "#FFFFFF",
  cardPressed: "#E5E5EA",
  fill: "rgba(120,120,128,0.12)",
  label: "#000000",
  secondary: "rgba(60,60,67,0.6)",
  tertiary: "rgba(60,60,67,0.3)",
  separator: "rgba(60,60,67,0.29)",
  accent: "#1b76d0",
  accentSoft: "rgba(27,118,208,0.12)",
  red: "#d70015",
  gold: "#a86a00",
  green: "#248A3D",
};

const dark: typeof light = {
  dark: true,
  background: "#000000",
  card: "#1C1C1E",
  cardPressed: "#2C2C2E",
  fill: "rgba(118,118,128,0.24)",
  label: "#FFFFFF",
  secondary: "rgba(235,235,245,0.6)",
  tertiary: "rgba(235,235,245,0.3)",
  separator: "rgba(84,84,88,0.65)",
  accent: "#5b9eff",
  accentSoft: "rgba(91,158,255,0.18)",
  red: "#ff6961",
  gold: "#ffcc33",
  green: "#30D158",
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light;
}

/** iOS text styles (points), so the app reads like a system app. */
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
