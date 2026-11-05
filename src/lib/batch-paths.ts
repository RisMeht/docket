/** Reads the app may combine into one /api/batch request: quick database
 * reads only (nothing that waits on Canvas or another service, which would
 * hold up the rest). */
export const BATCHABLE = [
  "/api/auth/me", "/api/assignments", "/api/courses", "/api/tasks", "/api/inbox", "/api/discussions", "/api/announcement", "/api/broadcasts",
  "/api/notifications", "/api/workspaces", "/api/feed/read-state", "/api/ics-calendars", "/api/rewards", "/api/rewards/league", "/api/plan",
  "/api/notes", "/api/lists", "/api/events", "/api/messages",
] as const;

/** The ones the service worker keeps for offline use (DATA_PATHS in
 * public/sw.js; keep the two in step). */
export const OFFLINE_PATHS = new Set(["/api/assignments", "/api/courses", "/api/tasks", "/api/notes", "/api/auth/me", "/api/inbox", "/api/discussions", "/api/ics-calendars", "/api/workspaces", "/api/notifications", "/api/lists"]);
