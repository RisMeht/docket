/*
 * Calendar events the student removed from Docket. Nothing is deleted from
 * Google, Canvas or the linked calendar; Docket just stops showing them.
 * Stored as `hiddenEvents` in the account's settings JSON (User.workspaceEmoji)
 * so it follows the account to every device without a migration.
 *
 * Keys: "g:<googleId>", "i:<icsId>", "c:<canvasEventId>" hide one event;
 * "t:<source>|<title>" hides every event with that name from that calendar.
 */

export type HiddenEvent = { key: string; title: string; source: string; at: string };

export const HIDDEN_MAX = 400;

export function hiddenEventsFromJson(raw: string | null | undefined): HiddenEvent[] {
  try {
    const v = JSON.parse(raw ?? "null") as { hiddenEvents?: unknown } | null;
    if (!v || !Array.isArray(v.hiddenEvents)) return [];
    return v.hiddenEvents.filter(
      (e): e is HiddenEvent => !!e && typeof e === "object" && typeof (e as HiddenEvent).key === "string" && typeof (e as HiddenEvent).title === "string"
    );
  } catch {
    return [];
  }
}

/** The "every event with this name" key for an event. */
export function titleKey(source: string, title: string) {
  return `t:${source.trim().toLowerCase()}|${title.trim().toLowerCase()}`;
}
