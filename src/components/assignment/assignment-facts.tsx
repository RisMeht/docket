"use client";

import { DateTime } from "luxon";
import { Clock, Download, FileText, Users } from "@/components/icons";
import { openDocketTarget } from "@/components/docket-viewer";
import { useCanvas } from "@/lib/use-canvas";
import { useMe } from "@/lib/hooks";
import type { AssignmentDTO } from "@/lib/types";
import { canUseCanvasApi } from "@/lib/canvas/source";

export type LiveAssignment = {
  id: number;
  description?: string | null;
  allowed_attempts?: number | null;
  unlock_at?: string | null;
  lock_at?: string | null;
  due_at?: string | null;
  allowed_extensions?: string[] | null;
  group_category_id?: number | null;
  peer_reviews?: boolean;
  quiz_id?: number | null;
  is_quiz_lti_assignment?: boolean;
  is_quiz_assignment?: boolean;
  discussion_topic?: { id: number; title?: string; message?: string | null; require_initial_post?: boolean } | null;
  external_tool_tag_attributes?: { url?: string } | null;
  use_rubric_for_grading?: boolean;
  rubric?: unknown[] | null;
  locked_for_user?: boolean;
  lock_explanation?: string | null;
  submission?: {
    attempt?: number | null;
    late?: boolean;
    seconds_late?: number;
    points_deducted?: number | null;
    workflow_state?: string;
    submitted_at?: string | null;
    missing?: boolean;
  } | null;
};

type LatePolicy = {
  late_submission_deduction_enabled?: boolean;
  late_submission_deduction?: number;
  late_submission_interval?: "day" | "hour";
  late_submission_minimum_percent_enabled?: boolean;
  late_submission_minimum_percent?: number;
  missing_submission_deduction_enabled?: boolean;
  missing_submission_deduction?: number;
};

/** The assignment's live details from Canvas (nothing stored): attempts,
 * when it opens and closes, what it takes, and what the quiz or discussion
 * behind it is. */
export function useLiveAssignment(a: AssignmentDTO, enabled: boolean) {
  const { data: me } = useMe();
  const hasToken = me?.canvasConnection ? canUseCanvasApi(me.canvasConnection.connectionSource) : false;
  const base = enabled && hasToken ? `/courses/${a.course.canvasId}` : null;
  const live = useCanvas<LiveAssignment>(base ? `${base}/assignments/${a.canvasId}` : null, { "include[]": ["submission"] });
  const policy = useCanvas<{ late_policy?: LatePolicy } | LatePolicy>(base ? `${base}/late_policy` : null);
  const latePolicy = policy.data ? ("late_policy" in policy.data ? policy.data.late_policy : (policy.data as LatePolicy)) : undefined;
  return { live: live.data, latePolicy, loading: live.loading || (enabled && !me), error: live.error ?? (live.status && live.status >= 400 ? new Error("Canvas could not provide these details.") : undefined), retry: live.retry };
}

/** File links in the instructions, so a teacher's handouts are one tap. */
export function filesInDescription(html: string | null | undefined): { id: string; name: string }[] {
  if (!html) return [];
  const out = new Map<string, string>();
  const re = /<a\b[^>]*?href="([^"]*\/files\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const name = m[3].replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
    if (!out.has(m[2])) out.set(m[2], name || "File");
  }
  return [...out].map(([id, name]) => ({ id, name })).slice(0, 12);
}

/** The Canvas facts for the assignment window's one Details section.
 * `turnIn` is false when there's nothing to hand in (excused, no
 * submission): then opening/closing times, attempts, file types and late
 * rules don't apply and aren't shown. */
export function AssignmentFacts({ live, latePolicy, timezone, description, turnIn }: { live: LiveAssignment | undefined; latePolicy: LatePolicy | undefined; timezone: string; description: string | null | undefined; turnIn: boolean }) {
  const files = filesInDescription(description);
  const fmt = (iso: string) => DateTime.fromISO(iso).setZone(timezone).toFormat("ccc, LLL d · h:mm a");
  const now = DateTime.now();
  const props: { key: string; label: string; value: React.ReactNode }[] = [];
  const notes: { key: string; icon: React.ReactNode; text: React.ReactNode }[] = [];

  if (live && turnIn) {
    const unlock = live.unlock_at ? DateTime.fromISO(live.unlock_at) : null;
    const lock = live.lock_at ? DateTime.fromISO(live.lock_at) : null;
    if (unlock && unlock > now) props.push({ key: "open", label: "Opens", value: fmt(live.unlock_at!) });
    if (lock) props.push({ key: "close", label: lock > now ? "Closes" : "Closed", value: fmt(live.lock_at!) });
    const used = live.submission?.attempt ?? 0;
    const allowed = live.allowed_attempts;
    if (allowed && allowed > 0) props.push({ key: "attempts", label: "Attempts", value: `${used} of ${allowed} used` });
    if (live.allowed_extensions?.length) {
      props.push({
        key: "types",
        label: "File types",
        value: (
          <span className="flex flex-wrap justify-end gap-1">
            {live.allowed_extensions.map((x) => (
              <span key={x} className="rounded-full bg-overlay-hover px-2 py-px text-[12px] font-medium uppercase text-foreground-muted">
                {x.replace(/^\./, "")}
              </span>
            ))}
          </span>
        ),
      });
    }
    const s = live.submission;
    if (s?.late && s.points_deducted) props.push({ key: "penalty", label: "Late penalty", value: <span className="text-danger">−{s.points_deducted} points</span> });
    if (live.group_category_id) notes.push({ key: "group", icon: <Users className="size-3.5" />, text: "Group assignment: one submission counts for your whole group." });
    if (live.peer_reviews) notes.push({ key: "peer", icon: <Users className="size-3.5" />, text: "Classmates review each other's work on this one." });
  }
  if (turnIn && latePolicy?.late_submission_deduction_enabled && latePolicy.late_submission_deduction) {
    const per = latePolicy.late_submission_interval === "hour" ? "hour" : "day";
    notes.push({
      key: "policy",
      icon: <Clock className="size-3.5" />,
      text: `Late work loses ${latePolicy.late_submission_deduction}% each ${per}${latePolicy.late_submission_minimum_percent_enabled ? `, down to ${latePolicy.late_submission_minimum_percent}% at the lowest` : ""}.`,
    });
  }

  if (!props.length && !notes.length && !files.length) return null;
  return (
    <>
      {props.map((p) => (
        <div key={p.key} className="flex min-h-10 items-center justify-between gap-3 border-t border-border/70 py-1 text-[14px]">
          <span className="shrink-0 text-foreground-subtle">{p.label}</span>
          <span className="min-w-0 text-right font-medium text-foreground">{p.value}</span>
        </div>
      ))}
      {notes.map((n) => (
        <p key={n.key} className="flex items-start gap-2 border-t border-border/70 py-2.5 text-[13px] leading-snug text-foreground-muted">
          <span className="mt-0.5 shrink-0 text-foreground-subtle">{n.icon}</span>
          {n.text}
        </p>
      ))}
      {files.length > 0 && (
        <div className="border-t border-border/70 pb-1 pt-2.5">
          <p className="pb-1.5 text-[13px] text-foreground-subtle">Files in the instructions</p>
          <ul className="-mx-2 flex flex-col gap-0.5">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-1">
                <button onClick={() => openDocketTarget({ kind: "file", fileId: f.id, name: f.name })} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left hover:bg-overlay-hover">
                  <FileText className="size-4 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{f.name}</span>
                </button>
                <a href={`/api/files/${f.id}`} aria-label={`Download ${f.name}`} className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground">
                  <Download className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
