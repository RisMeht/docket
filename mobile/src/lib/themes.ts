// The website's theme collection (src/lib/theme-catalog.ts), shared as-is.
import { EARLIER_THEMES, SEASONAL_THEMES, THEMES, THEME_GROUPS, seasonalThemesVisible } from "@/lib/theme-catalog";

export { EARLIER_THEMES, SEASONAL_THEMES, THEMES, THEME_GROUPS, seasonalThemesVisible };

export const THEME_NAMES: Record<string, string> = Object.fromEntries(
  [...THEMES, ...SEASONAL_THEMES, ...EARLIER_THEMES].map((x) => [x.id, x.name]),
);
