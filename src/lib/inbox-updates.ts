/*
 * Canvas updates (grades posted, due dates moved, new work, missing marks)
 * kept out of the way of real messages: grouped by day, and grades from the
 * same class on the same day folded into one entry. Pure, tested.
 */
import { DateTime } from "luxon";
import type { ChangeKind } from "@/lib/canvas/changes";

export type Update = { id: string; kind: ChangeKind; assignmentId: string | null; courseId: string | null; at: string; title: string; detail: string | null; href?: string | null };

export type UpdateEntry =
  | { type: "grades"; key: string; courseId: string | null; at: string; items: Update[] }
  | { type: "single"; key: string; update: Update };

export type UpdateDay = { key: string; label: string; entries: UpdateEntry[] };

/** Same assignment from two sources (the sync's change log and Canvas's
 * activity stream): keep the first, which is the change log. */
export function dedupeUpdates(updates: Update[]): Update[] {
  const seen = new Set<string>();
  return updates.filter((u) => {
    const k = u.assignmentId ? `${u.kind === "regrade" ? "grade" : u.kind}:${u.assignmentId}` : `id:${u.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function dayLabel(d: DateTime, today: DateTime): string {
  const diff = Math.round(today.diff(d, "days").days);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toFormat("cccc");
  return d.toFormat("LLL d");
}

/** Newest day first. Actionable kinds (missing, due, new) stay one per row,
 * grades and regrades from one class on one day become one row. */
export function groupUpdates(updates: Update[], tz: string, now: number): UpdateDay[] {
  const today = DateTime.fromMillis(now).setZone(tz).startOf("day");
  const sorted = [...dedupeUpdates(updates)].sort((a, b) => b.at.localeCompare(a.at));
  const days: UpdateDay[] = [];
  for (const u of sorted) {
    const d = DateTime.fromISO(u.at).setZone(tz).startOf("day");
    const key = d.toISODate() ?? u.at.slice(0, 10);
    let day = days.find((x) => x.key === key);
    if (!day) days.push((day = { key, label: dayLabel(d, today), entries: [] }));
    if (u.kind === "grade" || u.kind === "regrade") {
      const g = day.entries.find((e): e is Extract<UpdateEntry, { type: "grades" }> => e.type === "grades" && e.courseId === u.courseId);
      if (g) g.items.push(u);
      else day.entries.push({ type: "grades", key: `g:${key}:${u.courseId ?? "none"}`, courseId: u.courseId, at: u.at, items: [u] });
    } else day.entries.push({ type: "single", key: u.id, update: u });
  }
  return days;
}

/** Counts for the one-line summary, over the last `days` days. */
export function updateCounts(updates: Update[], now: number, days = 7): Partial<Record<ChangeKind, number>> {
  const since = now - days * 86_400_000;
  const out: Partial<Record<ChangeKind, number>> = {};
  for (const u of dedupeUpdates(updates)) {
    if (new Date(u.at).getTime() < since) continue;
    const k = u.kind === "regrade" ? "grade" : u.kind;
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

const WORDS: Record<ChangeKind, [string, string]> = {
  grade: ["grade back", "grades back"],
  regrade: ["grade changed", "grades changed"],
  missing: ["marked missing", "marked missing"],
  due: ["due date moved", "due dates moved"],
  new: ["new assignment", "new assignments"],
  excused: ["excused", "excused"],
};
const ORDER: ChangeKind[] = ["missing", "grade", "due", "new", "excused"];

/** "3 grades back · 1 due date moved", most important first. */
export function summarizeCounts(counts: Partial<Record<ChangeKind, number>>): string {
  return ORDER.filter((k) => counts[k])
    .map((k) => `${counts[k]} ${WORDS[k][counts[k] === 1 ? 0 : 1]}`)
    .join(" · ");
}
