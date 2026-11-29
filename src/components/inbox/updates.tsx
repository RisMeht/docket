"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AlertTriangle, CalendarClock, Check, ChevronRight, GraduationCap, ListPlus, RefreshCw } from "@/components/icons";
import { useGradedFeedback } from "@/components/activity/activity-list";
import { useAssignments } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import type { ChangeKind } from "@/lib/canvas/changes";
import { groupUpdates, summarizeCounts, updateCounts, type Update } from "@/lib/inbox-updates";
import { friendlyCourseName } from "@/lib/course-name";
import { openAssignment } from "@/lib/open-item";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Change = { id: string; kind: ChangeKind; assignmentId: string; title: string; body: string | null; at: string };

const ICON: Record<ChangeKind, typeof Check> = { grade: GraduationCap, regrade: RefreshCw, new: ListPlus, due: CalendarClock, excused: Check, missing: AlertTriangle };
const TINT: Record<ChangeKind, string> = { grade: "text-success", regrade: "text-accent", new: "text-accent", due: "text-warning", excused: "text-success", missing: "text-danger" };
const SEEN_KEY = "docket-updates-seen";

// When the student last opened Updates, shared across tabs (local only).
const seenStore = {
  get: () => { try { return Number(localStorage.getItem(SEEN_KEY) ?? 0); } catch { return 0; } },
  set: (v: number) => { try { localStorage.setItem(SEEN_KEY, String(v)); window.dispatchEvent(new Event("docket-updates-seen")); } catch {} },
  sub: (cb: () => void) => { window.addEventListener("docket-updates-seen", cb); window.addEventListener("storage", cb); return () => { window.removeEventListener("docket-updates-seen", cb); window.removeEventListener("storage", cb); }; },
};
export const markUpdatesSeen = () => seenStore.set(Date.now());

/**
 * Everything Canvas changed (grades back, due dates moved, new work, missing
 * marks) from the sync's change log plus, with a token, Canvas's own
 * activity stream. Kept apart from messages so teachers' words stand out.
 */
export function useCanvasUpdates(streamEnabled: boolean, courseId?: string) {
  const { data } = useSWR<{ changes: Change[] }>("/api/canvas/changes", fetcher, { revalidateOnFocus: false, dedupingInterval: 120_000 });
  const graded = useGradedFeedback(streamEnabled);
  const { assignments } = useAssignments();
  const seen = useSyncExternalStore(seenStore.sub, seenStore.get, () => Number.MAX_SAFE_INTEGER);
  const [now] = useState(() => Date.now());
  return useMemo(() => {
    const byId = new Map(assignments.map((a) => [a.id, a]));
    const updates: Update[] = [
      ...(data?.changes ?? []).map((c): Update => {
        const a = byId.get(c.assignmentId);
        return { id: c.id, kind: c.kind, assignmentId: c.assignmentId, courseId: a?.courseId ?? null, at: c.at, title: a?.name ?? c.body ?? c.title, detail: c.body };
      }),
      ...graded.map((g): Update => ({ id: g.key, kind: "grade", assignmentId: g.assignmentId, courseId: g.courseId, at: g.at, title: g.title, detail: g.detail, href: g.htmlUrl })),
    ].filter((u) => !courseId || u.courseId === courseId);
    const counts = updateCounts(updates, now);
    const fresh = updates.filter((u) => new Date(u.at).getTime() > seen).length;
    return { updates, counts, summary: summarizeCounts(counts), fresh, now };
  }, [data, graded, assignments, courseId, seen, now]);
}

/** The one line in All that stands in for every Canvas update. */
export function UpdatesDigestRow({ summary, fresh, onOpen }: { summary: string; fresh: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="hover-surface mb-1 flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-3 text-left">
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-overlay-hover">
        <GraduationCap className="size-[18px] text-accent" weight="duotone" />
        {fresh > 0 && <span aria-label="New" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-[var(--surface)] bg-accent" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[14px] text-foreground", fresh ? "font-semibold" : "font-medium")}>Canvas updates</span>
        <span className="block truncate text-[13px] text-foreground-muted">{summary || "Grades and changes from your classes"}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
    </button>
  );
}

const pctOf = (score: number | null, points: number | null) => (score != null && points ? Math.round((score / points) * 100) : null);
const tone = (p: number) => (p >= 90 ? "var(--success)" : p >= 80 ? "var(--accent)" : p >= 70 ? "var(--warning)" : "var(--danger)");

