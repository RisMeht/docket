import { assertPublicUrl, assertPublicUrlShape } from "@/lib/net-guard";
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
  // Canvas is always served over https from a public address; anything else
  // (http, localhost, a private IP) is refused before the server calls it.
  if (url.protocol === "http:") url.protocol = "https:";
  try {
    assertPublicUrlShape(url);
  } catch (e) {
    throw new CanvasApiError(e instanceof Error ? e.message : "That doesn't look like a valid Canvas URL.");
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

/** One Canvas request may take this long before it counts as failed, so a
 * slow or stuck Canvas can't hold a sync until the function is killed. */
const REQUEST_TIMEOUT_MS = 20_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Canvas throttles busy accounts with 429, or 403 "Rate Limit Exceeded". */
async function isThrottled(res: Response): Promise<boolean> {
  if (res.status === 429) return true;
  if (res.status !== 403) return false;
  if (res.headers.get("X-Rate-Limit-Remaining") === "0") return true;
  try {
    return /rate limit/i.test(await res.clone().text());
  } catch {
    return false;
  }
}

async function canvasRequest(url: string, token: string, method: string = "GET", jsonBody?: unknown): Promise<Response> {
  let res: Response | null = null;
  // Throttled (or a passing 502/503/504) reads are tried again after a
  // short wait; writes are never repeated.
  const tries = method === "GET" ? 3 : 1;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(jsonBody !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: jsonBody !== undefined ? JSON.stringify(jsonBody) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      if (timedOut && attempt < tries) continue;
      throw new CanvasApiError(timedOut ? "Canvas took too long to answer. Try again in a minute." : "Couldn't reach that Canvas URL. Double-check it and try again.", timedOut ? 504 : undefined);
    }
    if (attempt < tries && ((await isThrottled(res)) || res.status === 502 || res.status === 503 || res.status === 504)) {
      const after = Number(res.headers.get("Retry-After"));
      await sleep(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 5000) : 1200 * attempt);
      continue;
    }
    break;
  }
  if (!res) throw new CanvasApiError("Couldn't reach that Canvas URL. Double-check it and try again.");
  if (!res.ok) {
    if (res.status === 401) {
      throw new CanvasApiError("Canvas rejected this API token. Generate a new one and try again.", 401);
    }
    if (res.status === 404) {
      throw new CanvasApiError("Canvas URL looks right, but that endpoint returned 404.", 404);
    }
    if (await isThrottled(res)) {
      throw new CanvasApiError("Canvas is busy right now. Docket will keep trying.", 429);
    }
    let detail = "";
    try {
      const body = await res.clone().json();
      detail = body?.errors?.[0]?.message || body?.message || "";
    } catch {
      // response wasn't JSON — fall through with the generic message below
    }
    throw new CanvasApiError(`Canvas request failed (${res.status})${detail ? `: ${detail}` : "."}`, res.status);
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
  /** The Canvas address that answered. A school's own address (say
   * canvas.school.edu) can forward to its instructure.com one, and Canvas
   * drops the key on a forward to another address, so the real one is
   * found here and used from then on. */
  baseUrl: string;
}

export async function validateCanvasConnection(baseUrl: string, token: string): Promise<CanvasSelfUser> {
  let base = baseUrl;
  for (let hop = 0; hop < 3; hop++) {
    try {
      await assertPublicUrl(base);
    } catch (e) {
      throw new CanvasApiError(e instanceof Error ? e.message : "That Canvas address isn't allowed.");
    }
    const url = buildUrl({ baseUrl: base, token, path: "/users/self" });
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      throw new CanvasApiError(timedOut ? "Canvas took too long to answer. Try again in a minute." : "Couldn't reach that Canvas address. Double-check it and try again.", timedOut ? 504 : undefined);
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("Location");
      const next = location ? new URL(location, url) : null;
      // Forwarded to the same API on the school's real Canvas address.
      if (next && next.origin !== base && next.pathname.startsWith("/api/v1/")) {
        base = normalizeCanvasBaseUrl(next.origin);
        continue;
      }
      throw new CanvasApiError("That address goes to a sign-in page, not Canvas. Open Canvas, then use the address in the bar (like yourschool.instructure.com).", 422);
    }
    // Same messages (and retries) as every other Canvas call.
    if (!res.ok) res = await canvasRequest(url, token);
    const type = res.headers.get("Content-Type") ?? "";
    const data = type.includes("json") ? await res.json().catch(() => null) : null;
    if (!data || typeof data.id !== "number") {
      throw new CanvasApiError("That address isn't a Canvas site. Open Canvas, then use the address in the bar (like yourschool.instructure.com).", 422);
    }
    return { id: data.id, name: data.name, baseUrl: base };
  }
  throw new CanvasApiError("That Canvas address forwards too many times. Open Canvas, then use the address in the bar.", 422);
}

