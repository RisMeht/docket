"use client";

import { useEffect, useState } from "react";
import { Check } from "@/components/icons";
import { cn } from "@/lib/utils";

const STAGES = [
  { label: "Checking your token", at: 0 },
  { label: "Finding your courses", at: 1200 },
  { label: "Pulling in assignments", at: 3200 },
  { label: "Organizing your week", at: 7000 },
];

/** Shown while a Canvas token is connecting. The server doesn't stream
 * progress, so stages advance on a schedule that matches a typical sync
 * and the bar eases toward 92%; the parent unmounts this the moment the
 * request finishes. */
export function CanvasSyncProgress() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setElapsed(performance.now() - start), 200);
    return () => clearInterval(id);
  }, []);

  const stage = STAGES.reduce((acc, s, i) => (elapsed >= s.at ? i : acc), 0);
  const pct = Math.min(92, 92 * (1 - Math.exp(-elapsed / 5000)));

  return (
    <div className="sync-progress flex flex-col items-center gap-6 py-6 text-center">
      <div className="relative flex size-24 items-center justify-center">
        <span className="sync-ring absolute inset-0 rounded-full" />
        <span className="sync-ring-glow absolute -inset-3 rounded-full" />
        <div className="glass-control flex size-16 items-center justify-center rounded-2xl">
          <svg viewBox="0 0 24 24" className="size-8 text-accent" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" className="sync-check" />
          </svg>
        </div>
      </div>

      <div>
        <p className="text-[17px] font-semibold tracking-tight text-foreground">Setting up your planner</p>
        <p className="mt-1 text-[13px] text-foreground-muted">This usually takes a few seconds.</p>
      </div>

      <div className="glass-field h-2 w-full max-w-xs overflow-hidden rounded-full">
        <div className="sync-bar h-full rounded-full" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>

      <ul className="flex w-full max-w-xs flex-col gap-2.5 text-left">
        {STAGES.map((s, i) => {
          const done = i < stage;
          const current = i === stage;
          return (
            <li key={s.label} className={cn("flex items-center gap-2.5 text-[13.5px] transition-opacity duration-500", i > stage && "opacity-35")}>
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                  done ? "bg-success text-white" : current ? "bg-accent-soft" : "bg-overlay-hover"
                )}
              >
                {done ? <Check className="size-3" strokeWidth={3} /> : current ? <span className="sync-dot size-2 rounded-full bg-accent" /> : null}
              </span>
              <span className={cn(current ? "font-semibold text-foreground" : done ? "text-foreground-muted" : "text-foreground-subtle")}>{s.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
