"use client";
import { EstimateNote, useGradeEstimates } from "@/components/grades/ai-grade-estimate";
import { friendlyCourseName } from "@/lib/course-name";
import { CALM_EASE, EXPAND } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { WhatIfDialog } from "@/components/grades/what-if-dialog";
import { PastClasses } from "@/components/grades/past-classes";
import { GradeOutlook, PredictionNote } from "@/components/grades/grade-outlook";
import { AiGradesOverview } from "@/components/grades/ai-grades-overview";
import { useRouter } from "next/navigation";
import { ClassesSwitch } from "@/components/course/classes-switch";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { gpaPoints } from "@/lib/grades";
import { useMemo, useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { ConnectCanvasButton } from "@/components/canvas/canvas-connect-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronRight, GraduationCap } from "@/components/icons";
import { useCourses, useAssignments, useAllSubmissions } from "@/lib/hooks";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { PageHeading } from "@/components/page-heading";
import { useLastDefined } from "@/lib/use-last-defined";
import type { AssignmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GoalNote } from "@/components/grades/grade-goal";
import { BiggestWins } from "@/components/grades/biggest-wins";
import { GradeInsights } from "@/components/grades/grade-insights";
import { classStanding, gradeInsights, letterFor, recentTrend, standingSource, type GradeInput, type Standing } from "@/lib/grade-insights";
import { useMe } from "@/lib/hooks";
import type { GradeGroup } from "@/lib/grades";
import { canUseCanvasApi } from "@/lib/canvas/source";

const EASE = CALM_EASE;

const letterFromScore = (score: number | null): string | null => (score == null ? null : letterFor(score));

type Model = { weighted: boolean; groups: GradeGroup[] };

/** An assignment as the grade maths sees it. */
const toInput = (a: AssignmentDTO): GradeInput => ({
  id: a.canvasId,
  name: a.name,
  pointsPossible: a.pointsPossible,
  score: a.score,
  grade: a.grade,
  excused: a.excused,
  at: a.submittedAt ?? a.dueAt,
  missing: a.status === "missing" || a.status === "overdue",
});

function gradeColor(score: number | null): string {
  if (score == null) return "var(--foreground-subtle)";
  if (score >= 90) return "var(--success)";
  if (score >= 80) return "var(--accent)";
  if (score >= 70) return "var(--warning)";
  return "var(--danger)";
}

const pct = (a: AssignmentDTO) => (a.score != null && a.pointsPossible ? (a.score / a.pointsPossible) * 100 : null);

/** `aiOn`: the server knows whether AI is set up, so the AI card is either
 * there from the first frame or never (it used to appear, then vanish). */
export default function GradesPage({ aiOn = true }: { aiOn?: boolean }) {
  const router = useRouter();
  const { courses, loaded, error: coursesError } = useCourses();
  const courseIds = useMemo(() => courses.filter((c) => c.isActive && !c.archived).map((c) => c.id), [courses]);
  const estimates = useGradeEstimates(courseIds);
  // Same on server and first client render (see useCourses), so no hydration mismatch.
  const isLoading = !loaded && !coursesError;
  const { assignments } = useAssignments();
  const { data: subs } = useAllSubmissions();
  const { data: me } = useMe();
  const tokenConnection = !!me?.canvasConnection && canUseCanvasApi(me.canvasConnection.connectionSource);
  // Classes where Canvas hides the total: read the teacher's categories and
  // weights (token connections only) so Docket's number matches Canvas's maths.
  const hiddenIds = useMemo(() => courses.filter((c) => c.isActive && !c.archived && c.currentScore == null).map((c) => c.id).slice(0, 10), [courses]);
  const { data: models } = useSWR(tokenConnection && hiddenIds.length ? ["grade-models", ...hiddenIds] : null, async () => {
    const out = await Promise.all(hiddenIds.map((id) => fetcher(`/api/courses/${id}/grade-model`).then((m) => [id, m as Model] as const).catch(() => [id, null] as const)));
    return Object.fromEntries(out) as Record<string, Model | null>;
  }, { revalidateOnFocus: false, dedupingInterval: 300_000 });
  const inputsByCourse = useMemo(() => {
    const m = new Map<string, GradeInput[]>();
    for (const a of assignments) {
      const list = m.get(a.courseId) ?? [];
      list.push(toInput(a));
      m.set(a.courseId, list);
    }
    return m;
  }, [assignments]);
  const standings = useMemo(() => {
    const out: Record<string, Standing> = {};
    for (const c of courses) out[c.id] = classStanding({ currentScore: c.currentScore, currentGrade: c.currentGrade, items: inputsByCourse.get(c.id) ?? [], model: models?.[c.id] ?? null });
    return out;
  }, [courses, inputsByCourse, models]);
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
        <ConnectCanvasButton className="glass-tint mt-1 flex h-9 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground" />
      </div>
    );
  }

  // Every class with a number, from Canvas or worked out by Docket.
  const pctOf = (id: string) => { const s = standings[id]; return s?.kind === "percent" ? s.pct : null; };
  const scored = active.filter((c) => pctOf(c.id) != null);
  const docketMade = scored.filter((c) => standings[c.id]?.kind === "percent" && (standings[c.id] as Extract<Standing, { kind: "percent" }>).source !== "canvas").length;
  const gpa = scored.length ? scored.reduce((n, c) => n + gpaPoints(pctOf(c.id) ?? 0), 0) / scored.length : null;
  const average = scored.length ? scored.reduce((s, c) => s + (pctOf(c.id) ?? 0), 0) / scored.length : null;
  const lowest = scored.length > 1 ? [...scored].sort((a, b) => (pctOf(a.id) ?? 0) - (pctOf(b.id) ?? 0))[0] : null;
  const lowestPct = lowest ? pctOf(lowest.id) : null;
  const insights = gradeInsights(active.map((c) => ({ id: c.id, name: friendlyCourseName(c.courseCode, c.name), standing: standings[c.id] ?? { kind: "none" }, items: inputsByCourse.get(c.id) ?? [] })));
  const colors = Object.fromEntries(active.map((c) => [c.id, c.color]));

  const gradedIn = (id: string) =>
    assignments
      .filter((a) => a.courseId === id && (a.score != null || a.grade != null || a.excused || rubricOnly(a)))
      .sort((a, b) => (b.submittedAt ?? b.dueAt ?? "").localeCompare(a.submittedAt ?? a.dueAt ?? ""));
  const hasGrades = (c: (typeof active)[number]) => (standings[c.id]?.kind ?? "none") !== "none" || gradedIn(c.id).length > 0;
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

      {/* Switching terms swaps the content in place: the heading and the
          column never move, and the area keeps its height so the page
          doesn't jump while the other view fades in. */}
      <div className="grid min-h-[70dvh] [&>*]:col-start-1 [&>*]:row-start-1">
      <AnimatePresence initial={false}>
      {view === "past" && (
        <motion.div key="past" initial={{ "--lg-fade": 0 }} animate={{ "--lg-fade": 1, transition: { duration: 0.22, ease: EASE } }} exit={{ "--lg-fade": 0, transition: { duration: 0.14 } }} className="lg-fade min-w-0">
          <PastClasses archived={courses.filter((c) => c.archived || !c.isActive)} />
        </motion.div>
      )}

      {view === "now" && (
        <motion.div key="now" initial={{ "--lg-fade": 0 }} animate={{ "--lg-fade": 1, transition: { duration: 0.22, ease: EASE } }} exit={{ "--lg-fade": 0, transition: { duration: 0.14 } }} className="lg-fade min-w-0">
        <StaggerGroup className="mt-4 flex flex-col gap-4">
          {/* The one number that matters, at a glance. */}
          <StaggerItem>
            {/* The term in one band: your overall, GPA, where you're lowest,
                and what came back this week. */}
            <section className="glass grid grid-cols-3 overflow-hidden rounded-[var(--radius-xl)] md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
              <div className="col-span-3 flex items-center gap-4 p-5 md:col-span-1 sm:p-6">
                {average != null ? (
                  <>
                    <span className={cn("lg-stat-value text-[52px] tracking-[-0.04em]", calmInk(average))} style={{ color: gradeColor(average) }}>{letterFromScore(average)}</span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-foreground-muted">Overall</span>
                      <span className="lg-stat-value block text-[20px] text-foreground">{average.toFixed(1)}%</span>
                      <span className="block text-[12px] text-foreground-subtle">Average of {scored.length} class{scored.length === 1 ? "" : "es"}{docketMade ? ` · ${docketMade} worked out by Docket` : ""}</span>
                    </span>
                  </>
                ) : (
                  <p className="text-[15px] leading-snug text-foreground-muted">Your average shows up once a class has a grade.</p>
                )}
              </div>
              <BandStat className="max-md:border-t md:border-l" label="GPA" value={gpa != null ? gpa.toFixed(2) : "–"} hint="Unweighted" />
              {lowest ? (
                <button type="button" onClick={() => router.push(`/courses/${lowest.id}?tab=grades`)} className="flex min-w-0 flex-col justify-center border-l border-[var(--hairline)] p-4 text-left transition-colors hover:bg-overlay-hover max-md:border-t sm:p-6">
                  <span className="t-subhead">Lowest</span>
                  <span className={cn("lg-stat-value mt-1 text-[20px] sm:text-[24px]", (lowestPct ?? 100) < 80 ? "text-danger" : "text-foreground")}>{(lowestPct ?? 0).toFixed(1)}%</span>
                  <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-foreground-subtle">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: lowest.color }} />
                    <span className="truncate">{friendlyCourseName(lowest.courseCode, lowest.name)}</span>
                  </span>
                </button>
              ) : (
                <BandStat className="border-l max-md:border-t" label="Graded" value={`${scored.length}/${active.length}`} hint="Classes" />
              )}
              <BandStat className="border-l max-md:border-t" label="This week" value={String(backThisWeek)} hint={backThisWeek === 1 ? "Grade back" : "Grades back"} />
            </section>
          </StaggerItem>


          {insights.length > 0 && (
            <StaggerItem>
              <GradeInsights insights={insights} colors={colors} />
            </StaggerItem>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* Every class in one list, always in the same place. Tap to see its grades. */}
            <StaggerItem>
              <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
                <header className="flex items-baseline justify-between px-5 pb-2 pt-4">
                  <h2 className="t-title3 text-foreground">Report card</h2>
                  <span className="text-[12px] text-foreground-subtle">Tap a class to see every grade</span>
                </header>
                <ul className="divide-y divide-border/70">
                  {ordered.map((c) => {
                    const graded = gradedIn(c.id);
                    const standing = standings[c.id] ?? { kind: "none" as const };
                    const score = standing.kind === "percent" ? standing.pct : null;
                    const grade = standing.kind === "percent" ? standing.letter : null;
                    const source = standingSource(standing);
                    const trend = recentTrend(inputsByCourse.get(c.id) ?? []);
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
                              <span className="block break-words text-[15px] font-semibold text-foreground">{friendlyCourseName(c.courseCode, c.name)}</span>
                              <span className="block text-[13px] text-foreground-subtle">No grades posted yet</span>
                              <EstimateNote e={estimates[c.id]} />
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                          </Link>
                        ) : (
                          <>
                            <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-[68px] w-full items-center gap-3.5 px-5 py-3 text-left transition-colors hover:bg-overlay-hover">
                              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-[15px] font-semibold text-foreground">{friendlyCourseName(c.courseCode, c.name)}</span>
                                <span className="block break-words text-[13px] text-foreground-muted">
                                  {latest ? <>Latest: {latest.name} <span className={cn("font-semibold tabular-nums", calmInk(pct(latest)))} style={{ color: gradeColor(pct(latest)) }}>{Math.round(pct(latest)!)}%</span></> : standing.kind === "completion" ? `${standing.done} of ${standing.total} complete` : graded.length ? `${graded.length} graded` : "Grade from Canvas"}
                                  <GoalNote courseId={c.id} current={score ?? null} />
                                </span>
                                {source && standing.kind === "percent" && <span className="mt-0.5 block text-[12px] text-foreground-subtle">{source}</span>}
                                {!open && standing.kind === "percent" && <PredictionNote currentScore={score} assignments={assignments.filter((a) => a.courseId === c.id)} now={openedAt} />}
                                {standing.kind !== "percent" && <EstimateNote e={estimates[c.id]} />}
                              </span>
                              {score != null && <GradeScale score={score} color={c.color} />}
                              {score != null ? (
                                <span className="flex w-16 shrink-0 flex-col items-end">
                                  <span className={cn("lg-stat-value text-[24px]", calmInk(score))} style={{ color }}>{grade}</span>
                                  <span className="mt-1 flex items-center gap-1 text-[12px] font-medium tabular-nums text-foreground-subtle">
                                    {trend && Math.abs(trend.delta) >= 2 && (
                                      <span title={`Last 3 grades ${trend.recent}% vs ${trend.before}% before`} className={cn("font-semibold", trend.delta > 0 ? "text-success" : "text-danger")}>{trend.delta > 0 ? "↑" : "↓"}</span>
                                    )}
                                    {score.toFixed(1)}%
                                  </span>
                                </span>
                              ) : standing.kind === "completion" ? (
                                <span className="flex w-16 shrink-0 flex-col items-end">
                                  <span className="text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-foreground">{standing.done}/{standing.total}</span>
                                  <span className="mt-1 text-[12px] font-medium text-foreground-subtle">complete</span>
                                </span>
                              ) : (
                                <span className="max-w-24 shrink-0 text-right text-[12px] leading-tight text-foreground-subtle">{graded.some((a) => rubricOnly(a)) ? "Rubric scores only" : "Not scored in points"}</span>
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
                  <h2 className="t-title3 text-foreground">Recently graded</h2>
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

          {/* AI: where every class is heading, one read for the whole term. */}
          {aiOn && active.length > 0 && (
            <StaggerItem>
              <AiGradesOverview courses={active} onOpen={(id) => router.push(`/courses/${id}?tab=grades`)} />
            </StaggerItem>
          )}

          {/* Last on the page: it needs a live Canvas read per class and may
              find nothing worth showing, so it arrives (or doesn't) without
              moving anything else. */}
          <BiggestWins courses={active} assignments={assignments} />
        </StaggerGroup>
        </motion.div>
      )}
      </AnimatePresence>
      </div>
      {(() => {
        const c = whatIfCourse;
        return c ? <WhatIfDialog key={c.id} courseId={c.id} name={friendlyCourseName(c.courseCode, c.name)} color={c.color} open={!!whatIf} onOpenChange={(v) => !v && setWhatIf(null)} /> : null;
      })()}
    </div>
  );
}


/** Grades that are fine read in ink; color stays only on the ones that
 * need attention (under 80%). */
const calmInk = (score: number | null | undefined) => (score != null && score >= 80 ? "!text-foreground" : "");

/** Where a class sits on one shared scale (60 to 100), with the letter
 * lines marked, so the report card reads at a glance. */
function GradeScale({ score, color }: { score: number; color: string }) {
  const at = (v: number) => `${Math.max(0, Math.min(100, ((v - 60) / 40) * 100))}%`;
  return (
    <span aria-hidden className="relative hidden h-2 w-32 shrink-0 rounded-full bg-overlay-hover-strong sm:block lg:w-40">
      {[70, 80, 90].map((t) => <span key={t} className="absolute inset-y-0 w-px bg-background/80" style={{ left: at(t) }} />)}
      <span className="absolute inset-y-0 left-0 rounded-full opacity-80" style={{ width: at(score), background: color }} />
      <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background" style={{ left: at(score), background: color }} />
    </span>
  );
}

/** One figure in the term band. */
function BandStat({ label, value, hint, className }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col justify-center gap-1 border-[var(--hairline)] p-4 sm:p-6", className)}>
      <span className="t-subhead">{label}</span>
      <span className="lg-stat-value text-[20px] text-foreground sm:text-[24px]">{value}</span>
      <span className="t-footnote text-foreground-subtle">{hint}</span>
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
