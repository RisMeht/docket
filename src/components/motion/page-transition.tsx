"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";

export const NAVIGATE_EVENT = "docket:navigate";
const SHOW_AFTER_MS = 140;

/** Keep the current page fully readable while loading, then switch in one
 * frame. Glass is never faded or copied: every card arrives fully frosted
 * on the first frame (fading glass, or a copy of the old page over the new
 * one, read as the glass "loading in"). Only the words settle in. */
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
    first.current = false;
    return revealAndWatch(el, { steadyGlass: true, distance: 0, fromOpacity: 0.55, stagger: 0, maxSteps: 0, duration: 180 }, 0, initial);
  }, [pathname]);

  useEffect(() => {
    const clearWait = () => {
      clearTimeout(timer.current);
      clearTimeout(giveUp.current);
      delete document.documentElement.dataset.navigating;
    };
    const waiting = () => {
      clearWait();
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

  return <div ref={ref} className="page-stage min-h-full"><span className="nav-progress" aria-hidden="true" />{children}</div>;
}
