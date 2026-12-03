"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const ROOTS = new Set(["/today", "/calendar", "/inbox", "/courses", "/more"]);
const EDGE = 16;

/**
 * Swipe in from the left edge to go back, in the installed Home Screen app,
 * which (unlike Safari) has no back gesture of its own. The page follows the
 * finger and either slides away or settles back. Only on pages you reached
 * from somewhere (a class, a list from More), never on the five tabs.
 *
 * The gesture listens on a thin strip along the left edge, not on the
 * whole document: a non-passive touchmove listener on the document makes
 * iOS hold every scroll on the page until JavaScript has answered, which
 * made scrolling in the Home Screen app feel heavy.
 */
export function EdgeSwipeBack() {
  const pathname = usePathname();
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const standalone = root.hasAttribute("data-standalone") || root.getAttribute("data-native") === "ios";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device once the page is live
    setOn(standalone && !ROOTS.has(pathname) && window.history.length >= 2);
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    const edge = strip.current;
    const stage = document.querySelector<HTMLElement>(".page-stage");
    if (!on || !edge || !stage) return;

    let x0 = 0, y0 = 0, last = 0, lastT = 0, v = 0;
    let mode: "off" | "maybe" | "drag" = "off";
    const set = (x: number, ms = 0) => {
      stage.style.transition = ms ? `transform ${ms}ms var(--m-ease-out)` : "none";
      stage.style.transform = x ? `translate3d(${x}px,0,0)` : "";
    };

    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      mode = e.touches.length === 1 && !root.hasAttribute("data-dialog-open") ? "maybe" : "off";
      x0 = last = t.clientX;
      y0 = t.clientY;
      lastT = e.timeStamp;
      v = 0;
    };
    const move = (e: TouchEvent) => {
      if (mode === "off") return;
      const t = e.touches[0];
      const dx = t.clientX - x0;
      if (mode === "maybe") {
        if (Math.abs(t.clientY - y0) > Math.abs(dx)) { mode = "off"; return; }
        if (dx < 8) return;
        mode = "drag";
      }
      e.preventDefault();
      v = (t.clientX - last) / Math.max(1, e.timeStamp - lastT);
      last = t.clientX;
      lastT = e.timeStamp;
      set(Math.max(0, dx));
    };
    const end = () => {
      if (mode !== "drag") { mode = "off"; return; }
      mode = "off";
      const dx = last - x0;
      if (dx > window.innerWidth * 0.33 || (v > 0.5 && dx > 40)) {
        set(window.innerWidth, 200);
        window.setTimeout(() => { router.back(); window.setTimeout(() => set(0), 60); }, 190);
      } else set(0, 260);
    };

    edge.addEventListener("touchstart", start, { passive: true });
    edge.addEventListener("touchmove", move, { passive: false });
    edge.addEventListener("touchend", end);
    edge.addEventListener("touchcancel", end);
    return () => {
      edge.removeEventListener("touchstart", start);
      edge.removeEventListener("touchmove", move);
      edge.removeEventListener("touchend", end);
      edge.removeEventListener("touchcancel", end);
      stage.style.transform = "";
      stage.style.transition = "";
    };
  }, [on, router]);

  return on ? <div ref={strip} aria-hidden className="fixed inset-y-0 left-0 z-[35]" style={{ width: EDGE, touchAction: "none" }} /> : null;
}
