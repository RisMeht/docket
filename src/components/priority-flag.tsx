"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { Flag } from "@/components/icons";
import { motion, AnimatePresence } from "framer-motion";
import { PRIORITY_META } from "@/components/status-badge";
import { cn } from "@/lib/utils";

type Priority = "low" | "medium" | "high" | null;

const CYCLE: Priority[] = [null, "low", "medium", "high"];

interface PriorityFlagProps {
  priority: Priority;
  onChange: (next: Priority) => void;
  className?: string;
}

export function PriorityFlag({ priority, onChange, className }: PriorityFlagProps) {
  const color = priority ? PRIORITY_META[priority].color : "var(--foreground-subtle)";
  const label = priority ? PRIORITY_META[priority].label : "No priority";

  function cycle(e: React.MouseEvent) {
    e.stopPropagation();
    const i = CYCLE.indexOf(priority);
    onChange(CYCLE[(i + 1) % CYCLE.length]);
  }

  return (
    <button
      type="button"
      onClick={cycle}
      title={`Priority: ${label} (click to change)`}
      aria-label={`Priority: ${label}`}
      className={cn(
        "flex h-6 min-w-6 shrink-0 items-center justify-center px-1 rounded-[var(--radius-sm)] transition-colors hover:bg-overlay-hover",
        !priority && "opacity-0 group-hover:opacity-100",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={priority ?? "none"}
          initial={{ scale: 0.985, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.985, opacity: 0 }}
          transition={{ ...CALM_TRANSITION }}
          className="flex items-center justify-center gap-0.5"
        >
          <Flag
            className="size-3.5"
            style={{ color, fill: priority ? color : "none" }}
            strokeWidth={2}
          />
          {priority && (
            <span aria-hidden className="text-[12px] font-bold leading-none tracking-[-0.04em]" style={{ color }}>
              {PRIORITY_META[priority].marks}
            </span>
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };
export function priorityRank(p: Priority): number {
  return p ? (PRIORITY_RANK[p] ?? 3) : 3;
}
