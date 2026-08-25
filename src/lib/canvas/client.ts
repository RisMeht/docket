/**
 * Thin client for the Canvas LMS REST API. Every function here is
 * server-only — it's always called with a decrypted token that must never
 * reach the browser.
 */

export class CanvasApiError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = "CanvasApiError";
  }
}

/** Accepts "school.instructure.com", "https://school.instructure.com/", etc. */
export function normalizeCanvasBaseUrl(input: string): string {
  const trimmed = input.trim();
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw new CanvasApiError("That doesn't look like a valid Canvas URL.");
  }
  return url.origin;
}

interface CanvasRequestOptions {
  baseUrl: string;
  token: string;
  path: string;
  searchParams?: Record<string, string | string[]>;
}

function buildUrl({ baseUrl, path, searchParams }: CanvasRequestOptions): string {
  const url = new URL(`${baseUrl}/api/v1${path}`);
  for (const [key, value] of Object.entries(searchParams ?? {})) {
    if (Array.isArray(value)) {
      for (const v of value) url.searchParams.append(key, v);
    } else {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function parseNextLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (match && match[2] === "next") return match[1];
  }
  return null;
}

async function canvasRequest(url: string, token: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    throw new CanvasApiError("Couldn't reach that Canvas URL. Double-check it and try again.");
  }
  if (!res.ok) {
    if (res.status === 401) {
      throw new CanvasApiError("Canvas rejected this API token. Generate a new one and try again.", 401);
    }
    if (res.status === 404) {
      throw new CanvasApiError("Canvas URL looks right, but that endpoint returned 404.", 404);
    }
    throw new CanvasApiError(`Canvas request failed (${res.status}).`, res.status);
  }
  return res;
}

/** Fetches every page of a paginated Canvas list endpoint. */
async function fetchAllPages<T>(options: CanvasRequestOptions): Promise<T[]> {
  const results: T[] = [];
  let url: string | null = buildUrl({ ...options, searchParams: { per_page: "100", ...options.searchParams } });

  // Hard ceiling so a misbehaving server (or an account with an absurd
  // number of courses/assignments) can't loop forever.
  let pagesFetched = 0;
  const MAX_PAGES = 200;

  while (url && pagesFetched < MAX_PAGES) {
    const res = await canvasRequest(url, options.token);
    const page = (await res.json()) as T[];
    results.push(...page);
    url = parseNextLink(res.headers.get("Link"));
    pagesFetched++;
  }

  return results;
}

export interface CanvasSelfUser {
  id: number;
  name: string;
}

export async function validateCanvasConnection(baseUrl: string, token: string): Promise<CanvasSelfUser> {
  const url = buildUrl({ baseUrl, token, path: "/users/self" });
  const res = await canvasRequest(url, token);
  const data = await res.json();
  return { id: data.id, name: data.name };
}

export interface CanvasEnrollment {
  type: string;
  computed_current_score: number | null;
  computed_current_grade: string | null;
  computed_final_score: number | null;
  computed_final_grade: string | null;
}

export interface CanvasCourse {
  id: number;
  name: string;
  course_code: string | null;
  workflow_state: string;
  term?: { name: string } | null;
  enrollments?: CanvasEnrollment[];
}

export async function fetchCanvasCourses(baseUrl: string, token: string): Promise<CanvasCourse[]> {
  const [active, completed] = await Promise.all([
    fetchAllPages<CanvasCourse>({
      baseUrl,
      token,
      path: "/courses",
      searchParams: { "enrollment_state": "active", "include[]": ["term", "total_scores"] },
    }),
    fetchAllPages<CanvasCourse>({
      baseUrl,
      token,
      path: "/courses",
      searchParams: { "enrollment_state": "completed", "include[]": ["term", "total_scores"] },
    }).catch(() => [] as CanvasCourse[]),
  ]);

  const byId = new Map<number, CanvasCourse>();
  for (const c of [...completed, ...active]) {
    // active entries listed second so they overwrite a stale "completed"
    // duplicate for the same course id, if Canvas ever returns both.
    byId.set(c.id, c);
  }
  return [...byId.values()].filter((c) => c.workflow_state !== "deleted");
}

export interface CanvasSubmission {
  workflow_state: string; // unsubmitted | submitted | graded | pending_review
  submitted_at: string | null;
  missing: boolean;
  late: boolean;
  excused: boolean | null;
  score: number | null;
  grade: string | null;
}

export interface CanvasAssignment {
  id: number;
  name: string;
  description: string | null;
  due_at: string | null;
  lock_at: string | null;
  unlock_at: string | null;
  points_possible: number | null;
  html_url: string;
  submission_types: string[];
  workflow_state: string; // published | unpublished | deleted
  updated_at: string;
  locked_for_user?: boolean;
  submission?: CanvasSubmission;
}

export async function fetchCanvasAssignments(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasAssignment[]> {
  return fetchAllPages<CanvasAssignment>({
    baseUrl,
    token,
    path: `/courses/${courseId}/assignments`,
    searchParams: { "include[]": "submission" },
  });
}

export interface CanvasDiscussionTopic {
  id: number;
  title: string;
  message: string | null;
  html_url: string;
  posted_at: string | null;
  updated_at: string | null;
  discussion_type: string | null;
  is_announcement: boolean;
  author?: { display_name: string | null } | null;
  workflow_state: string; // active | unpublished | deleted
}

export async function fetchCanvasDiscussionTopics(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasDiscussionTopic[]> {
  return fetchAllPages<CanvasDiscussionTopic>({
    baseUrl,
    token,
    path: `/courses/${courseId}/discussion_topics`,
    searchParams: { order_by: "recent_activity" },
  });
}
