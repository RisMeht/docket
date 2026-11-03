import type { CSSProperties } from "react";

/** Production is the pacing reference: respond immediately, then settle.
 * Calm comes from restrained travel, no overshoot and continuous reversal,
 * rather than long fades or delaying the start of the movement. */
export const CALM_EASE = [0.23, 1, 0.32, 1] as const;
export const CALM_EASE_CSS = "cubic-bezier(0.23, 1, 0.32, 1)";
export const LAYOUT_EASE_CSS = "cubic-bezier(0.65, 0, 0.35, 1)";
export const MOTION = {
  window: 400,
  exit: 260,
  menu: 260,
  menuExit: 200,
  content: 340,
  page: 470,
  layout: 400,
  feedback: 160,
  confirmation: 480,
  confirmationHold: 850,
  /** How long a receipt stays readable after the writer steps away. */
  receiptView: 650,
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