/** The Updates view: by day, a class's grades folded into one card. */
export function UpdatesList({ updates, tz, now }: { updates: Update[]; tz: string; now: number }) {
  const { assignments } = useAssignments();
  const byId = useMemo(() => new Map(assignments.map((a) => [a.id, a])), [assignments]);
  const days = useMemo(() => groupUpdates(updates, tz, now), [updates, tz, now]);
  if (!days.length) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <Check className="size-6 text-success" />
        <p className="text-[14px] font-semibold text-foreground">No Canvas updates in the last two weeks</p>
        <p className="max-w-[28ch] text-[13px] text-foreground-muted">New grades, moved due dates and new work show up here.</p>
      </div>
    );
  }
  const open = (u: Update) => {
    if (u.assignmentId && byId.has(u.assignmentId)) openAssignment(u.assignmentId);
    else if (u.href) window.open(u.href, "_blank", "noopener,noreferrer");
  };
  return (
    <div className="flex flex-col gap-1 pb-2">
      {days.map((d, di) => (
        <motion.section key={d.key} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: Math.min(di, 4) * 0.04, ease: CALM_EASE }}>
          <h3 className="px-3 pb-1 pt-3 text-[12px] font-semibold text-foreground-subtle">{d.label}</h3>
          <div className="flex flex-col gap-1">
            {d.entries.map((e) => {
              if (e.type === "single") {
                const u = e.update;
                const Icon = ICON[u.kind];
                const a = u.assignmentId ? byId.get(u.assignmentId) : undefined;
                return (
                  <button key={e.key} type="button" onClick={() => open(u)} className="hover-surface flex w-full items-start gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left">
                    <Icon className={cn("mt-0.5 size-4 shrink-0", TINT[u.kind])} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-foreground">{u.title}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">
                        {a?.course && <>{friendlyCourseName(a.course.courseCode, a.course.name)} · </>}
                        {u.kind === "missing" ? "Marked missing" : u.kind === "due" ? `Now due ${a?.dueAt ? DateTime.fromISO(a.dueAt).setZone(tz).toFormat("ccc, LLL d") : "on a new day"}` : u.kind === "new" ? "New assignment" : u.kind === "excused" ? "Excused, won't count against you" : u.detail}
                      </span>
                    </span>
                  </button>
                );
              }
              const first = e.items[0].assignmentId ? byId.get(e.items[0].assignmentId) : undefined;
              const course = first?.course;
              return (
                <div key={e.key} className="rounded-[var(--radius-md)] bg-overlay-hover/50 px-1 py-1">
                  <p className="flex items-center gap-2 px-2.5 pb-0.5 pt-1.5 text-[12px] font-semibold text-foreground-muted">
                    <span aria-hidden className="size-1.5 rounded-full" style={{ background: course?.color ?? "var(--foreground-subtle)" }} />
                    <span className="min-w-0 truncate">{course ? friendlyCourseName(course.courseCode, course.name) : "Your classes"}</span>
                    <span className="font-medium text-foreground-subtle">· {e.items.length === 1 ? "1 grade back" : `${e.items.length} grades back`}</span>
                  </p>
                  {e.items.map((u) => {
                    const a = u.assignmentId ? byId.get(u.assignmentId) : undefined;
                    const p = a ? pctOf(a.score, a.pointsPossible) : null;
                    return (
                      <button key={u.id} type="button" onClick={() => open(u)} className="hover-surface flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left">
                        <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{a?.name ?? u.title}</span>
                        {u.kind === "regrade" && <span className="shrink-0 text-[11px] font-semibold text-accent">Changed</span>}
                        <span className="shrink-0 text-[13px] font-semibold tabular-nums" style={p != null && p < 80 ? { color: tone(p) } : undefined}>
                          {p != null ? `${p}%` : a?.grade ?? (a?.score != null ? a.score : "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </motion.section>
      ))}
    </div>
  );
}

const PANE: { k: ChangeKind; label: [string, string] }[] = [
  { k: "grade", label: ["grade back", "grades back"] },
  { k: "missing", label: ["marked missing", "marked missing"] },
  { k: "due", label: ["due date moved", "due dates moved"] },
  { k: "new", label: ["new assignment", "new assignments"] },
];

/** The reading pane while Updates is open: the week at a glance. */
export function UpdatesPane({ counts }: { counts: Partial<Record<ChangeKind, number>> }) {
  const tiles = PANE.filter((t) => counts[t.k]);
  return (
    <div className="flex max-w-md flex-col items-center px-6 text-center">
      <GraduationCap className="size-7 text-accent" weight="duotone" />
      <p className="mt-2 text-[17px] font-semibold tracking-[-0.01em] text-foreground">This week on Canvas</p>
      <p className="mt-1 max-w-[34ch] text-[13px] text-foreground-muted">Grades and changes stay here, so messages from your teachers are easy to find.</p>
      {tiles.length > 0 && (
        <div className="mt-5 grid w-full grid-cols-2 gap-2">
          {tiles.map((t) => (
            <div key={t.k} className="rounded-[16px] bg-overlay-hover px-4 py-3 text-left">
              <p className={cn("text-[24px] font-semibold leading-none tabular-nums tracking-[-0.02em]", t.k === "missing" ? "text-danger" : "text-foreground")}>{counts[t.k]}</p>
              <p className="mt-1 text-[12px] text-foreground-muted">{t.label[counts[t.k] === 1 ? 0 : 1]}</p>
            </div>
          ))}
        </div>
      )}
      <Link href="/grades" className="glass-control mt-5 inline-flex h-9 items-center gap-1 rounded-full px-4 text-[13px] font-semibold text-foreground">
        Open Grades <ChevronRight className="size-3.5" />
      </Link>
    </div>
  );
}
