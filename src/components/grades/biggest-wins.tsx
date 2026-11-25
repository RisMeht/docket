"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { TrendingUp } from "@/components/icons";
import { fetcher, type AssignmentDTO, type CourseDTO } from "@/lib/types";
import { itemSwing, type GradeGroup } from "@/lib/grades";
import { openAssignment } from "@/lib/open-item";
import { cn } from "@/lib/utils";

type Model = { weighted: boolean; groups: GradeGroup[] };

/** Missing work, and work due in the next two weeks, that still counts. */
function candidates(assignments: AssignmentDTO[], now: number) {
  const soon = now + 14 * 86_400_000;
  return assignments.filter(
    (a) =>
      a.score == null &&
      !a.excused &&
      (a.pointsPossible ?? 0) > 0 &&
      a.status !== "completed" &&
      a.status !== "excused" &&
      (a.status === "missing" || (a.dueAt != null && new Date(a.dueAt).getTime() <= soon)),
  );
}

/**
 * "What raises my grade most": missing and upcoming work ranked by how much
 * of the class grade each one controls (full marks vs a zero), from the
 * class's real categories and weights. Nothing like it in Canvas.
 */
export function BiggestWins({ courses, assignments, single = false, model }: { courses: CourseDTO[]; assignments: AssignmentDTO[]; single?: boolean; model?: Model }) {
  const [now] = useState(() => Date.now());
  const pool = useMemo(() => candidates(assignments, now), [assignments, now]);
  // Only the classes that have something to win, six at most (each model is
  // a live Canvas read, cached for two minutes).
  const ids = useMemo(() => [...new Set(pool.map((a) => a.courseId))].filter((id) => courses.some((c) => c.id === id)).slice(0, 6), [pool, courses]);
  const { data: fetched } = useSWR(ids.length && !model ? ["grade-models", ...ids] : null, async () => {
    const out = await Promise.all(ids.map((id) => fetcher(`/api/courses/${id}/grade-model`).then((m) => [id, m as Model] as const).catch(() => [id, null] as const)));
    return Object.fromEntries(out) as Record<string, Model | null>;
  }, { revalidateOnFocus: false, dedupingInterval: 120_000 });
  const firstId = courses[0]?.id;
  const data = useMemo(() => (model && firstId ? { [firstId]: model } : fetched), [model, firstId, fetched]);

  const wins = useMemo(() => {
    if (!data) return [];
    return pool
      .flatMap((a) => {
        const m = data[a.courseId];
        if (!m) return [];
        const swing = itemSwing(m.groups, m.weighted, a.canvasId);
        return swing && swing >= 0.3 ? [{ a, swing }] : [];
      })
      .sort((x, y) => y.swing - x.swing)
      .slice(0, single ? 4 : 6);
  }, [data, pool, single]);

  if (!ids.length || (data && !wins.length)) return null;
  return (
    <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
      <header className="flex items-center gap-2 px-5 pb-1 pt-4">
        <TrendingUp className="size-4 text-accent" />
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-foreground">What raises your grade most</h2>
      </header>
      <p className="px-5 text-[13px] text-foreground-muted">How much of the class grade each one is worth, from your teacher&apos;s categories and weights.</p>
      {!data ? (
        <div className="flex flex-col gap-2 p-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-[14px] bg-overlay-hover" />)}
        </div>
      ) : (
        <ul className="flex flex-col p-2">
          {wins.map(({ a, swing }) => {
            const missing = a.status === "missing";
            const when = a.dueAt ? DateTime.fromISO(a.dueAt).toRelativeCalendar() : null;
            return (
              <li key={a.id}>
                <button type="button" onClick={() => openAssignment(a.id)} className="hover-surface flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left">
                  <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: a.course?.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-foreground">{a.name}</span>
                    <span className="block truncate text-[12px] text-foreground-muted">
                      {!single && `${a.course?.courseCode ?? a.course?.name} · `}
                      <span className={cn(missing && "font-semibold text-danger")}>{missing ? "Missing" : when ? `Due ${when}` : "No due date"}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[15px] font-bold tabular-nums text-foreground">{swing >= 10 ? Math.round(swing) : swing.toFixed(1)}%</span>
                    <span className="block text-[11px] text-foreground-subtle">of your grade</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
