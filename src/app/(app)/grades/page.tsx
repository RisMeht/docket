"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { WhatIfDialog } from "@/components/grades/what-if-dialog";
import { PastClasses } from "@/components/grades/past-classes";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { gpaPoints } from "@/lib/grades";
import { useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, GraduationCap } from "@/components/icons";
import { useCourses, useAssignments, useAllSubmissions } from "@/lib/hooks";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { PageHeading } from "@/components/page-heading";
import { useLastDefined } from "@/lib/use-last-defined";
import type { AssignmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = CALM_EASE;
const PREVIEW = 4;

function letterFromScore(score: number | null): string | null {
  if (score == null) return null;
  if (score >= 93) return "A";
  if (score >= 90) return "A-";
  if (score >= 87) return "B+";
  if (score >= 83) return "B";
  if (score >= 80) return "B-";
  if (score >= 77) return "C+";
  if (score >= 73) return "C";
  if (score >= 70) return "C-";
  if (score >= 67) return "D+";
  if (score >= 60) return "D";
  return "F";
}

function gradeColor(score: number | null): string {
  if (score == null) return "var(--foreground-subtle)";
  if (score >= 90) return "var(--success)";
  if (score >= 80) return "var(--accent)";
  if (score >= 70) return "var(--warning)";
  return "var(--danger)";
}

const pct = (a: AssignmentDTO) => (a.score != null && a.pointsPossible ? (a.score / a.pointsPossible) * 100 : null);

export default function GradesPage() {
  const { courses, isLoading } = useCourses();
  const { assignments } = useAssignments();
  const { data: subs } = useAllSubmissions();
  const rubricOnly = (a: AssignmentDTO) => !(a.pointsPossible && a.pointsPossible > 0) && (subs?.byAssignment[a.id]?.rubricPoints ?? null) != null;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [whatIf, setWhatIf] = useState<string | null>(null);
  // Kept after it closes so the window can animate away with its content.
  const whatIfCourse = useLastDefined(courses.find((x) => x.id === whatIf));
  const [view, setView] = useState<"now" | "past">("now");

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-8 md:pt-8">
        <div className="h-28 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
          ))}
        </div>
      </div>
    );
  }

  const active = courses.filter((c) => c.isActive && !c.archived);

  if (active.length === 0) {
    return (
      <div className="glass mx-4 my-10 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-14 text-center md:mx-auto md:max-w-md">
        <GraduationCap className="size-8 text-foreground-subtle" />
        <p className="text-[15px] font-medium text-foreground">No grades yet</p>
        <p className="max-w-sm text-sm text-foreground-subtle">Connect your Canvas account in Settings and sync to pull in your current grades.</p>
      </div>
    );
  }

  const scored = active.filter((c) => c.currentScore != null);
  const gpa = scored.length ? scored.reduce((n, c) => n + gpaPoints(c.currentScore ?? 0), 0) / scored.length : null;
  const average = scored.length ? scored.reduce((s, c) => s + (c.currentScore ?? 0), 0) / scored.length : null;

  const hasGrades = (c: (typeof active)[number]) => c.currentScore != null || assignments.some(a => a.courseId === c.id && (a.score != null || a.excused || rubricOnly(a)));
  const withGrades = active.filter(hasGrades);
  const waiting = active.filter(c => !hasGrades(c));

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading
        title="Grades"
        subtitle={
          average != null ? (
            <p>
              Averaging{" "}
              <span className="font-semibold tabular-nums" style={{ color: gradeColor(average) }}>
                {average.toFixed(1)}% ({letterFromScore(average)})
              </span>{" "}
              across {scored.length} graded {scored.length === 1 ? "class" : "classes"}
              {gpa != null && <span className="text-foreground-subtle"> · {gpa.toFixed(2)} GPA</span>}
            </p>
          ) : (
            // Scores can be back before Canvas works out a class average.
            (() => {
              const posted = assignments.filter((a) => active.some((c) => c.id === a.courseId) && a.score != null).length;
              const classes = `${active.length} ${active.length === 1 ? "class" : "classes"}`;
              return posted ? `${classes} · ${posted} ${posted === 1 ? "grade" : "grades"} back, no class averages yet` : `${classes}, no grades posted yet`;
            })()
          )
        }
      />

      <div className="mt-4">
        <SlidingSegment size="sm" value={view} onChange={setView} options={[{ value: "now", label: "This term" }, { value: "past", label: "Past classes" }]} />
      </div>

      {view === "past" && <PastClasses archived={courses.filter((c) => c.archived || !c.isActive)} />}

      {view === "now" && (
      <StaggerGroup className={cn("mt-5 grid grid-cols-1 gap-4", withGrades.length > 1 && "lg:grid-cols-2")}>
        {withGrades.map((c) => {
          const graded = assignments
            .filter((a) => a.courseId === c.id && (a.score != null || a.excused || rubricOnly(a)))
            .sort((a, b) => (b.dueAt ?? "").localeCompare(a.dueAt ?? ""));
          const score = c.currentScore;
          const grade = c.currentGrade ?? letterFromScore(score);
          const color = gradeColor(score);
          const open = expanded.has(c.id);
          const first = graded.slice(0, PREVIEW);
          const more = graded.slice(PREVIEW);

          return (
            <StaggerItem key={c.id}>
              <motion.section className="glass relative flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)]">

                <div className="relative flex items-start justify-between gap-4 px-5 pb-4 pt-5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                      <h2 className="truncate text-[16px] font-semibold text-foreground">{c.courseCode ?? c.name}</h2>
                    </div>
                    {c.courseCode && c.courseCode !== c.name && <p className="mt-0.5 truncate pl-[18px] text-[13px] text-foreground-muted">{c.name}</p>}
                  </div>
                  {grade || score != null ? (
                    <div className="flex shrink-0 flex-col items-end">
                      <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums" style={{ color }}>
                        {grade ?? `${Math.round(score!)}%`}
                      </span>
                      {score != null && grade && (
                        <span className="mt-1 text-[12px] font-medium tabular-nums text-foreground-subtle">
                          <AnimatedNumber value={score.toFixed(1)} />%
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="shrink-0 pt-0.5 text-[13px] text-foreground-subtle">No grade yet</span>
                  )}
                </div>

                <div className={cn("relative px-5", score == null && "hidden")}>
                  <div className="h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.div
                      className="h-full origin-left rounded-full"
                      style={{ background: color }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.min(1, (score ?? 0) / 100) }}
                      transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
                    />
                  </div>
                </div>

                <div className="relative mt-4 flex flex-1 flex-col border-t border-border px-2 pb-2 pt-1.5">
                  {graded.length === 0 ? (
                    <p className="px-3 py-4 text-[13px] text-foreground-subtle">No graded assignments yet.</p>
                  ) : (
                    <>
                      <ul>
                        {first.map((a) => (
                          <GradeRow key={a.id} a={a} rubricPoints={rubricOnly(a) ? (subs?.byAssignment[a.id]?.rubricPoints ?? null) : null} />
                        ))}
                      </ul>
                      <AnimatePresence initial={false}>
                        {open && more.length > 0 && (
                          <motion.ul
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: MOTION.content / 1000, ease: EASE }}
                            className="overflow-hidden"
                          >
                            {more.map((a) => (
                              <GradeRow key={a.id} a={a} rubricPoints={rubricOnly(a) ? (subs?.byAssignment[a.id]?.rubricPoints ?? null) : null} />
                            ))}
                          </motion.ul>
                        )}
                      </AnimatePresence>
                      {more.length > 0 && (
                        <button key="more"
                          onClick={() =>
                            setExpanded((cur) => {
                              const next = new Set(cur);
                              if (next.has(c.id)) next.delete(c.id);
                              else next.add(c.id);
                              return next;
                            })
                          }
                          className="mt-1 flex items-center gap-1 self-start rounded-full px-3 py-1.5 text-[13px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                        >
                          {open ? "Show less" : `Show all ${graded.length}`}
                          <ChevronDown className={cn("size-3.5 transition-transform duration-300", open && "rotate-180")} />
                        </button>
                      )}
                    </>
                  )}
                  <button onClick={() => setWhatIf(c.id)} className="mt-auto self-end rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                    Try a what-if
                  </button>
                </div>
              </motion.section>
            </StaggerItem>
          );
        })}
      </StaggerGroup>
      )}
      {/* Classes with nothing graded yet share one quiet list instead of a
          full card each saying "No grade yet". */}
      {view === "now" && waiting.length > 0 && (
        <section className="glass mt-4 rounded-[var(--radius-lg)] p-2">
          <h2 className="px-3 pb-1 pt-2 text-[14px] font-semibold text-foreground">No grades posted yet</h2>
          <p className="px-3 pb-2 text-[13px] text-foreground-muted">They&rsquo;ll appear here as soon as a teacher posts a score.</p>
          <ul className="grid gap-0.5 sm:grid-cols-2">
            {waiting.map(c => <li key={c.id}><Link href={`/courses/${c.id}`} className="hover-surface flex min-h-11 items-center gap-2.5 rounded-[12px] px-3 text-[14px] font-medium text-foreground">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
              <span className="min-w-0 flex-1 truncate">{c.courseCode ?? c.name}</span>
              <span className="shrink-0 text-[12px] text-foreground-subtle">Open class</span>
            </Link></li>)}
          </ul>
        </section>
      )}
      {(() => {
        const c = whatIfCourse;
        return c ? <WhatIfDialog key={c.id} courseId={c.id} name={c.courseCode ?? c.name} color={c.color} open={!!whatIf} onOpenChange={(v) => !v && setWhatIf(null)} /> : null;
      })()}
    </div>
  );
}

