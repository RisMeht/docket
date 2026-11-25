"use client";

import { useState } from "react";
import { Target } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GOAL_PRESETS, goalStatus } from "@/lib/grade-goals";
import { useGradeGoals } from "@/lib/use-grade-goals";
import { cn } from "@/lib/utils";

const TONE = { good: "text-success", close: "text-warning", below: "text-danger" } as const;

/** "Goal: 93%" on a class: set it, see if you're on track, clear it. */
export function GradeGoal({ courseId, current, className }: { courseId: string; current: number | null; className?: string }) {
  const { goals, setGoal } = useGradeGoals();
  const goal = goals[courseId] ?? null;
  const status = goalStatus(current, goal);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const pick = (v: number | null) => {
    void setGoal(courseId, v);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn("glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground", className)}>
          <Target className="size-4 text-accent" />
          {goal != null ? (
            <>
              Goal {goal}%{status && <span className={cn("font-semibold", TONE[status.tone])}>· {status.text}</span>}
            </>
          ) : (
            "Set a goal"
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <p className="px-1 text-[14px] font-semibold text-foreground">What are you aiming for?</p>
        <p className="px-1 pb-2 text-[12px] text-foreground-muted">Docket shows if you&apos;re on track here and on Grades.</p>
        <div className="grid grid-cols-5 gap-1.5">
          {GOAL_PRESETS.map((p) => (
            <button key={p.pct} type="button" onClick={() => pick(p.pct)} className={cn("flex flex-col items-center rounded-[12px] py-1.5 text-[13px] font-semibold", goal === p.pct ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}>
              {p.letter}
              <span className="text-[11px] font-medium opacity-75">{p.pct}</span>
            </button>
          ))}
        </div>
        <form
          className="mt-2 flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(custom);
            if (Number.isFinite(v) && v >= 50 && v <= 100) pick(v);
          }}
        >
          <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="decimal" placeholder="Other %" aria-label="Custom goal percent" className="glass-field h-9 min-w-0 flex-1 rounded-[10px] px-2.5 text-[16px] tabular-nums outline-none sm:text-[13px]" />
          <button type="submit" className="glass-tint h-9 rounded-full px-3 text-[13px] font-semibold text-accent-foreground">Set</button>
        </form>
        {goal != null && (
          <button type="button" onClick={() => pick(null)} className="mt-2 h-8 w-full rounded-full text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">Clear goal</button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** A quiet line for lists: "Goal 93% · On track". */
export function GoalNote({ courseId, current }: { courseId: string; current: number | null }) {
  const { goals } = useGradeGoals();
  const goal = goals[courseId];
  const status = goalStatus(current, goal);
  if (goal == null || !status) return null;
  return (
    <span className="whitespace-nowrap">
      {" · "}Goal {goal}% <span className={cn("font-semibold", TONE[status.tone])}>{status.text}</span>
    </span>
  );
}
