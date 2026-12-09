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

/** What an extension push may do to the connection it lands on.
 * - "keep": a Canvas key connection for the same school. The push only
 *   brings in fresh data; the key, its expiry and its source stay, so the
 *   key-only features (what you turned in, comments, turning in, server
 *   sync) keep working. Before this, every background push from the
 *   extension (on a timer and on every Canvas page) quietly turned a
 *   one-click key connection into a plain extension one.
 * - "probe": an extension connection that still holds a key for this
 *   school, which is what those pushes left behind. Check the key once; if
 *   Canvas still takes it, the connection becomes a key connection again.
 * - "extension": no key, or a different school: an extension connection. */
export function extensionPushMode(
  existing: { connectionSource: string | null; encryptedToken: string | null; baseUrl: string } | null,
  baseUrl: string
): "keep" | "probe" | "extension" {
  if (!existing?.encryptedToken || existing.baseUrl !== baseUrl) return "extension";
  if (canUseCanvasApi(existing.connectionSource)) return "keep";
  return existing.connectionSource === "extension" ? "probe" : "extension";
}