/** The student's own profile. primary_email is their real school email
 * (Canvas hides it only if the school disabled it). */
export async function fetchCanvasProfileEmail(baseUrl: string, token: string): Promise<string | null> {
  try {
    const url = buildUrl({ baseUrl, token, path: "/users/self/profile" });
    const res = await canvasRequest(url, token);
    const data = await res.json();
    const email = typeof data.primary_email === "string" ? data.primary_email : typeof data.login_id === "string" ? data.login_id : null;
    return email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export interface CanvasEnrollment {
  type: string;
  enrollment_state?: string;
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
  term?: { name: string; end_at?: string | null } | null;
  enrollments?: CanvasEnrollment[];
  syllabus_body?: string | null;
  end_at?: string | null;
  restrict_enrollments_to_course_dates?: boolean;
  /** Present with include[]=concluded: Canvas's own "this class is over". */
  concluded?: boolean;
  /** Which of our two course lists this came from (token sync only). */
  docketList?: "active" | "completed";
}

/**
 * Is this a class the student is taking *now*? Canvas leaves finished
 * classes "available" for years, so the course's own state isn't enough —
 * it's over if Canvas says so, if the student's enrollment has concluded,
 * or if its term (or its enforced end date) has passed. These are what
 * Canvas itself files under "Past Enrollments".
 */
export function isCurrentCanvasCourse(cc: CanvasCourse, now = Date.now()): boolean {
  if (cc.workflow_state === "completed" || cc.concluded === true) return false;
  if (cc.docketList === "completed") return false;
  const states = (cc.enrollments ?? []).map((e) => e.enrollment_state).filter(Boolean);
  if (states.length && !states.includes("active")) return false;
  const past = (d?: string | null) => !!d && Date.parse(d) < now;
  if (past(cc.term?.end_at)) return false;
  if (cc.restrict_enrollments_to_course_dates && past(cc.end_at)) return false;
  return true;
}

export async function fetchCanvasCourses(baseUrl: string, token: string): Promise<CanvasCourse[]> {
  const [active, completed] = await Promise.all([
    fetchAllPages<CanvasCourse>({
      baseUrl,
      token,
      path: "/courses",
      searchParams: { "enrollment_state": "active", "include[]": ["term", "total_scores", "syllabus_body", "concluded"] },
    }).then((list) => list.map((c) => ({ ...c, docketList: "active" as const }))),
    fetchAllPages<CanvasCourse>({
      baseUrl,
      token,
      path: "/courses",
      searchParams: { "enrollment_state": "completed", "include[]": ["term", "total_scores", "syllabus_body", "concluded"] },
    })
      .then((list) => list.map((c) => ({ ...c, docketList: "completed" as const })))
      .catch(() => [] as CanvasCourse[]),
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
  context_code?: string; // e.g. "course_123" — only present on /announcements responses
  attachments?: { display_name: string; url: string; "content-type"?: string; size?: number }[] | null;
}

/** Regular (non-announcement) discussion topics for one course. */
export async function fetchCanvasDiscussionTopics(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasDiscussionTopic[]> {
  return fetchAllPages<CanvasDiscussionTopic>({
    baseUrl,
    token,
    path: `/courses/${courseId}/discussion_topics`,
    searchParams: { order_by: "recent_activity", only_announcements: "false" },
  });
}

/**
 * Announcements across many courses in one batched call — the dedicated
 * /announcements endpoint, rather than relying on discussion_topics'
 * is_announcement flag (which some Canvas instances omit or scope
 * differently). Defaults to a wide date window since Canvas's own default
 * is only the last 14 days, which would silently hide older posts.
 */
export async function fetchCanvasAnnouncements(
  baseUrl: string,
  token: string,
  courseIds: number[]
): Promise<CanvasDiscussionTopic[]> {
  if (courseIds.length === 0) return [];
  const startDate = new Date();
  startDate.setFullYear(startDate.getFullYear() - 1);
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 1);

  return fetchAllPages<CanvasDiscussionTopic>({
    baseUrl,
    token,
    path: "/announcements",
    searchParams: {
      "context_codes[]": courseIds.map((id) => `course_${id}`),
      start_date: startDate.toISOString(),
      end_date: endDate.toISOString(),
    },
  });
}

export interface CanvasUser {
  id: number;
  name: string;
  sortable_name?: string;
  avatar_url?: string;
  enrollments?: { type: string }[];
}

const ROLE_LABELS: Record<string, string> = {
  StudentEnrollment: "student",
  TeacherEnrollment: "teacher",
  TaEnrollment: "ta",
  DesignerEnrollment: "designer",
  ObserverEnrollment: "observer",
};

export function canvasEnrollmentRole(u: CanvasUser): string | null {
  const type = u.enrollments?.[0]?.type;
  return type ? (ROLE_LABELS[type] ?? type) : null;
}

export async function fetchCanvasCourseUsers(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasUser[]> {
  return fetchAllPages<CanvasUser>({
    baseUrl,
    token,
    path: `/courses/${courseId}/users`,
    searchParams: { "include[]": ["avatar_url", "enrollments"], "enrollment_state[]": "active" },
  });
}

export interface CanvasFile {
  id: number;
  display_name: string;
  url: string;
  size: number | null;
  "content-type"?: string | null;
  updated_at: string | null;
}

export async function fetchCanvasCourseFiles(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasFile[]> {
  return fetchAllPages<CanvasFile>({
    baseUrl,
    token,
    path: `/courses/${courseId}/files`,
    searchParams: { sort: "updated_at", order: "desc" },
  });
}

export interface CanvasModuleItem {
  id: number; // the module ITEM's own id — needed to call the mark-done endpoint
  title: string;
  type: string; // Assignment | Quiz | File | Page | Discussion | ExternalUrl | SubHeader | ...
  html_url?: string;
  external_url?: string; // ExternalUrl items: the link itself
  position: number;
  published?: boolean;
  content_id?: number; // Canvas id of the linked Assignment/Quiz/Discussion/Page/File, when applicable
  completion_requirement?: {
    type: string; // must_view | must_submit | must_contribute | min_score | must_mark_done
    min_score?: number;
    completed?: boolean; // this student's completion state for the requirement, if any
  };
}

export interface CanvasModule {
  id: number;
  name: string;
  position: number;
  state?: string | null; // locked | unlocked | started | completed
  items?: CanvasModuleItem[];
}

export async function fetchCanvasModules(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasModule[]> {
  return fetchAllPages<CanvasModule>({
    baseUrl,
    token,
    path: `/courses/${courseId}/modules`,
    searchParams: { "include[]": "items" },
  });
}

export interface CanvasPage {
  url: string; // slug, unique within the course
  title: string;
  html_url: string;
  published: boolean;
  updated_at: string | null;
}

export async function fetchCanvasPages(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<CanvasPage[]> {
  return fetchAllPages<CanvasPage>({
    baseUrl,
    token,
    path: `/courses/${courseId}/pages`,
    searchParams: { sort: "updated_at", order: "desc" },
  });
}

export interface CanvasPageDetail extends CanvasPage {
  body: string | null;
}

export async function fetchCanvasPageDetail(
  baseUrl: string,
  token: string,
  courseId: number,
  pageUrl: string
): Promise<CanvasPageDetail> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/pages/${pageUrl}` });
  const res = await canvasRequest(url, token);
  return res.json();
}

/**
 * A teacher-configured module completion requirement — scoped to a module
 * item whose completion requirement is specifically "must_mark_done".
 * Affects the student's module-progress tracking. See planner overrides
 * below for the general-purpose, always-available "mark done" toggle that
 * applies to any assignment.
 */
export async function markCanvasModuleItemDone(
  baseUrl: string,
  token: string,
  courseId: number,
  moduleId: number,
  itemId: number
): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/modules/${moduleId}/items/${itemId}/done` });
  await canvasRequest(url, token, "PUT");
}

/** Same "done" endpoint, DELETE instead of PUT — Canvas's API for
 * reversing a module item's must_mark_done completion. */
export async function unmarkCanvasModuleItemDone(
  baseUrl: string,
  token: string,
  courseId: number,
  moduleId: number,
  itemId: number
): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/modules/${moduleId}/items/${itemId}/done` });
  await canvasRequest(url, token, "DELETE");
}

interface CanvasPlannerOverride {
  id: number;
  plannable_type: string;
  plannable_id: number;
  marked_complete: boolean;
}

/** Every planner override the student has (manually or via an app like
 * this one) on their Canvas planner/to-do list. Used to find whether one
 * already exists for a given assignment before deciding create vs update —
 * Canvas's docs don't say what POSTing a duplicate does, so this avoids
 * relying on that. In practice this list stays small (only items someone
 * has actually toggled), so no pagination handling needed here. */
export async function fetchPlannerOverrides(baseUrl: string, token: string): Promise<CanvasPlannerOverride[]> {
  const url = buildUrl({ baseUrl, token, path: "/planner/overrides", searchParams: { per_page: "100" } });
  const res = await canvasRequest(url, token);
  return res.json();
}

/**
 * The general-purpose "mark done" toggle on Canvas's own student planner/
 * to-do list — works for any assignment (or discussion, quiz, etc.), not
 * just ones tied to a module's must_mark_done requirement. This is purely
 * a personal completion flag on the student's own planner view: no
 * submission, grade, or instructor-visible state is affected, so unlike
 * the module-done sync it's safe to set regardless of whether the
 * assignment still needs a real submission — it carries the same meaning
 * as Docket's own "done" checkbox.
 */
export async function setPlannerItemComplete(
  baseUrl: string,
  token: string,
  plannableType: string,
  plannableId: number,
  markedComplete: boolean
): Promise<void> {
  const existing = await fetchPlannerOverrides(baseUrl, token);
  const match = existing.find((o) => o.plannable_type === plannableType && o.plannable_id === plannableId);

  if (match) {
    if (match.marked_complete === markedComplete) return;
    const url = buildUrl({ baseUrl, token, path: `/planner/overrides/${match.id}` });
    await canvasRequest(url, token, "PUT", { marked_complete: markedComplete });
  } else {
    if (!markedComplete) return; // nothing to unmark
    const url = buildUrl({ baseUrl, token, path: "/planner/overrides" });
    await canvasRequest(url, token, "POST", {
      plannable_type: plannableType,
      plannable_id: plannableId,
      marked_complete: true,
    });
  }
}

export interface CanvasFileUploadTarget {
  upload_url: string;
  upload_params: Record<string, string>;
}

/** Step 1 of Canvas's 3-step file upload: tell Canvas a file of this name/
 * size/type is coming, scoped to this assignment's submission, and get
 * back a target URL + form fields for step 2. */
export async function initiateSubmissionFileUpload(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number,
  file: { name: string; size: number; contentType: string }
): Promise<CanvasFileUploadTarget> {
  const url = buildUrl({
    baseUrl,
    token,
    path: `/courses/${courseId}/assignments/${assignmentId}/submissions/self/files`,
  });
  const res = await canvasRequest(url, token, "POST", {
    name: file.name,
    size: file.size,
    content_type: file.contentType,
    on_duplicate: "rename",
  });
  return res.json();
}

/** Steps 2-3: upload the bytes to Canvas's storage target (a *different*
 * host from the Canvas API, so per Canvas's own docs no Authorization
 * header goes on this request), then follow the Location it responds with
 * — present on both a redirect and a 201 — to confirm and get the file id.
 * `redirect: "manual"` is required to read that header at all: Node's
 * fetch (undici) deliberately returns the real response instead of an
 * opaque one in that mode specifically so server code can do this. */
async function completeFileUpload(
  target: CanvasFileUploadTarget,
  token: string,
  file: { bytes: Buffer; name: string; contentType: string }
): Promise<number> {
  const form = new FormData();
  for (const [key, value] of Object.entries(target.upload_params)) {
    if (value != null) form.append(key, value);
  }
  form.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.contentType }), file.name);

  let uploadRes: Response;
  try {
    uploadRes = await fetch(target.upload_url, { method: "POST", body: form, redirect: "manual" });
  } catch {
    throw new CanvasApiError("Couldn't reach Canvas's file storage to upload this file.");
  }

  const location = uploadRes.headers.get("Location");
  if (!location) {
    throw new CanvasApiError("Canvas didn't confirm the file upload.");
  }

  const confirmRes = await fetch(location, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!confirmRes.ok) throw new CanvasApiError("Canvas didn't confirm the file upload.", confirmRes.status);
  const fileInfo = await confirmRes.json();
  return fileInfo.id;
}

/** Step 3 on its own, for uploads the browser sent straight to Canvas's
 * storage (so big files never pass through Docket's 4.5 MB request cap).
 * Only follows a confirmation URL on the user's own Canvas host, so the
 * token can't be sent anywhere else. */
export async function confirmFileUpload(baseUrl: string, token: string, location: string): Promise<number> {
  let target: URL;
  try {
    target = new URL(location, baseUrl);
  } catch {
    throw new CanvasApiError("Canvas didn't confirm the file upload.");
  }
  const base = new URL(baseUrl);
  if (target.host !== base.host || target.protocol !== base.protocol) {
    throw new CanvasApiError("Canvas didn't confirm the file upload.");
  }
  const res = await canvasRequest(target.toString(), token);
  const fileInfo = await res.json();
  return fileInfo.id;
}

/** Full 3-step dance for one file, scoped to a specific assignment
 * submission. Returns the Canvas file id to pass in `file_ids`. */
export async function uploadSubmissionFile(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number,
  file: { name: string; size: number; contentType: string; bytes: Buffer }
): Promise<number> {
  const target = await initiateSubmissionFileUpload(baseUrl, token, courseId, assignmentId, {
    name: file.name,
    size: file.size,
    contentType: file.contentType,
  });
  return completeFileUpload(target, token, file);
}

export type CanvasSubmissionPayload =
  | { submission_type: "online_upload"; file_ids: number[] }
  | { submission_type: "online_text_entry"; body: string }
  | { submission_type: "online_url"; url: string }
  | { submission_type: "media_recording"; media_comment_id: string; media_comment_type: "audio" | "video" };

/** Canvas's documented media services, also used by its student apps. */
export async function fetchCanvasMediaConfig(baseUrl: string, token: string): Promise<{ enabled?: boolean; domain?: string }> {
  return (await canvasRequest(buildUrl({ baseUrl, token, path: "/services/kaltura" }), token)).json();
}

export async function startCanvasMediaSession(baseUrl: string, token: string): Promise<{ ks: string }> {
  return (await canvasRequest(buildUrl({ baseUrl, token, path: "/services/kaltura_session" }), token, "POST")).json();
}

export async function registerCanvasMedia(baseUrl: string, token: string, courseId: number, id: string, type: "audio" | "video"): Promise<string> {
  const response = await canvasRequest(buildUrl({ baseUrl, token, path: "/media_objects" }), token, "POST", { id, context_code: `course_${courseId}`, type });
  const data = await response.json();
  const mediaId = data?.media_object?.media_id;
  if (typeof mediaId !== "string" || !mediaId) throw new CanvasApiError("Canvas couldn't finish preparing your recording. Your recording is kept; try again.");
  return mediaId;
}

export interface CanvasSubmissionResult {
  id: number;
  workflow_state: string;
  submitted_at: string | null;
}

export async function createCanvasSubmission(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number,
  payload: CanvasSubmissionPayload
): Promise<CanvasSubmissionResult> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/assignments/${assignmentId}/submissions` });
  const res = await canvasRequest(url, token, "POST", { submission: payload });
  return res.json();
}

export interface CanvasSubmissionAttachment {
  id: number;
  display_name: string;
  url: string;
  preview_url?: string | null;
  thumbnail_url?: string | null;
  size?: number;
  "content-type"?: string;
}

export interface CanvasSubmissionVersion {
  attempt: number | null;
  submitted_at: string | null;
  submission_type: string | null;
  workflow_state: string;
  body?: string | null;
  url?: string | null;
  late?: boolean;
  attachments?: CanvasSubmissionAttachment[];
  media_comment?: { url: string; media_type?: string; display_name?: string } | null;
}

export interface CanvasOwnSubmission extends CanvasSubmissionVersion {
  preview_url?: string | null;
  submission_history?: CanvasSubmissionVersion[];
  user_id?: number;
  rubric_assessment?: Record<string, { points?: number | null; comments?: string | null }> | null;
  submission_comments?: { id: number; author_id: number; author_name: string; comment: string; created_at: string }[];
}

/** The student's own submission for one assignment, with every past
 * attempt and any comments on it. */
export async function fetchCanvasOwnSubmission(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number
): Promise<CanvasOwnSubmission> {
  const url = buildUrl({
    baseUrl,
    token,
    path: `/courses/${courseId}/assignments/${assignmentId}/submissions/self`,
    searchParams: { "include[]": ["submission_history", "submission_comments"] },
  });
  const res = await canvasRequest(url, token);
  return res.json();
}

/** All of the student's own submissions in one course (one per
 * assignment), with comments and optionally every past attempt — one
 * paginated call instead of one per assignment. */
export async function fetchCanvasCourseSubmissions(
  baseUrl: string,
  token: string,
  courseId: number,
  { history = false }: { history?: boolean } = {}
): Promise<(CanvasOwnSubmission & { assignment_id: number })[]> {
  return fetchAllPages({
    baseUrl,
    token,
    path: `/courses/${courseId}/students/submissions`,
    searchParams: {
      "student_ids[]": "self",
      "include[]": history ? ["submission_comments", "submission_history", "rubric_assessment"] : ["submission_comments", "rubric_assessment"],
    },
  });
}

/** The student's learning-outcome mastery in one class (standards-based
 * grading). A student token only ever sees their own rollup. */
export async function fetchCanvasOutcomeRollups(
  baseUrl: string,
  token: string,
  courseId: number
): Promise<{ title: string; score: number; possible: number | null; mastery: number | null }[]> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/outcome_rollups`, searchParams: { "include[]": ["outcomes"] } });
  const res = await canvasRequest(url, token);
  const body = (await res.json()) as {
    rollups?: { scores?: { score?: number | null; links?: { outcome?: string | number } }[] }[];
    linked?: { outcomes?: { id: number | string; title: string; mastery_points?: number | null; points_possible?: number | null }[] };
  };
  const outcomes = new Map((body.linked?.outcomes ?? []).map((o) => [String(o.id), o]));
  return (body.rollups?.[0]?.scores ?? [])
    .filter((s) => typeof s.score === "number" && outcomes.has(String(s.links?.outcome)))
    .map((s) => {
      const o = outcomes.get(String(s.links?.outcome))!;
      return { title: o.title, score: s.score as number, possible: o.points_possible ?? null, mastery: o.mastery_points ?? null };
    });
}

/** Adds a comment from the student on their own submission — the same
 * comment thread teachers use to give feedback on an assignment. */
export async function postCanvasSubmissionComment(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number,
  text: string
): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/assignments/${assignmentId}/submissions/self` });
  await canvasRequest(url, token, "PUT", { comment: { text_comment: text } });
}