/** One graded assignment: name, a small bar for how it went, the score. */
function GradeRow({ a, rubricPoints }: { a: AssignmentDTO; rubricPoints: number | null }) {
  // An assignment worth 0 points can still have a rubric score: show it
  // as "3/4 rubric" (it doesn't count toward the class grade in Canvas).
  const { data } = useSWR<{ criteria: { possible: number }[] }>(rubricPoints != null ? `/api/assignments/${a.id}/rubric` : null, fetcher, { revalidateOnFocus: false });
  const possible = data?.criteria.reduce((n, c) => n + (c.possible || 0), 0) ?? null;
  const p = rubricPoints != null ? (possible ? (rubricPoints / possible) * 100 : null) : pct(a);
  return (
    <li>
      <Link href={`/grades?assignment=${a.id}`} scroll={false} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openAssignmentWindow(a.id); }} className="flex items-center gap-3 rounded-[12px] px-3 py-2 transition-colors hover:bg-overlay-hover">
        <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{a.name}</span>
        {p != null && !a.excused && (
          <span className="hidden h-1 w-16 shrink-0 overflow-hidden rounded-full bg-overlay-hover-strong sm:block">
            <span className="block h-full rounded-full" style={{ width: `${Math.min(100, p)}%`, background: gradeColor(p) }} />
          </span>
        )}
        <span className={cn("min-w-16 shrink-0 text-right text-[13px] font-semibold tabular-nums", a.excused ? "text-foreground-subtle" : "text-foreground")}>
          {rubricPoints != null ? `${rubricPoints}${possible ? `/${possible}` : ""} rubric` : a.excused ? "Excused" : a.pointsPossible != null ? `${a.score}/${a.pointsPossible}` : (a.grade ?? a.score)}
        </span>
      </Link>
    </li>
  );
}
