"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";

/** Fired by anything that navigates without a link (the phone tab bar). */
export const NAVIGATE_EVENT = "docket:navigate";

const DIM = 0.4;

/**
 * Page switch, as one continuous crossfade:
 *  1. the moment you click a link, the current page eases down to DIM
 *     (110ms), so there's no frozen screen while the next page loads;
 *  2. when the new page renders it starts from that same DIM and rises to
 *     full with a small lift (300ms), so brightness never jumps or flashes.
 * Content that arrives a moment later (a list replacing its skeleton) rises
 * in on its own via revealAndWatch. There's no backdrop blur in the app, so
 * fading the whole page is safe.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // The "going away" dim in flight, if any (cancelled once the new page is in).
  const dimmed = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    dimmed.current?.cancel();
    dimmed.current = null;
    if (!first.current && !reduce) {
      el.animate(
        [
          { opacity: DIM, transform: "translate3d(0,8px,0)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }
    first.current = false;
    // Watch only for data that lands after the page itself.
    return revealAndWatch(el, { distance: 8, fromOpacity: 0.5 }, 1800, false);
  }, [pathname]);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let undo = 0;
    const dim = () => {
      dimmed.current?.cancel();
      dimmed.current = el.animate([{ opacity: 1 }, { opacity: DIM }], { duration: 110, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
      // If nothing actually navigated, come back.
      clearTimeout(undo);
      undo = window.setTimeout(() => {
        if (!dimmed.current) return;
        dimmed.current.cancel();
        dimmed.current = null;
        el.animate([{ opacity: DIM }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
      }, 1200);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      if (url.pathname === location.pathname) return;
      dim();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATE_EVENT, dim);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATE_EVENT, dim);
      clearTimeout(undo);
    };
  }, []);

  return (
    <div ref={ref} className="min-h-full">
      {children}
    </div>
  );
}
