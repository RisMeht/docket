/*
 * The allowlist for `/api/canvas/live`: the student-facing Canvas endpoints
 * Docket reads and writes on demand (nothing stored). A path has to match a
 * rule for its method, and may only be made of safe characters, so the
 * gateway can never reach token, account or admin endpoints.
 */

type Method = "GET" | "POST" | "PUT" | "DELETE";
type Rule = { method: Method; re: RegExp };

const id = "[0-9]+";
const rules: Rule[] = [
  // Reads
  ...[
    `^/courses/${id}$`,
    `^/courses/${id}/late_policy$`,
    `^/courses/${id}/assignments/${id}$`,
    `^/courses/${id}/assignments/${id}/submissions/self$`,
    `^/courses/${id}/assignments/${id}/peer_reviews$`,
    `^/courses/${id}/assignments/${id}/submissions/${id}$`,
    `^/courses/${id}/folders/root$`,
    `^/courses/${id}/files$`,
    `^/courses/${id}/groups$`,
    `^/courses/${id}/tabs$`,
    `^/(?:courses|groups)/${id}/discussion_topics$`,
    `^/(?:courses|groups)/${id}/discussion_topics/${id}$`,
    `^/(?:courses|groups)/${id}/discussion_topics/${id}/view$`,
    `^/courses/${id}/quizzes/${id}$`,
    `^/courses/${id}/quizzes/${id}/questions$`,
    `^/courses/${id}/quizzes/${id}/submissions$`,
    `^/courses/${id}/quizzes/${id}/submissions/${id}$`,
    `^/courses/${id}/quizzes/${id}/submissions/${id}/questions$`,
    `^/quiz_submissions/${id}/questions$`,
    `^/courses/${id}/outcome_results$`,
    `^/courses/${id}/outcome_rollups$`,
    `^/courses/${id}/conferences$`,
    `^/courses/${id}/collaborations$`,
    `^/courses/${id}/outcome_group_links$`,
    `^/folders/${id}$`,
    `^/folders/${id}/folders$`,
    `^/folders/${id}/files$`,
    `^/users/self/folders/root$`,
    `^/users/self/files$`,
    `^/users/self/groups$`,
    `^/users/self/courses$`,
    `^/users/self/enrollments$`,
    `^/users/self/profile$`,
    `^/users/self/activity_stream$`,
    `^/users/self/activity_stream/summary$`,
    `^/users/self/todo$`,
    `^/users/self/colors$`,
    `^/users/self/calendar_events$`,
    `^/users/self/upcoming_events$`,
    `^/users/self/missing_submissions$`,
    `^/users/self/peer_reviews$`,
    `^/appointment_groups$`,
    `^/appointment_groups/${id}$`,
    `^/calendar_events/${id}$`,
    `^/conversations$`,
    `^/conversations/${id}$`,
    `^/conversations/unread_count$`,
    `^/groups/${id}$`,
    `^/groups/${id}/users$`,
    `^/groups/${id}/files$`,
    `^/groups/${id}/folders$`,
    `^/groups/${id}/folders/root$`,
    `^/groups/${id}/activity_stream$`,
    `^/groups/${id}/pages$`,
    `^/groups/${id}/pages/[A-Za-z0-9_-]+$`,
    `^/files/${id}$`,
  ].map((p): Rule => ({ method: "GET", re: new RegExp(p) })),
  // Writes
  ...[
    ["POST", `^/(?:courses|groups)/${id}/discussion_topics$`],
    ["POST", `^/courses/${id}/conferences/${id}/join$`],
    ["POST", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries$`],
    ["POST", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries/${id}/replies$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries/${id}/rating$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries/${id}$`],
    ["DELETE", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries/${id}$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/read$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/entries/${id}/read$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/read_all$`],
    ["PUT", `^/(?:courses|groups)/${id}/discussion_topics/${id}/subscribed$`],
    ["DELETE", `^/(?:courses|groups)/${id}/discussion_topics/${id}/subscribed$`],
    ["POST", `^/courses/${id}/enrollments/${id}/(?:accept|reject)$`],
    ["POST", `^/courses/${id}/assignments/${id}/submissions/${id}/peer_reviews$`],
    ["PUT", `^/courses/${id}/assignments/${id}/submissions/${id}$`],
    ["POST", `^/courses/${id}/quizzes/${id}/submissions$`],
    ["POST", `^/courses/${id}/quizzes/${id}/submissions/${id}/complete$`],
    ["POST", `^/quiz_submissions/${id}/questions$`],
    ["PUT", `^/quiz_submissions/${id}/questions/${id}/flag$`],
    ["PUT", `^/quiz_submissions/${id}/questions/${id}/unflag$`],
    ["POST", `^/quiz_submissions/${id}/events$`],
    ["POST", `^/calendar_events/${id}/reservations$`],
    ["POST", `^/calendar_events/${id}/reservations/${id}$`],
    ["DELETE", `^/calendar_events/${id}$`],
    ["POST", `^/conversations$`],
    ["POST", `^/conversations/${id}/add_message$`],
    ["PUT", `^/conversations/${id}$`],
    ["DELETE", `^/conversations/${id}$`],
    ["POST", `^/conversations/mark_all_as_read$`],
    ["PUT", `^/conversations$`],
    ["PUT", `^/users/self$`],
    ["PUT", `^/users/self/profile$`],
    ["POST", `^/users/self/files$`],
    ["POST", `^/folders/${id}/folders$`],
    ["POST", `^/courses/${id}/folders$`],
    ["PUT", `^/files/${id}$`],
    ["DELETE", `^/files/${id}$`],
    ["POST", `^/users/self/folders/${id}/files$`],
    ["POST", `^/planner_notes$`],
    ["PUT", `^/planner_notes/${id}$`],
    ["DELETE", `^/planner_notes/${id}$`],
  ].map(([m, p]): Rule => ({ method: m as Method, re: new RegExp(p) })),
];

const SAFE_PATH = /^\/[A-Za-z0-9_\-/]+$/;

export function isAllowedCanvasPath(method: string, path: string): boolean {
  if (!SAFE_PATH.test(path) || path.includes("//") || path.length > 200) return false;
  return rules.some((r) => r.method === method && r.re.test(path));
}

/** Canvas course ids named in a path (so the route can check they're the
 * student's own classes). */
export function courseIdInPath(path: string): string | null {
  // A class you're invited to isn't one of yours yet; Canvas itself only
  // lets you answer your own invitation.
  if (/^\/courses\/[0-9]+\/enrollments\/[0-9]+\/(?:accept|reject)$/.test(path)) return null;
  const m = path.match(/^\/courses\/([0-9]+)/);
  return m ? m[1] : null;
}
