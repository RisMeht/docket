"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { ClipboardCheck, Loader2, Megaphone, MessageSquare, MessagesSquare, Users, FileText } from "@/components/icons";
import { openCanvasLinkInDocket } from "@/components/docket-viewer";
import { openAssignment } from "@/lib/open-item";
import { useAssignments, useCourses } from "@/lib/hooks";
import { useCanvas } from "@/lib/use-canvas";
import { CanvasConnectionNotice } from "@/components/canvas-connection-notice";
import { LoadError } from "@/components/load-error";
import { cn } from "@/lib/utils";

export type ActivityFilter = "all" | "feedback" | "announcements" | "discussions" | "messages" | "reviews";

type StreamItem = {
  id: number;
  type: string;
  title?: string | null;
  message?: string | null;
  created_at: string;
  updated_at?: string;
  course_id?: number | null;
  grade?: string | null;
  score?: number | null;
  html_url?: string | null;
  read_state?: boolean | number;
  assignment?: { id: number; name?: string; points_possible?: number | null } | null;
  assignment_id?: number | null;
  submission_comments?: { comment?: string; author_name?: string; created_at?: string }[];
};

const KIND: Record<string, ActivityFilter> = {
  Submission: "feedback",
  Announcement: "announcements",
  DiscussionTopic: "discussions",
  Conversation: "messages",
  AssessmentRequest: "reviews",
};

const strip = (html?: string | null) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function dayLabel(iso: string, tz: string): string {
  const d = DateTime.fromISO(iso).setZone(tz).startOf("day");
  const today = DateTime.now().setZone(tz).startOf("day");
  const diff = Math.round(today.diff(d, "days").days);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toFormat("cccc");
  return d.toFormat("LLL d");
}

function iconFor(t: string) {
  if (t === "Submission") return ClipboardCheck;
  if (t === "Announcement") return Megaphone;
  if (t === "DiscussionTopic") return MessageSquare;
  if (t === "Conversation") return MessagesSquare;
  if (t === "AssessmentRequest") return Users;
  return FileText;
}

/** What's happened across your classes, newest first, live from Canvas:
 * grades and teacher feedback, announcements, discussions, messages and
 * peer reviews. */
