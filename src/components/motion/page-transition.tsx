"use client";

import { MOTION } from "@/lib/motion";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";
import { holdPage, releasePage } from "@/components/motion/page-ghost";

export const NAVIGATE_EVENT = "docket:navigate";
const SHOW_AFTER_MS = 140;

/** Keep the current page fully readable while loading. Reveal the arriving
 * cards once, without fading a glass ancestor or stacking two entrances. */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const timer = useRef(0);
  const giveUp = useRef(0);

  useLayoutEffect(() => {
    clearTimeout(timer.current);
    clearTimeout(giveUp.current);
    delete document.documentElement.dataset.navigating;
    const el = ref.current;
    if (!el) return;
    const initial = !first.current;
    // Next restores the document, but this app scrolls inside main. A new
    // route must start at its heading, not at the previous page's offset.
    if (initial) {
      const scroller = el.closest("main");
      if (scroller) scroller.scrollTop = 0;
    }
    // The previous page's copy clears first; the new page's blocks then rise
    // in from clear, just as it goes (no muddy overlap of two full pages).
    const handedOff = initial && releasePage();
    first.current = false;
    // A visible but quick cascade, top to bottom. Glass blocks only fade (see
    // reveal.ts), so their blur holds the whole way through.
    return revealAndWatch(el, handedOff ? { distance: 10, fromOpacity: 0, stagger: 40, maxSteps: 5, duration: 380, delay: 60 } : { distance: 10, fromOpacity: 0.35, stagger: 45, maxSteps: 5, duration: MOTION.page }, 1000, initial);
  }, [pathname]);

  useEffect(() => {
    const clearWait = () => {
      clearTimeout(timer.current);
      clearTimeout(giveUp.current);
      delete document.documentElement.dataset.navigating;
    };
    const waiting = () => {
      clearWait();
      if (ref.current) holdPage(ref.current);
      timer.current = window.setTimeout(() => { document.documentElement.dataset.navigating = "1"; }, SHOW_AFTER_MS);
      giveUp.current = window.setTimeout(clearWait, 8000);
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && url.pathname !== location.pathname) waiting();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATE_EVENT, waiting);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATE_EVENT, waiting);
      clearWait();
    };
  }, []);

  return <div ref={ref} className="min-h-full"><span className="nav-progress" aria-hidden="true" />{children}</div>;
}
