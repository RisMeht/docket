"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, GraduationCap } from "lucide-react";
import { DateTime } from "luxon";
import { useCourses, useAssignments } from "@/lib/hooks";
import { AnimatedNumber } from "@/components/motion/animated-number";
import type { AssignmentDTO, CourseDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.32, 0.72, 0, 1] as const;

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
  const { assignments, timezone } = useAssignments();
  const [open, setOpen] = useState<string | null>(null);

  const active = useMemo(() => courses.filter((c) => c.isActive && !c.archived), [courses]);
  const graded = useMemo(() => assignments.filter((a) => a.score != null && !a.excused), [assignments]);
  const byCourse = useMemo(() => {
    const m = new Map<string, AssignmentDTO[]>();
    for (const a of graded) m.set(a.courseId, [...(m.get(a.courseId) ?? []), a]);
    for (const list of m.values()) list.sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
    return m;
  }, [graded]);
  const scored = active.filter((c) => c.currentScore != null);
  const average = scored.length ? scored.reduce((s, c) => s + (c.currentScore ?? 0), 0) / scored.length : null;
  const recent = useMemo(
    () => [...graded].sort((x, y) => (y.submittedAt ?? y.dueAt ?? "").localeCompare(x.submittedAt ?? x.dueAt ?? "")).slice(0, 6),
    [graded]
  );
  // Best first, ungraded classes last.
  const ordered = [...active].sort((a, b) => (b.currentScore ?? -1) - (a.currentScore ?? -1));

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-8 md:pt-9">
        <div className="h-9 w-48 animate-pulse rounded-full bg-overlay-hover" />
        <div className="mt-7 h-80 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      </div>
    );
  }

  if (active.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-24 text-center">
        <GraduationCap className="size-8 text-foreground-subtle" />
        <p className="text-[15px] font-medium text-foreground">No grades yet</p>
        <p className="max-w-sm text-sm text-foreground-subtle">Connect your Canvas account in Settings and sync to pull in your current grades.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 md:px-8 md:pt-9">
      <header>
        <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{active.length} classes</p>
        <h1 className="mt-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.025em] text-foreground sm:text-[36px]">Grades</h1>
        {average != null && (
          <p className="mt-2.5 text-[14.5px] text-foreground-muted">
            Averaging{" "}
            <span className="font-semibold tabular-nums" style={{ color: gradeColor(average) }}>
              {average.toFixed(1)}%
            </span>{" "}
            across {scored.length} graded {scored.length === 1 ? "class" : "classes"}
          </p>
        )}
      </header>

      <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        {/* Every class in one list: a bar for the percentage, the letter
            big on the right. Tap one to see what was graded. */}
        <section className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
          <ul>
            {ordered.map((c, i) => (
              <CourseRow
                key={c.id}
                course={c}
                graded={byCourse.get(c.id) ?? []}
                open={open === c.id}
                onToggle={() => setOpen((cur) => (cur === c.id ? null : c.id))}
                first={i === 0}
                timezone={timezone ?? "America/New_York"}
              />
            ))}
          </ul>
        </section>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
          {average != null && (
            <section className="glass relative flex items-center gap-4 rounded-[var(--radius-lg)] p-5">
              <Ring value={average} />
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-foreground-subtle">Overall</p>
                <p className="text-[26px] font-semibold leading-tight tracking-tight" style={{ color: gradeColor(average) }}>
                  {letterFromScore(average)}
                </p>
                <p className="text-[12.5px] text-foreground-muted">Average of your class grades</p>
              </div>
            </section>
          )}

          {recent.length > 0 && (
            <section className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
              <h2 className="px-4 pb-1.5 pt-3.5 text-[13.5px] font-semibold text-foreground">Recently graded</h2>
              <ul className="pb-1.5">
                {recent.map((a) => {
                  const p = pct(a);
                  return (
                    <li key={a.id}>
                      <Link
                        href={`/grades?assignment=${a.id}`}
                        scroll={false}
                        className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-overlay-hover"
                      >
                        <span className="size-1.5 shrink-0 rounded-full" style={{ background: a.course.color }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-foreground">{a.name}</span>
                          <span className="block truncate text-[12px] text-foreground-subtle">{a.course.courseCode ?? a.course.name}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[13px] font-semibold tabular-nums text-foreground">
                            {a.score}/{a.pointsPossible ?? "—"}
                          </span>
                          {p != null && (
                            <span className="block text-[11.5px] tabular-nums" style={{ color: gradeColor(p) }}>
                              {Math.round(p)}%
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function CourseRow({
  course,
  graded,
  open,
  onToggle,
  first,
  timezone,
}: {
  course: CourseDTO;
  graded: AssignmentDTO[];
  open: boolean;
  onToggle: () => void;
  first: boolean;
  timezone: string;
}) {
  const score = course.currentScore;
  const letter = course.currentGrade ?? letterFromScore(score);
  const color = gradeColor(score);
  return (
    <li className={cn(!first && "border-t border-border")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-overlay-hover"
      >
        <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: course.color }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-foreground">{course.name}</span>
          <span className="mt-2 flex items-center gap-3">
            <span className="h-1.5 max-w-[320px] flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
              <motion.span
                className="block h-full origin-left rounded-full"
                style={{ background: color }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.min(1, (score ?? 0) / 100) }}
                transition={{ duration: 0.8, ease: EASE }}
              />
            </span>
            <span className="shrink-0 text-[12.5px] tabular-nums text-foreground-subtle">
              {score != null ? `${score.toFixed(1)}%` : "No grade yet"}
              {graded.length > 0 && ` · ${graded.length} graded`}
            </span>
          </span>
        </span>
        <span className="w-12 shrink-0 text-right text-[24px] font-semibold tabular-nums tracking-tight" style={{ color }}>
          {letter ?? "—"}
        </span>
        <ChevronRight className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", open && "rotate-90")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.36, ease: EASE }}
            className="overflow-hidden"
          >
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="px-5 pb-4 pl-12">
              {graded.length === 0 ? (
                <p className="py-2 text-[13px] text-foreground-subtle">Nothing graded yet in this class.</p>
              ) : (
                <ul className="overflow-hidden rounded-[14px] border border-border">
                  {graded.slice(0, 12).map((a) => {
                    const p = pct(a);
                    return (
                      <li key={a.id} className="border-b border-border last:border-b-0">
                        <Link href={`/grades?assignment=${a.id}`} scroll={false} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-overlay-hover">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] text-foreground">{a.name}</span>
                            {a.dueAt && <span className="block text-[11.5px] text-foreground-subtle">{DateTime.fromISO(a.dueAt).setZone(timezone).toFormat("LLL d")}</span>}
                          </span>
                          {p != null && (
                            <span className="hidden h-1 w-20 overflow-hidden rounded-full bg-overlay-hover-strong sm:block">
                              <span className="block h-full rounded-full" style={{ width: `${Math.min(100, p)}%`, background: gradeColor(p) }} />
                            </span>
                          )}
                          <span className="w-16 shrink-0 text-right text-[13px] font-semibold tabular-nums text-foreground">
                            {a.pointsPossible != null ? `${a.score}/${a.pointsPossible}` : (a.grade ?? a.score)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** Overall average as a ring that fills on load. */
function Ring({ value }: { value: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="size-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="7" />
        <motion.circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke={gradeColor(value)}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, value / 100)) }}
          transition={{ duration: 1, ease: EASE }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[15px] font-semibold tabular-nums text-foreground">
        <AnimatedNumber value={Math.round(value)} />%
      </span>
    </div>
  );
}