export function ActivityList({ filter, timezone, className }: { filter: ActivityFilter; timezone: string; className?: string }) {
  const { data, loading, error, status, retry } = useCanvas<StreamItem[]>("/users/self/activity_stream", { only_active_courses: "true", per_page: "60" });
  const { assignments } = useAssignments();
  const { courses } = useCourses();
  const byCanvas = useMemo(() => new Map(assignments.map((a) => [a.canvasId, a])), [assignments]);
  const courseByCanvas = useMemo(() => new Map(courses.map((c) => [c.canvasId, c])), [courses]);

  const rows = useMemo(() => {
    const list = (data ?? []).filter((i) => (filter === "all" ? true : KIND[i.type] === filter));
    // Feedback: only grades and comments, not bare "submitted" events.
    return list.filter((i) => i.type !== "Submission" || i.grade != null || i.score != null || (i.submission_comments?.length ?? 0) > 0);
  }, [data, filter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-foreground-muted">
        <Loader2 className="size-4 animate-spin" /> Loading activity
      </div>
    );
  }
  if (status === 409) return <CanvasConnectionNotice description="Keep teacher feedback, grades and class updates together in your activity feed." />;
  if (error) return <LoadError embedded title="Class updates" description="Your updates couldn’t load from Canvas. Try again in a moment." retry={retry} />;
  if (!rows.length) return <p className="px-4 py-10 text-center text-[14px] text-foreground-muted">Nothing here yet.</p>;

  const days = rows.map((i) => dayLabel(i.updated_at ?? i.created_at, timezone));
  return (
    <ul className={cn("flex flex-col gap-px", className)}>
      {rows.map((i, idx) => {
        const day = days[idx];
        const header = idx === 0 || day !== days[idx - 1];
        const aId = String(i.assignment?.id ?? i.assignment_id ?? "");
        const assignment = aId ? byCanvas.get(aId) : undefined;
        const course = i.course_id ? courseByCanvas.get(String(i.course_id)) : undefined;
        const Icon = iconFor(i.type);
        const latest = i.submission_comments?.length ? i.submission_comments[i.submission_comments.length - 1] : null;
        const title = i.type === "Submission" ? (assignment?.name ?? i.assignment?.name ?? i.title ?? "Assignment") : (i.title ?? "Update");
        const points = i.assignment?.points_possible ?? assignment?.pointsPossible ?? null;
        const detail =
          i.type === "Submission"
            ? [i.score != null && points != null ? `Scored ${i.score}/${points}` : i.grade ? `Grade: ${i.grade}` : null, latest?.comment ? `${latest.author_name ?? "Your teacher"}: ${strip(latest.comment)}` : null].filter(Boolean).join(" · ")
            : strip(i.message);
        const open = async () => {
          if (assignment) return openAssignment(assignment.id);
          if (i.html_url && (await openCanvasLinkInDocket(i.html_url))) return;
          if (i.html_url) window.open(i.html_url, "_blank", "noopener,noreferrer");
        };
        return (
          <li key={`${i.type}-${i.id}`}>
            {header && <p className="px-3 pb-1 pt-3 text-[12px] font-semibold text-foreground-subtle">{day}</p>}
            <button onClick={() => void open()} className="flex w-full items-start gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[11px]" style={{ background: `color-mix(in srgb, ${course?.color ?? "var(--accent)"} 16%, transparent)`, color: course?.color ?? "var(--accent)" }}>
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-foreground">{title}</span>
                {detail && <span className="mt-0.5 line-clamp-2 break-words text-[13px] leading-snug text-foreground-muted">{detail}</span>}
                <span className="mt-1 block text-[12px] text-foreground-subtle">{[course?.courseCode ?? course?.name, DateTime.fromISO(i.updated_at ?? i.created_at).setZone(timezone).toFormat("h:mm a")].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export type GradedRow = {
  key: string;
  assignmentId: string | null;
  htmlUrl: string | null;
  courseId: string | null;
  title: string;
  detail: string;
  at: string;
  course: { name: string; color: string } | null;
};

/** Recently graded work (a score or grade posted in the last 30 days), for
 * the Inbox's All view. Live from Canvas; empty without a token. */
export function useGradedFeedback(enabled: boolean): GradedRow[] {
  const { data } = useCanvas<StreamItem[]>(enabled ? "/users/self/activity_stream" : null, { only_active_courses: "true", per_page: "60" });
  const { assignments } = useAssignments();
  const { courses } = useCourses();
  return useMemo(() => {
    const byCanvas = new Map(assignments.map((a) => [a.canvasId, a]));
    const courseByCanvas = new Map(courses.map((c) => [c.canvasId, c]));
    const out: GradedRow[] = [];
    for (const i of data ?? []) {
      if (i.type !== "Submission" || (i.score == null && i.grade == null)) continue;
      const aId = String(i.assignment?.id ?? i.assignment_id ?? "");
      const a = aId ? byCanvas.get(aId) : undefined;
      const course = i.course_id ? courseByCanvas.get(String(i.course_id)) : undefined;
      const points = i.assignment?.points_possible ?? a?.pointsPossible ?? null;
      out.push({
        key: `grade:${i.id}`,
        assignmentId: a?.id ?? null,
        htmlUrl: i.html_url ?? null,
        courseId: course?.id ?? null,
        title: a?.name ?? i.assignment?.name ?? i.title ?? "Assignment",
        detail: i.score != null && points != null ? `Graded: ${i.score}/${points}` : `Graded: ${i.grade}`,
        at: i.updated_at ?? i.created_at,
        course: course ? { name: course.courseCode ?? course.name, color: course.color } : null,
      });
    }
    return out;
  }, [data, assignments, courses]);
}
