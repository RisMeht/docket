"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Circle, CheckCircle2, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function AnimatedCheckToggle({
  done,
  onClick,
  className,
}: {
  done: boolean;
  onClick: (e: React.MouseEvent) => void;
  className?: string;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.85 }}
      className={cn("relative shrink-0 text-foreground-subtle transition-colors hover:text-accent", className)}
      aria-label={done ? "Mark as not done" : "Mark as done"}
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.span
            key="done"
            initial={{ scale: 0.5, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className="block"
          >
            <CheckCircle2 className="size-5 text-success" />
          </motion.span>
        ) : (
          <motion.span
            key="undone"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className="block"
          >
            <Circle className="size-5" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export function AnimatedStarToggle({
  starred,
  onClick,
  className,
}: {
  starred: boolean;
  onClick: (e: React.MouseEvent) => void;
  className?: string;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.8, rotate: -15 }}
      className={cn("shrink-0 text-foreground-subtle transition-colors hover:text-warning", className)}
      aria-label={starred ? "Unstar" : "Star"}
    >
      <motion.span
        animate={starred ? { scale: [1, 1.35, 1], rotate: [0, -12, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="block"
      >
        <Star className={cn("size-4", starred && "fill-warning text-warning")} />
      </motion.span>
    </motion.button>
  );
}
