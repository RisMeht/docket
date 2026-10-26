"use client";

import { CALM_EASE } from "@/lib/motion";
import { AnimatePresence, motion } from "framer-motion";

/** A gentle fill across a row, then a fade — the visual
 * "confirmation" beat when something gets checked off, before the row
 * collapses out of a to-do list a moment later. */
export function CompletionSweep({ play }: { play: boolean }) {
  return (
    <AnimatePresence>
      {play && (
        <motion.div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[var(--radius-md)]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.2 } }}
        >
          <motion.div
            className="absolute inset-y-0 left-0 bg-success/[0.12]"
            style={{ transformOrigin: "left", width: "100%" }}
            initial={{ transform: "scaleX(0)" }}
            animate={{ transform: "scaleX(1)" }}
            transition={{ duration: 0.6, ease: CALM_EASE }}
          />

        </motion.div>
      )}
    </AnimatePresence>
  );
}
