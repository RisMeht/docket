"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { revealAndWatch } from "@/components/motion/reveal";
import { MOTION } from "@/lib/motion";

export function ContentTransition({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    // Only when the content switches: on first paint it's already in place.
    if (first.current) { first.current = false; return; }
    if (ref.current) return revealAndWatch(ref.current, { distance: 6, duration: MOTION.content, fromOpacity: 0.5, stagger: 30, maxSteps: 4 }, 700);
  }, [id]);
  return <div ref={ref} className={className}>{children}</div>;
}
