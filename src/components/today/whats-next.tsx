"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Clock, Moon, MoreHorizontal, Plus, RefreshCw } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { openFocusRoom } from "@/components/focus/focus-room";
import { useAssignments, useCourses, useTasks } from "@/lib/hooks";
import { usePlan } from "@/lib/plan";
import { isMissingLike } from "@/lib/counts";
import { friendlyCourseName } from "@/lib/course-name";
import { primarySubmissionType } from "@/lib/submission-types";
import { openAssignment, openTask } from "@/lib/open-item";
import { askDocket, openUi } from "@/lib/ui-bus";
import { askPrompt, dueLine, rankNext, type NextCandidate, type NextPick } from "@/lib/whats-next";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Up next: one card that answers "what should I do now?". The pick
 * (lib/whats-next.ts), its class and when it's due, then Focus and Turn it
 * in. Everything else (why this one, asking Docket, planning the night,
 * another suggestion) waits in the "•••" menu, so the card stays quiet.
 */
export type UpNext = { picks: NextPick[]; pick: NextPick | null; now: DateTime; another: () => void };

/** Up next's pick, worked out once in the page (3.25.6): the card shows it
 * and Today's rail leaves it out, both from the first frame. Computed here
 * rather than in the card, so the rail never draws a frame with the item
 * before the card reports it. */
export function useUpNext(): UpNext {
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { courses } = useCourses();
  const { items: planEntries } = usePlan();
  const tz = timezone ?? "America/New_York";

  // A minute clock, so "in 40 min" stays true while the page is open.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const { picks, now } = useMemo(() => {
    const now = DateTime.now().setZone(tz);
    const today = now.toISODate();
    const planned = new Map(planEntries.filter((p) => p.plannedFor === today).sort((a, b) => a.position - b.position).map((p, i) => [`${p.kind}:${p.id}`, i]));
    const cands: NextCandidate[] = [];
    for (const a of assignments) {
      if (a.hidden || a.status === "excused" || a.status === "completed" || a.submittedAt) continue;
      cands.push({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: friendlyCourseName(a.course.courseCode, a.course.name),
        color: a.course.color,
        due: a.dueAt ? Date.parse(a.dueAt) : null,
        how: primarySubmissionType(a.submissionTypes)?.label ?? null,
        turnIn: a.submissionTypes.some((t) => t.startsWith("online_")),
        starred: a.starred,
        priority: a.priority,
        estimate: a.estimateMinutes ?? null,
        missing: isMissingLike(a),
        planned: planned.get(`assignment:${a.id}`) ?? null,
      });
    }
    for (const t of tasks) {
      if (t.completed) continue;
      const due = t.dueAt ? Date.parse(t.dueAt) : null;
      const course = t.courseId ? courses.find((c) => c.id === t.courseId) : undefined;
      const steps = t.subtasks ?? [];
      cands.push({
        kind: "task",
        id: t.id,
        title: t.title,
        course: course ? friendlyCourseName(course.courseCode, course.name) : null,
        color: course?.color ?? null,
        due,
        how: t.status === "doing" ? "In progress" : steps.length ? `${steps.filter((x) => x.done).length} of ${steps.length} steps` : "Your task",
        turnIn: false,
        starred: t.starred,
        priority: t.priority,
        estimate: t.estimateMinutes,
        missing: due !== null && due < now.startOf("day").toMillis(),
        planned: planned.get(`task:${t.id}`) ?? null,
      });
    }
    return { picks: rankNext(cands, now), now };
  }, [assignments, tasks, courses, planEntries, tz, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Something else" moves this; when the pick is finished it falls back
  // to the best one left.
  const [chosen, setChosen] = useState<string | null>(null);
  const key = (p: NextPick) => `${p.item.kind}:${p.item.id}`;
  const at = Math.max(0, picks.findIndex((p) => key(p) === chosen));
  const pick = picks[at] ?? null;
  const nextKey = picks.length > 1 ? key(picks[(at + 1) % picks.length]) : null;
  const another = useCallback(() => nextKey && setChosen(nextKey), [nextKey]);
  return useMemo(() => ({ picks, pick, now, another }), [picks, pick, now, another]);
}

