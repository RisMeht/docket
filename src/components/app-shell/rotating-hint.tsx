"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/** What the search bar can do, one example at a time, so it invites a try
 * instead of reading like a label. */
export const SEARCH_HINTS = [
  "Search anything in Docket",
  "Try “chem lab”",
  "Ask “what’s due tomorrow?”",
  "Try “calc grade”",
  "Try “dark mode”",
  "Ask “what should I do first?”",
];

/** Short enough to fit the phone bar without cutting off. */
export const SHORT_HINTS = ["Search or ask", "Try “lab”", "Try “grades”", "Ask “due?”", "Try “dark”"];

export function RotatingHint({ hints = SEARCH_HINTS, className }: { hints?: string[]; className?: string }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % hints.length), 3600);
    return () => clearInterval(t);
  }, [hints.length, reduce]);
  return (
    <span className={`relative block h-[1.4em] min-w-0 flex-1 overflow-hidden text-left ${className ?? ""}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={i}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
          className="absolute inset-0 truncate"
        >
          {hints[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
