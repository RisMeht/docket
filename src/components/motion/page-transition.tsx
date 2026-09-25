"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// This wraps every page in the app — a framer-motion initial={opacity:0}
// here means every full page load (not just client-side route swaps) is
// invisible and unclickable until React hydrates. A CSS @keyframes
// animation runs from first paint instead, no hydration required, and
// still re-triggers on route change since the `key` swap remounts the div.
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="min-h-full animate-entrance-fade">
      {children}
    </div>
  );
}
