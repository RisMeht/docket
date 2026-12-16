"use client";

import { useEffect, type RefObject } from "react";

const PHONE = "(max-width: 767px)";
const SKIP = "input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-no-sheet-drag], [role='slider'], canvas, iframe";

/** Can anything between the finger and the sheet scroll at all? */
function canScroll(target: Element | null, sheet: HTMLElement): boolean {
  for (let el = target; el && el !== sheet.parentElement; el = el.parentElement) {
    if (el instanceof HTMLElement && el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== "visible") return true;
    if (el === sheet) break;
  }
  return false;
}

/** Does anything between the finger and the sheet scroll, and is it
 * scrolled away from the top? Then the touch belongs to that scroller,
 * not to the sheet. */
function scrolledAway(target: Element | null, sheet: HTMLElement): boolean {
  for (let el = target; el && el !== sheet.parentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.scrollTop > 0) return true;
    if (el === sheet) break;
  }
  return false;
}

// Inline !important is the only thing that outranks the sheet's own
// open/close rules (styles/mobile.css, globals.css), which are !important
// so they beat desktop utilities. Without it the sheet's 560ms spring
// transition stayed on while dragging, and every finger move eased in over
// half a second: the "laggy, delayed" drag.
const imp = (el: HTMLElement, prop: string, value: string) => el.style.setProperty(prop, value, "important");
const SPRING_BACK = "translate 460ms var(--m-spring)";

/**
 * Swipe a phone sheet down to dismiss it, like iOS: it follows the finger
 * one to one, rubber-bands when pulled up, and either springs back or
 * leaves at the speed it was thrown. Only takes over when the touch starts
 * with everything under it scrolled to the top, so reading a long sheet
 * still scrolls normally.
 *
 * The drag moves the `translate` property, which nothing else on a sheet
 * animates, so it never fights the open and close transforms or keyframes
 * (panels kept their keyframe transform and wouldn't move at all). Writes
 * happen once a frame, and while the finger is down the sheet drops its
 * live blur so the phone isn't re-blurring the page under a moving layer.
 *
 * Closing goes through Escape so each dialog's own close logic (unsaved
 * changes, confirmations) still decides; if it refuses, the sheet springs
 * back.
 */