export const upNextKey = (p: NextPick | null) => (p ? `${p.item.kind}:${p.item.id}` : null);


/**
 * Up next: one card that answers "what should I do now?" (see useUpNext).
 */
export function WhatsNext({ className, upNext }: { className?: string; upNext: UpNext }) {
  const { picks, pick, now, another } = upNext;
  const reduce = useReducedMotion();
  const open = (x: NextCandidate) => (x.kind === "assignment" ? openAssignment(x.id) : openTask(x.id));
  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, y: 6, filter: "blur(4px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, exit: { opacity: 0, y: -4, filter: "blur(3px)" } };

  // When it's due, said once: the date for calm picks, the date plus a
  // colored countdown when it's close, and just "N days late" when late.
  const due = pick
    ? pick.why === "late"
      ? <span className="font-semibold text-danger">{pick.when[0]?.toUpperCase() + pick.when.slice(1)}</span>
      : pick.tone === "calm"
        ? <span>{dueLine(pick.item, now)}</span>
        : <><span>{dueLine(pick.item, now)}</span> <span className={cn("font-semibold", pick.tone === "danger" ? "text-danger" : "text-warning")}>· {pick.when}</span></>
    : null;
  const course = pick ? (pick.item.kind === "task" ? (pick.item.course ? `Your task · ${pick.item.course}` : "Your task") : pick.item.course) : null;

  return (
    <section data-tour="up-next" aria-label="Up next" className={cn("whats-next glass relative overflow-hidden rounded-[var(--r-xl)] p-5 sm:px-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-accent">Up next</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More for Up next" className="lg-hit -my-1 -mr-2 grid size-8 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              <MoreHorizontal className="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            {/* Why this one, one tap away instead of a box on the card. */}
            {pick && <DropdownMenuLabel className="pb-2 text-[13px] font-normal leading-snug text-foreground-muted">{pick.reason}</DropdownMenuLabel>}
            {pick && <DropdownMenuSeparator />}
            <DropdownMenuItem onClick={() => askDocket(askPrompt(picks))}>
              <AskMark className="size-3.5 text-accent" /> Ask Docket for a plan
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openUi("plan-tonight")}>
              <Moon className="size-3.5" /> Plan tonight
            </DropdownMenuItem>
            {picks.length > 1 && (
              <DropdownMenuItem onSelect={() => another()}>
                <RefreshCw className="size-3.5" /> Something else
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={upNextKey(pick) ?? "clear"} {...swap} transition={{ duration: 0.22, ease: CALM_EASE }}>
          {pick ? (
            <>
              <h2 className="mt-1 text-[22px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground">
                <button type="button" onClick={() => open(pick.item)} className="line-clamp-2 text-left [overflow-wrap:anywhere] hover:underline hover:decoration-foreground-subtle hover:underline-offset-4" title={pick.item.title}>
                  {pick.item.title}
                </button>
              </h2>
              <p className="t-num mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[14px] text-foreground-muted">
                {course && (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: pick.item.color ?? "var(--foreground-subtle)" }} />
                    <span className="truncate">{course}</span>
                  </span>
                )}
                {course && <span aria-hidden className="text-foreground-subtle">·</span>}
                <span className="whitespace-nowrap">{due}</span>
              </p>
              <div className="mt-4 flex items-center gap-2">
                <button type="button" onClick={() => openFocusRoom(pick.item.kind, pick.item.id)} className="glass-tint flex h-10 items-center justify-center gap-1.5 rounded-full px-5 text-[15px] font-semibold text-accent-foreground max-sm:flex-1">
                  <Clock className="size-4" /> Focus
                </button>
                <button type="button" onClick={() => open(pick.item)} className="glass-control flex h-10 items-center justify-center rounded-full px-5 text-[15px] font-semibold text-foreground max-sm:flex-1">
                  {pick.item.turnIn ? "Turn it in" : "Open"}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-1 text-[22px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground">You&apos;re all clear</h2>
              <p className="mt-1.5 text-[14px] text-foreground-muted">Nothing is due in the next two weeks.</p>
              <button type="button" onClick={() => openUi("new-task")} className="glass-control mt-4 flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-foreground">
                <Plus className="size-4" /> Add a task
              </button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
