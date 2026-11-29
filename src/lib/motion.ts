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

/**
 * Springs (Liquid Glass motion, Nov 29 2026). Apple's model: critically
 * damped by default (bounce 0), a little bounce only when the gesture
 * itself carried momentum (a flick, a drag release, a sheet thrown shut).
 * `duration` here is Motion's perceptual duration, like Apple's "response".
 * The CSS twins are --m-spring and --m-spring-bounce in liquid-glass.css.
 */
export const SPRING = {
  /** Default for anything that moves: windows, pills, layout. */
  default: { type: "spring", bounce: 0, duration: 0.4 },
  /** Small, frequent changes: toggles, chips, icon swaps. */
  snappy: { type: "spring", bounce: 0, duration: 0.26 },
  /** Sheets and drawers (Apple ships damping 0.8 here). */
  sheet: { type: "spring", bounce: 0.14, duration: 0.45 },
  /** After a flick or drag release only. */
  momentum: { type: "spring", bounce: 0.22, duration: 0.42 },
} as const;

/**
 * Glass arrives as a material, not a fade: opacity, scale and blur move
 * together. Spread on a motion.div inside AnimatePresence. Never animate
 * from scale 0, and keep exits quicker and quieter than entrances.
 */
export const MATERIALIZE = {
  initial: { opacity: 0, scale: 0.96, filter: "blur(6px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...SPRING.default, opacity: { duration: 0.18, ease: "easeOut" } } },
  exit: { opacity: 0, scale: 0.98, filter: "blur(4px)", transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } },
} as const;

/** Icon swaps (check to spinner, sun to moon): scale, opacity and blur. */
export const ICON_SWAP = {
  initial: { opacity: 0, scale: 0.25, filter: "blur(4px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: SPRING.snappy },
  exit: { opacity: 0, scale: 0.25, filter: "blur(4px)", transition: SPRING.snappy },
} as const;
