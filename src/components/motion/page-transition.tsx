"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";

/** Fired by anything that navigates without a link (the phone tab bar). */
export const NAVIGATE_EVENT = "docket:navigate";

// How far the old page eases down while the next one is on its way, and how
// long a navigation may take before we show anything at all.
const WAIT_DIM = 0.82;
const SHOW_AFTER_MS = 140;

/**
 * Page switch. A navigation that comes back quickly (cached or prefetched)
 * just crossfades: the new page rises in from almost full. One that has to
 * wait for the server shows a thin progress line and eases the page down a
 * little, but only after SHOW_AFTER_MS, so quick switches never dim at all
 * and slow ones read as "loading", not "frozen". The new page then starts
 * from wherever the old one was, so brightness never jumps.
 * (There's no backdrop blur on the page, so fading the wrapper is safe.)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const dimmed = useRef<Animation | null>(null);
  const timer = useRef(0);
  const giveUp = useRef(0);

  const clearWait = () => {
    clearTimeout(timer.current);
    clearTimeout(giveUp.current);
    delete document.documentElement.dataset.navigating;
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wasDimmed = !!dimmed.current;
    clearWait();
    dimmed.current?.cancel();
    dimmed.current = null;
    if (!first.current && !reduce) {
      el.animate(
        [
          { opacity: wasDimmed ? WAIT_DIM : 0.9, transform: "translate3d(0,6px,0)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }
    first.current = false;
    // Watch only for data that lands after the page itself.
    return revealAndWatch(el, { distance: 8, fromOpacity: 0.5 }, 1800, false);
  }, [pathname]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const waiting = () => {
      clearWait();
      // Only now, if it's taking a while.
      timer.current = window.setTimeout(() => {
        document.documentElement.dataset.navigating = "1";
        if (!reduce) {
          dimmed.current?.cancel();
          dimmed.current = el.animate([{ opacity: 1 }, { opacity: WAIT_DIM }], { duration: 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
        }
      }, SHOW_AFTER_MS);
      // If nothing actually navigated (a new tab, a cancelled click), recover.
      giveUp.current = window.setTimeout(() => {
        delete document.documentElement.dataset.navigating;
        if (dimmed.current) {
          dimmed.current.cancel();
          dimmed.current = null;
          if (!reduce) el.animate([{ opacity: WAIT_DIM }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        }
      }, 8000);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      waiting();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATE_EVENT, waiting);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATE_EVENT, waiting);
      clearWait();
    };
  }, []);

  return (
    <div ref={ref} className="min-h-full">
      <span className="nav-progress" aria-hidden="true" />
      {children}
    </div>
  );
}
