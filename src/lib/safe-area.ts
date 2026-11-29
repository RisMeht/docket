/*
 * Safe areas and the live viewport, for code that has to position things
 * in pixels (Radix menus take numbers, not CSS env()). CSS should use the
 * tokens in styles/mobile.css instead: --sat/--sab/--sal/--sar, --app-h
 * and --kb.
 */

export type Insets = { top: number; right: number; bottom: number; left: number };

const ZERO: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
let cached: Insets | null = null;

/** The device's safe-area insets in CSS pixels (notch or Dynamic Island,
 * home indicator, landscape sides). 0 everywhere off iOS. */
export function safeInsets(): Insets {
  if (typeof window === "undefined" || !document.body) return ZERO;
  if (cached) return cached;
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;" +
    "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(probe);
  const s = getComputedStyle(probe);
  cached = { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
  probe.remove();
  return cached;
}

/** Called by ViewportSync when the screen rotates or resizes. */
export function resetSafeInsets() {
  cached = null;
}

/** Collision padding for menus, popovers and tooltips: they flip or shrink
 * before they reach the status bar, the Dynamic Island or the home
 * indicator, never under them. */
export function popperPadding(gap = 8): Insets {
  const s = safeInsets();
  return { top: s.top + gap, right: s.right + gap, bottom: s.bottom + gap, left: s.left + gap };
}

/** True in the installed Home Screen app (and the native iOS wrapper). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
