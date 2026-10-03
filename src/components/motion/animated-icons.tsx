"use client";

import { motion } from "framer-motion";
import { Circle, CheckCircle2, Star } from "@/components/icons";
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
  // Both icons are always rendered and cross-fade in place — the old
  // "wait for one to leave, then show the other" left a blank gap.
  return (
    <button
      onClick={(e) => {
        // A light tap on phones that support it (Android).
        navigator.vibrate?.(10);
        onClick(e);
      }}
      className={cn(
        "relative grid size-5 shrink-0 place-items-center text-foreground-subtle transition-[color,transform] duration-150 hover:text-accent active:scale-[0.85]",
        className
      )}
      aria-label={done ? "Mark as not done" : "Mark as done"}
    >
      <Circle
        className={cn(
          "col-start-1 row-start-1 size-5 transition-[opacity,transform] duration-200 ease-out",
          done ? "scale-50 opacity-0" : "scale-100 opacity-100"
        )}
      />
      <CheckCircle2
        className={cn(
          "col-start-1 row-start-1 size-5 text-success transition-[opacity,transform] duration-[340ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]",
          done ? "rotate-0 scale-100 opacity-100" : "-rotate-45 scale-50 opacity-0"
        )}
      />
    </button>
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
      onClick={(e) => {
        // A light tap on phones that support it (Android).
        navigator.vibrate?.(10);
        onClick(e);
      }}
      whileTap={{ scale: 0.8, rotate: -15 }}
      className={cn("shrink-0 text-foreground-subtle transition-colors hover:text-warning", className)}
      aria-label={starred ? "Unstar" : "Star"}
    >
      {/*
        Keyed on `starred` so the pop only plays once, right when the value
        actually flips — remounting via `initial` is a one-shot animation,
        unlike driving `animate` off the boolean directly, which can replay
        on any unrelated parent re-render (e.g. SWR's background refresh)
        because a fresh keyframe array is a new reference every render.
      */}
      <motion.span
        key={String(starred)}
        initial={starred ? { scale: 0.6, rotate: -20 } : false}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="block"
      >
        <Star className={cn("size-4", starred && "fill-warning text-warning")} />
      </motion.span>
    </motion.button>
  );
}
