"use client";

import { useEffect } from "react";

/** Rendered once at the root. Moves each glass panel's specular hotspot
 * (--glass-x / --glass-y, read by .glass::before) to follow the pointer
 * while it's over that panel, the way light slides across Apple's Liquid
 * Glass. One passive listener, at most one style write per frame, and
 * nothing at all on touch-only devices. */
export function LiquidGlassFilter() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: HTMLElement | null = null;
    function onMove(e: PointerEvent) {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = (e.target as Element | null)?.closest?.(".glass") as HTMLElement | null;
        if (last && last !== el) {
          last.style.removeProperty("--glass-x");
          last.style.removeProperty("--glass-y");
        }
        last = el;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--glass-x", `${e.clientX - r.left}px`);
        el.style.setProperty("--glass-y", `${e.clientY - r.top}px`);
      });
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