/** Deletes one of the student's own comments on their submission. Canvas
 * lets the author remove their comment; anyone else's is refused. */
export async function deleteCanvasSubmissionComment(
  baseUrl: string,
  token: string,
  courseId: number,
  assignmentId: number,
  commentId: number
): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseId}/assignments/${assignmentId}/submissions/self/comments/${commentId}` });
  await canvasRequest(url, token, "DELETE");
}

export interface CanvasConversation {
  id: number;
  subject: string | null;
  workflow_state: string;
  last_message: string | null;
  last_message_at: string | null;
  message_count: number;
  context_name?: string | null;
  context_code?: string | null;
  participants?: { id: number; name: string }[];
}

export interface CanvasConversationMessage {
  id: number;
  created_at: string;
  body: string;
  author_id: number;
  attachments?: { display_name: string; url: string }[];
  media_comment?: { display_name?: string; url: string } | null;
  forwarded_messages?: { attachments?: { display_name: string; url: string }[] }[];
}

/** The student's Canvas Inbox — the most recent threads only (one page),
 * since this runs on every quick sync. */
export async function fetchCanvasConversations(baseUrl: string, token: string): Promise<CanvasConversation[]> {
  const url = buildUrl({ baseUrl, token, path: "/conversations", searchParams: { per_page: "50" } });
  const res = await canvasRequest(url, token);
  return (await res.json()) as CanvasConversation[];
}

/** One thread's full messages. auto_mark_as_read=false so syncing never
 * marks a teacher's message read before the student has seen it. */
export async function fetchCanvasConversationDetail(
  baseUrl: string,
  token: string,
  id: string
): Promise<{ messages: CanvasConversationMessage[]; participants: { id: number; name: string }[] }> {
  const url = buildUrl({ baseUrl, token, path: `/conversations/${id}`, searchParams: { auto_mark_as_read: "false" } });
  const res = await canvasRequest(url, token);
  return res.json();
}

export async function markCanvasConversationRead(baseUrl: string, token: string, id: string): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/conversations/${id}` });
  await canvasRequest(url, token, "PUT", { conversation: { workflow_state: "read" } });
}

