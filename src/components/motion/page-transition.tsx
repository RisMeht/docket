"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";

/**
 * Page switch: the new page's cards rise in one after another, top to
 * bottom, the moment it renders. Each card animates itself (see reveal.ts)
 * so the glass never loses its blur mid-switch. (A browser View
 * Transition was tried here, but it freezes the old screen until the new
 * page is ready, which felt like lag on glass-heavy pages.)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) return revealAndWatch(ref.current);
  }, [pathname]);
  return (
    <div ref={ref} key={pathname} className="min-h-full">
      {children}
    </div>
  );
}
