"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Page switch: the new page fades in the moment it's rendered. (A browser
 * View Transition was tried here, but it freezes the old screen until the
 * new page is ready, which felt like lag on glass-heavy pages.)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-in min-h-full">
      {children}
    </div>
  );
}