export async function replyToCanvasConversation(baseUrl: string, token: string, id: string, body: string, attachmentIds: string[] = []): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: `/conversations/${id}/add_message` });
  await canvasRequest(url, token, "POST", { body, ...(attachmentIds.length ? { attachment_ids: attachmentIds } : {}) });
}

/** Archive, unarchive, star or unstar a conversation. */
export async function updateCanvasConversation(baseUrl: string, token: string, id: string, patch: { workflow_state?: "read" | "unread" | "archived"; starred?: boolean }): Promise<void> {
  await canvasRequest(buildUrl({ baseUrl, token, path: `/conversations/${id}` }), token, "PUT", { conversation: patch });
}

export async function deleteCanvasConversation(baseUrl: string, token: string, id: string): Promise<void> {
  await canvasRequest(buildUrl({ baseUrl, token, path: `/conversations/${id}` }), token, "DELETE", {});
}

export interface CanvasRubricCriterion {
  id: string;
  description: string;
  long_description?: string | null;
  points: number;
  ratings?: { id: string; description: string; points: number }[];
}

/** An assignment's rubric plus how the student was scored on it (both
 * live from Canvas; nothing stored). */
export async function fetchCanvasRubricFeedback(
  baseUrl: string,
  token: string,
  courseId: string,
  assignmentId: string
): Promise<{ rubric: CanvasRubricCriterion[]; assessment: Record<string, { points?: number | null; rating_id?: string | null; comments?: string | null }> | null }> {
  const [a, sub] = await Promise.all([
    canvasRequest(buildUrl({ baseUrl, token, path: `/courses/${courseId}/assignments/${assignmentId}` }), token).then((r) => r.json() as Promise<{ rubric?: CanvasRubricCriterion[] }>),
    canvasRequest(buildUrl({ baseUrl, token, path: `/courses/${courseId}/assignments/${assignmentId}/submissions/self`, searchParams: { "include[]": ["rubric_assessment"] } }), token)
      .then((r) => r.json() as Promise<{ rubric_assessment?: Record<string, { points?: number | null; rating_id?: string | null; comments?: string | null }> | null }>)
      .catch(() => ({ rubric_assessment: null })),
  ]);
  return { rubric: a.rubric ?? [], assessment: sub.rubric_assessment ?? null };
}

