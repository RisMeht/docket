"use client";

import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";

/**
 * Page switches use the browser's View Transitions (via React): the old
 * page and the new one are animated as snapshots, so the motion stays
 * smooth no matter how much glass is on the page. Keyed by path, so each
 * route change is an exit + enter. Browsers without support fall back to
 * the CSS fade on .page-in.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-enter" exit="page-exit" default="none">
      <div className="page-in min-h-full">{children}</div>
    </ViewTransition>
  );
}
