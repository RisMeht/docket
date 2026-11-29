"use client";

import { useEffect, type RefObject } from "react";

const PHONE = "(max-width: 767px)";
const SKIP = "input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-no-sheet-drag], [role='slider'], canvas, iframe";

/** Does anything between the finger and the sheet scroll, and is it
 * scrolled away from the top (or able to scroll sideways)? Then the touch
 * belongs to that scroller, not to the sheet. */
function scrolledAway(target: Element | null, sheet: HTMLElement): boolean {
  for (let el = target; el && el !== sheet.parentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.scrollTop > 0) return true;
    if (el === sheet) break;
  }
  return false;
}

/**
 * Swipe a phone sheet down to dismiss it, like iOS: it follows the finger
 * one to one, rubber-bands when pulled up, and either springs back or
 * leaves. Only takes over when the touch starts with everything under it
 * scrolled to the top, so reading a long sheet still scrolls normally.
 *
 * Closing goes through Escape so each dialog's own close logic (unsaved
 * changes, confirmations) still decides; if it refuses, the sheet springs
 * back.
 */
export function useSheetDrag(inside: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    // Called from an element inside the sheet, which mounts with it.
    const sheet = inside.current?.closest<HTMLElement>(".dialog-surface");
    if (!sheet || !enabled) return;
    const media = window.matchMedia(PHONE);

    let startY = 0;
    let startX = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let mode: "idle" | "maybe" | "drag" | "off" = "idle";
    let overlay: HTMLElement | null = null;

    const set = (y: number, animate: boolean) => {
      sheet.style.transition = animate ? "transform 420ms var(--m-spring)" : "none";
      sheet.style.transform = y ? `translate3d(0, ${y}px, 0)` : "";
      if (overlay) {
        overlay.style.transition = animate ? "opacity 300ms var(--m-ease-out)" : "none";
        overlay.style.opacity = y ? String(Math.max(0, 1 - y / Math.max(240, sheet.offsetHeight))) : "";
      }
    };
    const clear = () => {
      sheet.style.transition = "";
      sheet.style.transform = "";
      if (overlay) {
        overlay.style.transition = "";
        overlay.style.opacity = "";
      }
    };

    const onStart = (e: TouchEvent) => {
      mode = "off";
      if (!media.matches || e.touches.length !== 1) return;
      const target = e.target as Element | null;
      if (target?.closest(SKIP)) return;
      // A sheet stacked on top of this one handles its own touches.
      if (target && target.closest(".dialog-surface") !== sheet) return;
      if (scrolledAway(target, sheet)) return;
      const t = e.touches[0];
      startY = lastY = t.clientY;
      startX = t.clientX;
      lastT = e.timeStamp;
      velocity = 0;
      mode = "maybe";
      const prev = sheet.previousElementSibling;
      overlay = prev instanceof HTMLElement && prev.matches(".dialog-overlay") ? prev : null;
    };

    const onMove = (e: TouchEvent) => {
      if (mode === "off" || mode === "idle") return;
      const t = e.touches[0];
      const dy = t.clientY - startY;
      if (mode === "maybe") {
        const dx = Math.abs(t.clientX - startX);
        if (Math.abs(dy) < 6 && dx < 6) return;
        // Sideways, or pushing up to scroll: not a dismiss.
        if (dx > Math.abs(dy) || dy < 0) {
          mode = "off";
          return;
        }
        mode = "drag";
      }
      e.preventDefault();
      const dt = Math.max(1, e.timeStamp - lastT);
      velocity = (t.clientY - lastY) / dt;
      lastY = t.clientY;
      lastT = e.timeStamp;
      // Pulled past where it rests: resists, like a rubber band.
      set(dy > 0 ? dy : -Math.sqrt(-dy) * 2, false);
    };

    const onEnd = () => {
      if (mode !== "drag") {
        mode = "idle";
        return;
      }
      mode = "idle";
      const dy = lastY - startY;
      const quickFlick = velocity > 0.55 && dy > 24;
      const far = dy > Math.min(160, sheet.offsetHeight * 0.3);
      if (!quickFlick && !far) {
        set(0, true);
        return;
      }
      // Leave from where the finger let go, at the speed it was moving.
      const remaining = sheet.offsetHeight + 32 - dy;
      const ms = Math.round(Math.min(320, Math.max(160, remaining / Math.max(velocity, 1.4))));
      sheet.style.transition = `transform ${ms}ms cubic-bezier(.2,.7,.3,1)`;
      sheet.style.transform = `translate3d(0, ${sheet.offsetHeight + 32}px, 0)`;
      if (overlay) {
        overlay.style.transition = `opacity ${ms}ms ease-out`;
        overlay.style.opacity = "0";
      }
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      // The dialog chose to stay open (unsaved work, a confirm step).
      window.setTimeout(() => {
        if (sheet.isConnected && sheet.getAttribute("data-state") === "open") set(0, true);
      }, 80);
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
      clear();
    };
  }, [inside, enabled]);
}
