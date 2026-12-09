"use client";

import { DateTime } from "luxon";
import { CalendarClock, Clock, Download, FileText, Lock, Repeat, Users } from "@/components/icons";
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

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-overlay-hover text-foreground-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-foreground-subtle">{label}</p>
        <div className="text-[14px] leading-snug text-foreground">{children}</div>
      </div>
    </div>
  );
}

export function AssignmentFacts({ live, latePolicy, timezone, description }: { live: LiveAssignment | undefined; latePolicy: LatePolicy | undefined; timezone: string; description: string | null | undefined }) {
  const files = filesInDescription(description);
  const fmt = (iso: string) => DateTime.fromISO(iso).setZone(timezone).toFormat("ccc, LLL d 'at' h:mm a");
  const now = DateTime.now();
  const rows: React.ReactNode[] = [];

  if (live) {
    const unlock = live.unlock_at ? DateTime.fromISO(live.unlock_at) : null;
    const lock = live.lock_at ? DateTime.fromISO(live.lock_at) : null;
    if (unlock && unlock > now) {
      rows.push(
        <Row key="open" icon={<Lock className="size-3.5" />} label="Opens">
          {fmt(live.unlock_at!)} <span className="text-foreground-subtle">· {unlock.toRelative()}</span>
        </Row>
      );
    }
    if (lock) {
      rows.push(
        <Row key="close" icon={<CalendarClock className="size-3.5" />} label={lock > now ? "Closes" : "Closed"}>
          {fmt(live.lock_at!)} <span className="text-foreground-subtle">· {lock.toRelative()}</span>
        </Row>
      );
    }
    const used = live.submission?.attempt ?? 0;
    const allowed = live.allowed_attempts;
    if (allowed && allowed > 0) {
      rows.push(
        <Row key="attempts" icon={<Repeat className="size-3.5" />} label="Attempts">
          {used} of {allowed} used{allowed - used > 0 ? ` · ${allowed - used} left` : " · none left"}
        </Row>
      );
    }
    if (live.allowed_extensions?.length) {
      rows.push(
        <Row key="types" icon={<FileText className="size-3.5" />} label="File types">
          <span className="flex flex-wrap gap-1 pt-0.5">
            {live.allowed_extensions.map((x) => (
              <span key={x} className="rounded-full bg-overlay-hover px-2 py-px text-[12px] font-medium uppercase text-foreground-muted">
                {x.replace(/^\./, "")}
              </span>
            ))}
          </span>
        </Row>
      );
    }
    if (live.group_category_id) {
      rows.push(
        <Row key="group" icon={<Users className="size-3.5" />} label="Group work">
          This is a group assignment. One submission counts for your whole group.
        </Row>
      );
    }
    if (live.peer_reviews) {
      rows.push(
        <Row key="peer" icon={<Users className="size-3.5" />} label="Peer review">
          Classmates review each other&apos;s work on this one.
        </Row>
      );
    }
    const s = live.submission;
    if (s?.late && s.points_deducted) {
      rows.push(
        <Row key="penalty" icon={<Clock className="size-3.5" />} label="Late penalty">
          <span className="font-semibold text-danger">−{s.points_deducted} points</span> for turning it in late.
        </Row>
      );
    }
  }
  if (latePolicy?.late_submission_deduction_enabled && latePolicy.late_submission_deduction) {
    const per = latePolicy.late_submission_interval === "hour" ? "hour" : "day";
    rows.push(
      <Row key="policy" icon={<Clock className="size-3.5" />} label="Late policy">
        Late work loses {latePolicy.late_submission_deduction}% each {per}
        {latePolicy.late_submission_minimum_percent_enabled ? `, down to ${latePolicy.late_submission_minimum_percent}% at the lowest` : ""}.
      </Row>
    );
  }

  if (!rows.length && !files.length) return null;
  return (
    <section className="glass-control rounded-[var(--radius-xl)] px-4 py-2.5">
      <p className="pt-1.5 text-[14px] font-semibold tracking-tight text-foreground">Details</p>
      <div className="divide-y divide-border">{rows}</div>
      {files.length > 0 && (
        <div className="pb-2 pt-2.5">
          <p className="pb-1.5 text-[12px] font-semibold text-foreground-subtle">Files in the instructions</p>
          <ul className="flex flex-col gap-1">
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
    </section>
  );
}
