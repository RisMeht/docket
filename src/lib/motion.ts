import type { CSSProperties } from "react";

/** Production is the pacing reference: respond immediately, then settle.
 * Calm comes from restrained travel, no overshoot and continuous reversal,
 * rather than long fades or delaying the start of the movement. */
export const CALM_EASE = [0.23, 1, 0.32, 1] as const;
export const CALM_EASE_CSS = "cubic-bezier(0.23, 1, 0.32, 1)";
export const LAYOUT_EASE_CSS = "cubic-bezier(0.65, 0, 0.35, 1)";
// UI budgets (Nov 17 motion pass): interface motion stays under ~300ms.
// Windows 280, menus 180, content swaps 240, layout (rows opening and
// closing) 300; exits are quicker than entrances so the system snaps back.
export const MOTION = {
  window: 280,
  exit: 180,
  menu: 180,
  menuExit: 130,
  content: 240,
  page: 240,
  layout: 300,
  feedback: 140,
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

/**
 * Open/close for anything that grows in place (a details panel, a picker, a
 * list of earlier attempts). Spread it on a motion.div inside AnimatePresence.
 *
 * Height and opacity are timed apart, the way iOS does it: opening, the space
 * makes room first and the content fades in a beat later; closing, the
 * content fades out first, then the space closes, so text is never seen
 * being sliced by the edge. One curve everywhere, so nothing feels different
 * from the next thing.
 */
export const EXPAND = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1, transition: { height: { duration: 0.34, ease: [0.32, 0.72, 0, 1] }, opacity: { duration: 0.22, delay: 0.08, ease: "easeOut" } } },
  // Fade leads on an ease-out (it starts at once), then the space closes.
  // An ease-in fade held the content solid while it was being clipped.
  exit: { height: 0, opacity: 0, transition: { height: { duration: 0.28, ease: [0.32, 0.72, 0, 1], delay: 0.06 }, opacity: { duration: 0.12, ease: [0.2, 0.8, 0.2, 1] } } },
  style: { overflow: "hidden" },
} as const;
