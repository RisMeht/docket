"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { useAssignments, useCourses, useTasks } from "@/lib/hooks";
import { usePlan } from "@/lib/plan";
import { guessMinutes, type WorkItem } from "@/lib/planner";

/** Everything still to do, as planner items (see lib/planner.ts). */
export function useWorkItems() {
  const { assignments, timezone } = useAssignments({ excludeHidden: true });
  const { tasks } = useTasks();
  const { courses } = useCourses();
  const { items: plan } = usePlan();
  const tz = timezone ?? "America/New_York";
  const today = DateTime.now().setZone(tz).toISODate()!;
  const items = useMemo(() => {
    const day = (iso: string | null) => (iso ? DateTime.fromISO(iso, { zone: "utc" }).setZone(tz).toISODate() : null);
    const taskPlan = new Map(plan.filter((p) => p.kind === "task").map((p) => [p.id, p.plannedFor]));
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const out: WorkItem[] = [];
    for (const a of assignments) {
      if (a.status === "completed" || a.status === "excused") continue;
      out.push({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: a.course?.courseCode ?? a.course?.name ?? null,
        courseId: a.courseId,
        color: a.course?.color ?? null,
        due: day(a.dueAt),
        planned: a.plannedFor ?? null,
        minutes: a.estimateMinutes ?? guessMinutes(a.pointsPossible),
        estimated: a.estimateMinutes != null,
        priority: a.priority ?? null,
      });
    }
    for (const t of tasks) {
      if (t.completed) continue;
      const c = t.courseId ? courseById.get(t.courseId) : null;
      out.push({
        kind: "task",
        id: t.id,
        title: t.title,
        course: c ? (c.courseCode ?? c.name) : null,
        courseId: t.courseId ?? null,
        color: c?.color ?? null,
        due: day(t.dueAt),
        planned: taskPlan.get(t.id) ?? null,
        minutes: t.estimateMinutes ?? 25,
        estimated: t.estimateMinutes != null,
        priority: t.priority,
      });
    }
    return out;
  }, [assignments, tasks, courses, plan, tz]);
  return { items, today, timezone: tz };
}
