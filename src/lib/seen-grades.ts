"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { AssignmentDTO } from "@/lib/types";

/*
 * New grades, for Today's "from teachers" chip and the "Graded" badge on a
 * row. Canvas doesn't say when a grade was posted, so this browser keeps the
 * score it last saw per assignment. The first time it runs, every grade that
 * already exists counts as seen (only grades from now on are "new"). Opening
 * the assignment marks its grade seen.
 */
const KEY = "docket-seen-grades";
type Seen = Record<string, string>;
const listeners = new Set<() => void>();
let cache: { raw: string | null; seen: Seen | null } = { raw: null, seen: null };

function read(): Seen | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === cache.raw) return cache.seen;
    cache = { raw, seen: raw ? (JSON.parse(raw) as Seen) : null };
    return cache.seen;
  } catch {
    return null;
  }
}
function write(seen: Seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {}
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
};

const gradeOf = (a: AssignmentDTO) => (a.score != null ? String(a.score) : a.grade ?? null);

/** "9/10", "A-", "Complete": how the badge says the grade. */
export function gradeLabel(a: AssignmentDTO) {
  if (a.score != null && a.pointsPossible) return `${+a.score.toFixed(2)}/${a.pointsPossible}`;
  return a.grade ?? (a.score != null ? String(+a.score.toFixed(2)) : "");
}

export function markGradeSeen(a: Pick<AssignmentDTO, "id" | "score" | "grade">) {
  const g = a.score != null ? String(a.score) : a.grade ?? null;
  const seen = read();
  if (!g || !seen || seen[a.id] === g) return;
  write({ ...seen, [a.id]: g });
}

/** Assignments whose grade is new to this browser. Empty during the server
 * render and hydration (nothing in this browser is known there yet). */
export function useNewGrades(assignments: AssignmentDTO[]): AssignmentDTO[] {
  const seen = useSyncExternalStore(subscribe, read, () => null);
  // Only recent work: a class added later shouldn't arrive as 40 "new" grades.
  const [since] = useState(() => Date.now() - 45 * 86_400_000);
  return useMemo(() => {
    if (typeof window === "undefined") return [];
    if (!seen) {
      // First run: what's graded now is old news.
      const all: Seen = {};
      for (const a of assignments) {
        const g = gradeOf(a);
        if (g) all[a.id] = g;
      }
      if (assignments.length) queueMicrotask(() => write(all));
      return [];
    }
    return assignments.filter((a) => {
      const g = gradeOf(a);
      return !!g && seen[a.id] !== g && (!a.dueAt || Date.parse(a.dueAt) >= since);
    });
  }, [assignments, seen, since]);
}