export interface CanvasAssignmentGroup {
  id: number;
  name: string;
  group_weight: number | null;
  assignments?: { id: number; name: string; points_possible: number | null; omit_from_final_grade?: boolean; submission?: { score: number | null; excused?: boolean | null } | null }[];
}

/** A class's grade categories with their weights and assignments (with the
 * student's scores), for the what-if calculator. Fetched on demand. */
export async function fetchCanvasGradeModel(baseUrl: string, token: string, courseId: string): Promise<{ weighted: boolean; groups: CanvasAssignmentGroup[] }> {
  const [course, groups] = await Promise.all([
    canvasRequest(buildUrl({ baseUrl, token, path: `/courses/${courseId}` }), token).then((r) => r.json() as Promise<{ apply_assignment_group_weights?: boolean }>),
    fetchAllPages<CanvasAssignmentGroup>({ baseUrl, token, path: `/courses/${courseId}/assignment_groups`, searchParams: { "include[]": ["assignments", "submission"] } }),
  ]);
  return { weighted: !!course.apply_assignment_group_weights, groups };
}

/** Starts a new Canvas Inbox conversation. */
export async function createCanvasConversation(baseUrl: string, token: string, input: { recipients: string[]; subject: string; body: string; contextCode?: string; attachmentIds?: string[] }): Promise<void> {
  const url = buildUrl({ baseUrl, token, path: "/conversations" });
  await canvasRequest(url, token, "POST", {
    recipients: input.recipients,
    subject: input.subject,
    body: input.body,
    group_conversation: true,
    ...(input.contextCode ? { context_code: input.contextCode } : {}),
    ...(input.attachmentIds?.length ? { attachment_ids: input.attachmentIds } : {}),
  });
}

