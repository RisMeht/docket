"use client";

import { useEffect } from "react";
import { resetSafeInsets } from "@/lib/safe-area";

/**
 * Keeps two CSS variables true to the screen the student actually sees
 * (styles/mobile.css):
 *  --app-h  the visible height (shrinks when the keyboard opens)
 *  --kb     how much of the bottom the on-screen keyboard covers
 * and marks html[data-keyboard] while it's up. Sheets sit on top of the
 * keyboard and never grow past the status bar because of these.
 *
 * Writes only when a value changes, at most once a frame, so scrolling and
 * Safari's toolbar sliding in and out cost nothing.
 */
export function ViewportSync() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let frame = 0;
    let lastH = -1;
    let lastKb = -1;

    const apply = () => {
      frame = 0;
      const h = Math.round(vv ? vv.height : window.innerHeight);
      // What the keyboard hides below the visible area. Under ~80px it is
      // Safari's toolbar moving, not a keyboard.
      const covered = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      const kb = covered > 80 ? covered : 0;
      if (h !== lastH) {
        lastH = h;
        root.style.setProperty("--app-h", `${h}px`);
      }
      if (kb !== lastKb) {
        lastKb = kb;
        root.style.setProperty("--kb", `${kb}px`);
        if (kb) root.setAttribute("data-keyboard", "");
        else root.removeAttribute("data-keyboard");
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const rotate = () => {
      resetSafeInsets();
      schedule();
    };

    apply();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", rotate);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", rotate);
    };
  }, []);
  return null;
}
