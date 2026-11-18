"use client";
import { CALM_EASE, EXPAND } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { WhatIfDialog } from "@/components/grades/what-if-dialog";
import { PastClasses } from "@/components/grades/past-classes";
import { GradeOutlook } from "@/components/grades/grade-outlook";
import { AiGradesOverview } from "@/components/grades/ai-grades-overview";
import { useRouter } from "next/navigation";
import { ClassesSwitch } from "@/components/course/classes-switch";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { gpaPoints } from "@/lib/grades";
import { useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronRight, GraduationCap } from "@/components/icons";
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
  const router = useRouter();
  const { courses, loaded, error: coursesError } = useCourses();
  // Same on server and first client render (see useCourses), so no hydration mismatch.
  const isLoading = !loaded && !coursesError;
  const { assignments } = useAssignments();
  const { data: subs } = useAllSubmissions();
  const rubricOnly = (a: AssignmentDTO) => !(a.pointsPossible && a.pointsPossible > 0) && (subs?.byAssignment[a.id]?.rubricPoints ?? null) != null;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [whatIf, setWhatIf] = useState<string | null>(null);
  // Kept after it closes so the window can animate away with its content.
  const whatIfCourse = useLastDefined(courses.find((x) => x.id === whatIf));
  const [view, setView] = useState<"now" | "past">("now");
  // "This week" is measured from when the page opened (read once, not every render).
  const [openedAt] = useState(() => Date.now());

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
        <p className="max-w-sm text-sm text-foreground-subtle">Connect Canvas and your grades show up here on their own.</p>
        <Link href="/settings?tab=connections" className="glass-tint mt-1 flex h-9 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground">Connect Canvas</Link>
      </div>
    );
  }

  const scored = active.filter((c) => c.currentScore != null);
  const gpa = scored.length ? scored.reduce((n, c) => n + gpaPoints(c.currentScore ?? 0), 0) / scored.length : null;
  const average = scored.length ? scored.reduce((s, c) => s + (c.currentScore ?? 0), 0) / scored.length : null;
  const lowest = scored.length > 1 ? [...scored].sort((a, b) => (a.currentScore ?? 0) - (b.currentScore ?? 0))[0] : null;

  const gradedIn = (id: string) =>
    assignments
      .filter((a) => a.courseId === id && (a.score != null || a.excused || rubricOnly(a)))
      .sort((a, b) => (b.submittedAt ?? b.dueAt ?? "").localeCompare(a.submittedAt ?? a.dueAt ?? ""));
  const hasGrades = (c: (typeof active)[number]) => c.currentScore != null || gradedIn(c.id).length > 0;
  // Graded classes first (best grade first is noisy; keep them alphabetical so
  // a class is always in the same place), then the ones still waiting.
  const ordered = [...active.filter(hasGrades).sort((a, b) => (a.courseCode ?? a.name).localeCompare(b.courseCode ?? b.name)), ...active.filter((c) => !hasGrades(c))];
  const activeIds = new Set(active.map((c) => c.id));
  const recent = assignments
    .filter((a) => activeIds.has(a.courseId) && a.score != null && !a.excused && a.pointsPossible)
    .sort((a, b) => (b.submittedAt ?? b.dueAt ?? "").localeCompare(a.submittedAt ?? a.dueAt ?? ""))
    .slice(0, 6);
  const weekAgo = openedAt - 7 * 86400_000;
  const backThisWeek = assignments.filter((a) => activeIds.has(a.courseId) && a.score != null && new Date(a.submittedAt ?? a.dueAt ?? 0).getTime() > weekAgo).length;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: tz }) : "");

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      {/* One header: the term switch lives with the title (it used to float
          on its own under it, a second switcher). */}
      <PageHeading
        title="Grades"
        subtitle={<SlidingSegment size="sm" value={view} onChange={setView} options={[{ value: "now", label: "This term" }, { value: "past", label: "Past classes" }]} />}
        actions={<ClassesSwitch />}
      />

      {view === "past" && <PastClasses archived={courses.filter((c) => c.archived || !c.isActive)} />}

      {view === "now" && (
        <StaggerGroup className="mt-4 flex flex-col gap-4">
          {/* The one number that matters, at a glance. */}
          <StaggerItem>
            <section className="glass flex flex-col gap-5 rounded-[var(--radius-xl)] p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-7">
              <div className="flex items-center gap-5">
                <ScoreRing score={average} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle">Overall</p>
                  {average != null ? (
                    <>
                      <p className={cn("mt-1 text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums", calmInk(average))} style={{ color: gradeColor(average) }}>
                        {letterFromScore(average)}
                      </p>
                      <p className="mt-1.5 text-[14px] text-foreground-muted">
                        <span className="font-semibold tabular-nums text-foreground">{average.toFixed(1)}%</span> average
                      </p>
                      {/* The one thing worth knowing: where you're lowest. */}
                      {lowest && (
                        <button type="button" onClick={() => router.push(`/courses/${lowest.id}?tab=grades`)} className="mt-2 flex items-center gap-1.5 text-left text-[13px] text-foreground-muted transition-colors hover:text-foreground">
                          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: lowest.color }} />
                          <span>
                            Lowest: <span className="font-semibold text-foreground">{lowest.courseCode ?? lowest.name}</span> at{" "}
                            <span className={cn("font-semibold tabular-nums", (lowest.currentScore ?? 100) < 80 ? "text-danger" : "text-foreground")}>{(lowest.currentScore ?? 0).toFixed(1)}%</span>
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="mt-1 max-w-[16rem] text-[15px] leading-snug text-foreground-muted">Your average shows up once a class has a grade.</p>
                  )}
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2 sm:ml-auto sm:min-w-[340px]">
                <Stat label="GPA" value={gpa != null ? gpa.toFixed(2) : "–"} hint="Unweighted" />
                <Stat label="Graded" value={`${scored.length}/${active.length}`} hint="Classes" />
                <Stat label="This week" value={String(backThisWeek)} hint={backThisWeek === 1 ? "Grade back" : "Grades back"} />
              </dl>
            </section>
          </StaggerItem>

          {/* AI: where every class is heading, one read for the whole term. */}
          {active.length > 0 && (
            <StaggerItem>
              <AiGradesOverview courses={active} onOpen={(id) => router.push(`/courses/${id}?tab=grades`)} />
            </StaggerItem>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* Every class in one list, always in the same place. Tap to see its grades. */}
            <StaggerItem>
              <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
                <header className="flex items-baseline justify-between px-5 pb-2 pt-4">
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-foreground">Classes</h2>
                  <span className="text-[12px] text-foreground-subtle">Tap a class to see every grade</span>
                </header>
                <ul className="divide-y divide-border/70">
                  {ordered.map((c) => {
                    const graded = gradedIn(c.id);
                    const score = c.currentScore;
                    const grade = c.currentGrade ?? letterFromScore(score ?? null);
                    const color = gradeColor(score ?? null);
                    const open = expanded.has(c.id);
                    const latest = graded.find((a) => pct(a) != null);
                    const waiting = !hasGrades(c);
                    const toggle = () =>
                      setExpanded((cur) => {
                        const next = new Set(cur);
                        if (next.has(c.id)) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      });
                    return (
                      <li key={c.id}>
                        {waiting ? (
                          <Link href={`/courses/${c.id}`} className="flex min-h-[68px] items-center gap-3.5 px-5 py-3 transition-colors hover:bg-overlay-hover">
                            <span aria-hidden className="size-2 shrink-0 rounded-full opacity-60" style={{ background: c.color }} />
                            <span className="min-w-0 flex-1">
                              <span className="block break-words text-[15px] font-semibold text-foreground">{c.courseCode ?? c.name}</span>
                              <span className="block text-[13px] text-foreground-subtle">No grades posted yet</span>
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                          </Link>
                        ) : (
                          <>
                            <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-[68px] w-full items-center gap-3.5 px-5 py-3 text-left transition-colors hover:bg-overlay-hover">
                              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-[15px] font-semibold text-foreground">{c.courseCode ?? c.name}</span>
                                <span className="block break-words text-[13px] text-foreground-muted">
                                  {latest ? <>Latest: {latest.name} <span className={cn("font-semibold tabular-nums", calmInk(pct(latest)))} style={{ color: gradeColor(pct(latest)) }}>{Math.round(pct(latest)!)}%</span></> : `${graded.length} graded`}
                                </span>
                              </span>
                              {grade || score != null ? (
                                <span className="flex shrink-0 flex-col items-end">
                                  <span className={cn("text-[24px] font-bold leading-none tracking-[-0.02em] tabular-nums", calmInk(score ?? null))} style={{ color }}>{grade ?? `${Math.round(score!)}%`}</span>
                                  {score != null && grade && <span className="mt-1 text-[12px] font-medium tabular-nums text-foreground-subtle">{score.toFixed(1)}%</span>}
                                </span>
                              ) : (
                                <span className="shrink-0 text-[13px] text-foreground-subtle">No average yet</span>
                              )}
                              <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", open && "rotate-180")} />
                            </button>
                            <AnimatePresence initial={false}>
                              {open && (
                                <motion.div
                                  {...EXPAND}
                                  className="overflow-hidden"
                                >
                                  <div className="mx-3 mb-3 rounded-[16px] bg-overlay-hover/60 p-1.5">
                                    <GradeOutlook courseId={c.id} currentScore={score ?? null} assignments={assignments.filter((a) => a.courseId === c.id)} rubricPct={() => null} />
                                    {score != null && (
                                      <div className="px-3 pb-2 pt-2.5">
                                        <div className="h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                                          <motion.div className="h-full origin-left rounded-full" style={{ background: color }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, score / 100) }} transition={{ duration: 0.7, ease: EASE }} />
                                        </div>
                                      </div>
                                    )}
                                    <ul>
                                      {graded.map((a) => (
                                        <GradeRow key={a.id} a={a} rubricPoints={rubricOnly(a) ? (subs?.byAssignment[a.id]?.rubricPoints ?? null) : null} />
                                      ))}
                                    </ul>
                                    <div className="flex flex-wrap gap-2 px-2 pb-1.5 pt-2">
                                      <button type="button" onClick={() => setWhatIf(c.id)} className="glass-control inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground">
                                        Try a what-if
                                      </button>
                                      <Link href={`/courses/${c.id}`} className="inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                                        Open class
                                      </Link>
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            </StaggerItem>

            {/* What just came back, across every class. */}
            <StaggerItem>
              <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
                <header className="px-5 pb-2 pt-4">
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-foreground">Recently graded</h2>
                </header>
                {recent.length === 0 ? (
                  <p className="px-5 pb-5 text-[14px] text-foreground-muted">Nothing graded yet. New grades show up here first.</p>
                ) : (
                  <ul className="px-2 pb-2">
                    {recent.map((a) => {
                      const p = pct(a)!;
                      const course = active.find((c) => c.id === a.courseId);
                      return (
                        <li key={a.id}>
                          <button type="button" onClick={() => openAssignmentWindow(a.id)} className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover">
                            <span className="size-2.5 shrink-0 rounded-full" style={{ background: course?.color }} />
                            <span className="min-w-0 flex-1">
                              <span className="block break-words text-[14px] font-medium text-foreground">{a.name}</span>
                              <span className="block text-[12px] text-foreground-muted">
                                {course?.courseCode ?? course?.name} · {shortDate(a.submittedAt ?? a.dueAt)}
                              </span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end">
                              <span className={cn("rounded-full px-2 py-0.5 text-[13px] font-bold tabular-nums", p >= 80 && "!bg-transparent !px-0 !text-foreground")} style={{ color: gradeColor(p), background: `color-mix(in srgb, ${gradeColor(p)} 14%, transparent)` }}>
                                {Math.round(p)}%
                              </span>
                              <span className="mt-0.5 text-[11px] tabular-nums text-foreground-subtle">{a.score}/{a.pointsPossible}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </StaggerItem>
          </div>
        </StaggerGroup>
      )}
      {(() => {
        const c = whatIfCourse;
        return c ? <WhatIfDialog key={c.id} courseId={c.id} name={c.courseCode ?? c.name} color={c.color} open={!!whatIf} onOpenChange={(v) => !v && setWhatIf(null)} /> : null;
      })()}
    </div>
  );
}

/** The overall average as a ring that fills up, like Activity rings. */
function ScoreRing({ score }: { score: number | null }) {
  const r = 42;
  const len = 2 * Math.PI * r;
  const color = gradeColor(score);
  return (
    <div className="relative size-[104px] shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="9" />
        {score != null && (
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={len}
            initial={{ strokeDashoffset: len }}
            animate={{ strokeDashoffset: len * (1 - Math.min(1, score / 100)) }}
            transition={{ duration: 1, ease: EASE, delay: 0.1 }}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[20px] font-bold tabular-nums tracking-[-0.02em] text-foreground">
        {score != null ? <><AnimatedNumber value={Math.round(score)} />%</> : <GraduationCap className="size-7 text-foreground-subtle" />}
      </span>
    </div>
  );
}

/** Grades that are fine read in ink; color stays only on the ones that
 * need attention (under 80%). */
const calmInk = (score: number | null | undefined) => (score != null && score >= 80 ? "!text-foreground" : "");

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="py-1 pl-4 shadow-[inset_1px_0_0_var(--hairline)]">
      <dt className="text-[12px] font-semibold text-foreground-subtle">{label}</dt>
      <dd className="mt-1 text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums text-foreground">{value}</dd>
      <dd className="mt-1 text-[11px] text-foreground-subtle">{hint}</dd>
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
        <span className="min-w-0 flex-1 break-words text-[14px] text-foreground">{a.name}</span>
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
