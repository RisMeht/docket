"use client";

import { Check } from "@/components/icons";
import { cn } from "@/lib/utils";

/** `short` is what a phone shows when the label would be cut off. */
export type JourneyStep = { label: string; short?: string; done: boolean; hint?: string };

/**
 * Where a piece of work stands, as a short track (To do → Planned → Turned
 * in → Graded): each step lights up in the class color as it's reached.
 */
export function Journey({ steps, color }: { steps: JourneyStep[]; color: string }) {
  // Steps don't always happen in order (you can turn something in without
  // planning it), so everything up to the furthest step reached counts.
  const reached = steps.reduce((n, s, i) => (s.done ? i : n), -1);
  const current = reached + 1 < steps.length ? reached + 1 : -1;
  return (
    <ol className="relative mt-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Progress">
      {steps.map((step, i) => {
        const now = i === current;
        const s = { ...step, done: i <= reached };
        return (
          <li key={s.label} className="min-w-0">
            <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
              <span className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" style={{ width: s.done ? "100%" : now ? "35%" : "0%", background: color }} />
            </span>
            <span className={cn("mt-1.5 flex items-center gap-1 text-[12px] font-semibold", s.done ? "text-foreground" : now ? "text-foreground" : "text-foreground-subtle")}>
              {s.done && <Check className="size-3 shrink-0" weight="bold" style={{ color }} />}
              {s.short ? <><span className="truncate sm:hidden">{s.short}</span><span className="truncate max-sm:hidden">{s.label}</span></> : <span className="truncate">{s.label}</span>}
            </span>
            {s.hint && <span className="block truncate text-[11px] text-foreground-subtle">{s.hint}</span>}
          </li>
        );
      })}
    </ol>
  );
}
