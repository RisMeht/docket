import type { CSSProperties } from "react";

/** Docket deliberately uses a slower rhythm. Symmetric easing spreads the
 * movement across the whole transition instead of rushing through its first
 * frames. Keep CSS, Motion, WAAPI and post-exit work on this same clock. */
export const CALM_EASE = [0.42, 0, 0.58, 1] as const;
export const CALM_EASE_CSS = "cubic-bezier(0.42, 0, 0.58, 1)";
export const MOTION = {
  window: 680,
  exit: 520,
  menu: 440,
  menuExit: 360,
  content: 600,
  page: 680,
  layout: 600,
  feedback: 240,
  confirmation: 720,
  confirmationHold: 1200,
} as const;
export const CALM_TRANSITION = { type: "tween", duration: MOTION.content / 1000, ease: CALM_EASE } as const;
export const MOTION_STYLE = {
  "--motion-ease": CALM_EASE_CSS,
  ...Object.fromEntries(Object.entries(MOTION).map(([key, value]) => [`--motion-${key}`, `${value}ms`])),
} as CSSProperties;

/** Parent rows and drafts must survive the entire Radix closing transition. */
export function afterDialogExitMs() {
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (reduce ? 1 : MOTION.exit) + 32;
}
