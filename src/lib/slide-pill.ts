"use client";

import { CALM_EASE_CSS, MOTION } from "@/lib/motion";

/**
 * Moves a sliding selection pill (the tab bar's thumb, a segmented
 * control's pill) to an option, gliding there with transform only.
 *
 * The pill's width and position are set to the new option at once (one
 * layout of a single absolutely placed element), then a FLIP animation runs
 * it from where it was on screen: `translateX` plus a horizontal `scaleX`
 * from the old width. It's a Web Animation on `transform`, so the
 * compositor plays it even while React is busy drawing the new list (a
 * width transition, or a React-state-driven pill, froze whenever the main
 * thread was busy, which is exactly when a tab switch renders).
 *
 * Interruptible: a second switch mid-glide starts from wherever the pill is
 * right now. Under reduced motion the pill simply moves.
 */
const ID = "pill-slide";

export function slidePill(pill: HTMLElement, x: number, width: number, animate = true) {
  const to = `translateX(${x}px)`;
  const toWidth = `${width}px`;
  // Already there (or already gliding there): leave the glide alone.
  if (pill.style.transform === to && pill.style.width === toWidth) return;

  // Where it is on screen right now, a running glide included.
  const shown = pill.offsetWidth;
  const matrix = getComputedStyle(pill).transform;
  const m = matrix && matrix !== "none" ? new DOMMatrixReadOnly(matrix) : null;
  const fromX = m ? m.m41 : x;
  const fromWidth = shown * (m ? m.a : 1);

  for (const a of pill.getAnimations()) if (a.id === ID) a.cancel();
  pill.style.width = toWidth;
  pill.style.transform = to;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!animate || reduce || shown === 0 || width === 0) return;
  if (Math.abs(fromX - x) < 0.5 && Math.abs(fromWidth - width) < 0.5) return;
  pill.animate(
    [{ transform: `translateX(${fromX}px) scaleX(${fromWidth / width})` }, { transform: to }],
    { duration: MOTION.content, easing: CALM_EASE_CSS, id: ID }
  );
}
