/**
 * Which look Docket wears. "editions" is the redesign being tried on the
 * test site (warm paper, serif display type, white cards, a coral glow);
 * "classic" is the liquid-glass look everyone has today. It lives on the
 * `redesign` branch only, so production never sees it.
 */
export type Design = "classic" | "editions";
export const DESIGN = "editions" as Design;
export const isEditions = DESIGN === "editions";