export interface CanvasDiscussionEntry {
  id: number;
  user_id?: number;
  message?: string | null;
  created_at: string;
  deleted?: boolean;
  replies?: CanvasDiscussionEntry[];
}

/** A discussion's whole thread. `null` when the class makes students post
 * before they can see anyone else's replies. */
export async function fetchCanvasDiscussionView(
  baseUrl: string,
  token: string,
  courseCanvasId: string,
  topicCanvasId: string
): Promise<{ participants: { id: number; display_name: string; avatar_image_url?: string | null }[]; view: CanvasDiscussionEntry[] } | null> {
  const url = buildUrl({ baseUrl, token, path: `/courses/${courseCanvasId}/discussion_topics/${topicCanvasId}/view` });
  try {
    const res = await canvasRequest(url, token);
    return res.json();
  } catch (err) {
    if (err instanceof CanvasApiError && err.status === 403) return null;
    throw err;
  }
}

/** Posts a reply to a discussion (or to one entry in it). */
export async function postCanvasDiscussionEntry(baseUrl: string, token: string, courseCanvasId: string, topicCanvasId: string, message: string, parentEntryId?: string): Promise<void> {
  const path = parentEntryId
    ? `/courses/${courseCanvasId}/discussion_topics/${topicCanvasId}/entries/${parentEntryId}/replies`
    : `/courses/${courseCanvasId}/discussion_topics/${topicCanvasId}/entries`;
  await canvasRequest(buildUrl({ baseUrl, token, path }), token, "POST", { message });
}

