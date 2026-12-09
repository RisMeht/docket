/** How a Canvas connection was made: "token" (a pasted or bookmark-made
 * key), "oauth", "extension" (the browser extension pushes data) or
 * "ical" (the read-only Calendar Feed, see lib/canvas/ical-sync). */
export type CanvasSource = "token" | "oauth" | "extension" | "ical";

/** True when Docket holds a Canvas API key for this connection, so it can
 * read live details and write back (turn in, reply, mark done). The
 * extension and the Calendar Feed can't. */
export function canUseCanvasApi(source: string | null | undefined): boolean {
  return source === "token" || source === "oauth";
}

/** A Calendar Feed connection: due dates only, no grades or submissions. */
export function isFeedConnection(source: string | null | undefined): boolean {
  return source === "ical";
}
