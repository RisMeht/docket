"use client";

import type { ReactNode } from "react";

/*
 * Staggered entrance, done in CSS (see .stagger in globals.css): each
 * child fades up with a small per-position delay. Runs on the compositor
 * from first paint — no JS springs, no hydration wait.
 */
export function StaggerGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `stagger ${className}` : "stagger"}>{children}</div>;
}

export function StaggerItem({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={className}>
      {children}
    </div>
  );
}
