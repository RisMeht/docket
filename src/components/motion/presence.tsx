"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

/*
 * The three pieces every list needs so nothing ever just vanishes:
 *  - RowList: rows animate out (each row owns its exit) instead of being
 *    ripped out of the DOM mid-animation.
 *  - ExitGroup: a whole section (a day, a class) collapses away when its
 *    last row leaves.
 *  - FadeSwap: a list and its empty state cross-fade instead of swapping.
 */

export const EASE = [0.32, 0.72, 0, 1] as const;

export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
  );
}

/** `gap` = the parent's flex gap in px, pulled in as the group closes so
 * the space below slides up smoothly instead of jumping at the end. */
export function ExitGroup({ children, className, gap = 0 }: { children: ReactNode; className?: string; gap?: number }) {
  return (
    <motion.div
      initial={false}
      exit={{ opacity: 0, height: 0, marginTop: -gap, overflow: "hidden" }}
      transition={{ duration: 0.32, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function GroupList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
  );
}

export function FadeSwap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