export interface CanvasCalendarEvent {
  id: number | string;
  title: string;
  description: string | null;
  start_at: string | null;
  end_at: string | null;
  all_day: boolean;
  location_name?: string | null;
  html_url?: string | null;
  context_code?: string | null;
  context_name?: string | null;
  workflow_state?: string;
}

/** Non-assignment calendar events from the last 30 days through the next
 * 180, for the given contexts (Canvas caps context_codes at 10 per call). */
export async function fetchCanvasCalendarEvents(baseUrl: string, token: string, contextCodes: string[]): Promise<CanvasCalendarEvent[]> {
  const start = new Date(Date.now() - 30 * 86400_000).toISOString();
  const end = new Date(Date.now() + 180 * 86400_000).toISOString();
  const out: CanvasCalendarEvent[] = [];
  for (let i = 0; i < contextCodes.length; i += 10) {
    out.push(
      ...(await fetchAllPages<CanvasCalendarEvent>({
        baseUrl,
        token,
        path: "/calendar_events",
        searchParams: { type: "event", "context_codes[]": contextCodes.slice(i, i + 10), start_date: start, end_date: end },
      }))
    );
  }
  return out;
}

export type CanvasParams = Record<string, string | string[]>;

/** One live call for the allowlisted gateway (`/api/canvas/live`): a single
 * page by default, or up to `maxPages` pages of a list endpoint. */
