import type { CanvasOwnSubmission, CanvasSubmissionVersion } from "@/lib/canvas/client";

export interface SubmissionAttemptView {
  attempt: number | null;
  submittedAt: string | null;
  type: string | null;
  late: boolean;
  media?: { url: string; kind: "audio" | "video"; name: string } | null;
  body: string | null;
  url: string | null;
  files: { id: number; name: string; url: string; previewUrl: string | null; thumbnailUrl: string | null; size: number | null; contentType: string | null }[];
}

export interface SubmissionCommentView {
  id: number;
  author: string;
  mine: boolean;
  body: string;
  createdAt: string;
}

export interface SubmissionView {
  attempts: SubmissionAttemptView[];
  comments: SubmissionCommentView[];
  /** Points a teacher gave on the rubric (null when not rubric-scored). */
  rubricPoints?: number | null;
  /** How many rubric rows were scored, and the teacher's notes on them. */
  rubricRated?: number;
  rubricNotes?: string[];
}

/** Canvas's submission object, reshaped into what the assignment window shows. */
export function toSubmissionView(sub: CanvasOwnSubmission): SubmissionView {
  const history: CanvasSubmissionVersion[] = sub.submission_history?.length ? sub.submission_history : [sub];
  const attempts = history
    .filter((v) => v.submitted_at && v.submission_type)
    .map((v) => ({
      attempt: v.attempt,
      submittedAt: v.submitted_at,
      type: v.submission_type,
      late: Boolean(v.late),
      body: v.body ?? null,
      url: v.url ?? null,
      media: v.media_comment && /^https?:\/\//i.test(v.media_comment.url) ? {
        url: v.media_comment.url,
        kind: v.media_comment.media_type?.startsWith("audio") ? "audio" as const : "video" as const,
        name: v.media_comment.display_name || "Your recording",
      } : null,
      files: (v.attachments ?? []).map((f) => ({
        id: f.id,
        name: f.display_name,
        url: f.url,
        previewUrl: f.preview_url ?? null,
        thumbnailUrl: f.thumbnail_url ?? null,
        size: f.size ?? null,
        contentType: f["content-type"] ?? null,
      })),
    }))
    .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));

  const comments = (sub.submission_comments ?? []).map((c) => ({
    id: c.id,
    author: c.author_name,
    mine: sub.user_id != null && c.author_id === sub.user_id,
    body: c.comment,
    createdAt: c.created_at,
  }));

  const rated = Object.values(sub.rubric_assessment ?? {}).filter((r) => typeof r?.points === "number");
  const rubricPoints = rated.length ? rated.reduce((n, r) => n + (r.points as number), 0) : null;
  const rubricNotes = Object.values(sub.rubric_assessment ?? {}).map((r) => (r?.comments ?? "").trim()).filter(Boolean);
  return { attempts, comments, rubricPoints, rubricRated: rated.length, rubricNotes };
}
