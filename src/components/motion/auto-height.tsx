"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";

/** Glides its height whenever its content grows or shrinks (skeleton to
 * content, a new comment…) instead of snapping. Height only — no opacity
 * on this wrapper, so glass inside keeps its blur. */
export function AutoHeight({ children, className, duration = 0.38 }: { children: ReactNode; className?: string; duration?: number }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={{ duration, ease: [0.32, 0.72, 0, 1] }}
      style={{ overflow: "hidden" }}
      className={className}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}
