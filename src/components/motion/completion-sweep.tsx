"use client";

import { AnimatePresence, motion } from "framer-motion";

/** A bar that sweeps left-to-right across a row, then fades — the visual
 * "confirmation" beat when something gets checked off, before the row
 * collapses out of a to-do list a moment later. */
export function CompletionSweep({ play }: { play: boolean }) {
  return (
    <AnimatePresence>
      {play && (
        <motion.div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[var(--radius-md)]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25, delay: 0.15 } }}
        >
          <motion.div
            className="absolute inset-y-0 left-0 bg-success/[0.12]"
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.div
            className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-success/25 to-transparent"
            initial={{ left: "-10%" }}
            animate={{ left: "100%" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