export function useSheetDrag(inside: RefObject<HTMLElement | null>, enabled: boolean, kind: "dialog" | "menu" = "dialog") {
  useEffect(() => {
    // Called from an element inside the sheet, which mounts with it. Menus,
    // pickers and popovers are bottom sheets on phones too (styles/mobile.css),
    // unless they stay anchored to their button.
    const sheet = inside.current?.closest<HTMLElement>(kind === "menu" ? ".menu-surface:not([data-anchored])" : ".dialog-surface");
    if (!sheet || !enabled) return;
    // A menu's backdrop is its wrapper's ::before, driven by --scrim.
    const wrapper = kind === "menu" ? sheet.parentElement : null;
    const media = window.matchMedia(PHONE);

    let startY = 0;
    let startX = 0;
    let dy = 0;
    let frame = 0;
    let samples: { y: number; t: number }[] = [];
    let mode: "idle" | "maybe" | "drag" | "off" = "idle";
    let overlay: HTMLElement | null = null;
    let settle = 0;

    const paint = () => {
      frame = 0;
      const y = dy > 0 ? dy : -Math.sqrt(-dy) * 2.5;
      imp(sheet, "translate", `0 ${y.toFixed(1)}px`);
      const o = String(Math.max(0, 1 - Math.max(0, y) / Math.max(320, sheet.offsetHeight)));
      if (overlay) imp(overlay, "opacity", o);
      wrapper?.style.setProperty("--scrim", o);
    };
    const scrimTo = (o: number, transition: string) => {
      if (overlay) {
        imp(overlay, "transition", transition);
        imp(overlay, "opacity", String(o));
      }
      wrapper?.style.setProperty("--scrim-t", transition);
      wrapper?.style.setProperty("--scrim", String(o));
    };
    // The finger that dragged mustn't also pick the row it started on.
    let swallow = false;
    const onClick = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const clear = () => {
      window.clearTimeout(settle);
      for (const p of ["translate", "transition", "will-change"]) sheet.style.removeProperty(p);
      sheet.removeAttribute("data-dragging");
      if (overlay) for (const p of ["opacity", "transition", "animation-duration"]) overlay.style.removeProperty(p);
      for (const p of ["--scrim", "--scrim-t"]) wrapper?.style.removeProperty(p);
    };
    const springBack = () => {
      sheet.removeAttribute("data-dragging");
      imp(sheet, "transition", SPRING_BACK);
      imp(sheet, "translate", "0 0");
      scrimTo(1, "opacity 300ms var(--m-ease-out)");
      settle = window.setTimeout(clear, 480);
    };

    const onStart = (e: TouchEvent) => {
      mode = "off";
      swallow = false;
      if (!media.matches || e.touches.length !== 1 || sheet.getAttribute("data-state") === "closed") return;
      const target = e.target as Element | null;
      if (target?.closest(SKIP)) return;
      // A sheet stacked on top of this one handles its own touches.
      if (target && target.closest(kind === "menu" ? ".menu-surface" : ".dialog-surface") !== sheet) return;
      if (scrolledAway(target, sheet)) return;
      const t = e.touches[0];
      startY = t.clientY;
      startX = t.clientX;
      dy = 0;
      samples = [{ y: t.clientY, t: e.timeStamp }];
      mode = "maybe";
      const prev = sheet.previousElementSibling;
      overlay = prev instanceof HTMLElement && prev.matches(".dialog-overlay") ? prev : null;
    };

    const onMove = (e: TouchEvent) => {
      if (mode === "off" || mode === "idle") return;
      const t = e.touches[0];
      const ddy = t.clientY - startY;
      if (mode === "maybe") {
        const dx = Math.abs(t.clientX - startX);
        // Sideways, or pushing up to scroll: not a dismiss. Pushing up on
        // a sheet with nothing to scroll stretches it a little, like iOS.
        if ((ddy < 0 && canScroll(e.target as Element | null, sheet)) || dx > Math.abs(ddy)) {
          mode = "off";
          return;
        }
        // Claim a downward pull on its very first move. iOS commits to
        // scrolling (and rubber-banding) the content on the first move it
        // isn't told otherwise, after which the sheet can't take it back.
        e.preventDefault();
        if (Math.abs(ddy) < 4) return;
        mode = "drag";
        swallow = true;
        window.clearTimeout(settle);
        sheet.setAttribute("data-dragging", "");
        imp(sheet, "transition", "none");
        imp(sheet, "will-change", "translate");
        if (overlay) imp(overlay, "transition", "none");
        wrapper?.style.setProperty("--scrim-t", "none");
        // Start from the finger, not from the threshold, so it doesn't jump.
        startY = t.clientY - ddy;
      }
      e.preventDefault();
      dy = t.clientY - startY;
      samples.push({ y: t.clientY, t: e.timeStamp });
      if (samples.length > 6) samples.shift();
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const onEnd = () => {
      if (mode !== "drag") {
        mode = "idle";
        return;
      }
      mode = "idle";
      if (frame) {
        cancelAnimationFrame(frame);
        paint();
      }
      // Speed over the last ~100ms of movement, in px per ms.
      const last = samples[samples.length - 1];
      const first = samples.find((s) => last.t - s.t <= 100) ?? samples[0];
      const velocity = last && first && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
      const quickFlick = velocity > 0.5 && dy > 20;
      const far = dy > Math.min(160, sheet.offsetHeight * 0.3);
      if (!quickFlick && !far) {
        springBack();
        return;
      }
      // Leave from where the finger let go, at the speed it was moving,
      // decelerating to a stop just below the screen edge.
      // Far enough that the top edge and its shadow end below the screen,
      // wherever the sheet sits (above the home bar or the keyboard).
      const top = sheet.getBoundingClientRect().top;
      const remaining = Math.max(0, window.innerHeight - top + 48);
      const distance = dy + remaining;
      const ms = Math.round(Math.min(300, Math.max(160, remaining / Math.max(velocity, 1.2))));
      // Keeps the drag's solid fill while it flies off: switching back to
      // live blur mid-throw flashed the material.
      imp(sheet, "transition", `translate ${ms}ms cubic-bezier(.2,.75,.3,1)`);
      imp(sheet, "translate", `0 ${distance}px`);
      // Hold the close transform and keyframes still (the drag owns the
      // motion now) and keep the sheet mounted exactly as long as it moves.
      imp(sheet, "transform", "none");
      imp(sheet, "animation-duration", `${ms}ms`);
      scrimTo(0, `opacity ${ms}ms ease-out`);
      // The dim stays mounted exactly as long as it fades.
      if (overlay) imp(overlay, "animation-duration", `${ms}ms`);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      // The dialog chose to stay open (unsaved work, a confirm step).
      window.setTimeout(() => {
        if (sheet.isConnected && sheet.getAttribute("data-state") === "open") {
          for (const p of ["transform", "animation-duration"]) sheet.style.removeProperty(p);
          overlay?.style.removeProperty("animation-duration");
          springBack();
        }
      }, 80);
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    sheet.addEventListener("click", onClick, true);
    return () => {
      sheet.removeEventListener("click", onClick, true);
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
      if (frame) cancelAnimationFrame(frame);
      clear();
      for (const p of ["transform", "animation-duration"]) sheet.style.removeProperty(p);
    };
  }, [inside, enabled, kind]);
}