export async function canvasLive(
  baseUrl: string,
  token: string,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  params: CanvasParams = {},
  body?: unknown,
  maxPages = 1
): Promise<unknown> {
  if (method !== "GET") {
    const res = await canvasRequest(buildUrl({ baseUrl, token, path, searchParams: params }), token, method, body ?? {});
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : { ok: true };
    } catch {
      return { ok: true };
    }
  }
  let url: string | null = buildUrl({ baseUrl, token, path, searchParams: params });
  const pages: unknown[] = [];
  for (let n = 0; url && n < maxPages; n++) {
    const res = await canvasRequest(url, token);
    pages.push(await res.json());
    url = maxPages > 1 ? parseNextLink(res.headers.get("Link")) : null;
  }
  if (pages.length === 1) return pages[0];
  return pages.every(Array.isArray) ? (pages as unknown[][]).flat() : pages[0];
}

/** Step 1 of the upload dance for the student's own Files area (also where
 * Inbox attachments live, in the "conversation attachments" folder). */
export async function initiateUserFileUpload(
  baseUrl: string,
  token: string,
  file: { name: string; size: number; contentType: string },
  where: { parentFolderId?: string; parentFolderPath?: string } = {}
): Promise<CanvasFileUploadTarget> {
  const res = await canvasRequest(buildUrl({ baseUrl, token, path: "/users/self/files" }), token, "POST", {
    name: file.name,
    size: file.size,
    content_type: file.contentType,
    on_duplicate: "rename",
    ...(where.parentFolderId ? { parent_folder_id: where.parentFolderId } : {}),
    ...(where.parentFolderPath ? { parent_folder_path: where.parentFolderPath } : {}),
  });
  return res.json();
}

/** Full upload of one small file to the student's Files area, from the server. */
export async function uploadUserFile(
  baseUrl: string,
  token: string,
  file: { name: string; contentType: string; bytes: Buffer },
  where: { parentFolderId?: string; parentFolderPath?: string } = {}
): Promise<number> {
  const target = await initiateUserFileUpload(baseUrl, token, { name: file.name, size: file.bytes.length, contentType: file.contentType }, where);
  return completeFileUpload(target, token, file);
}
