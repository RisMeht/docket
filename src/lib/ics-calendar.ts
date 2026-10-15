import ical, { type ParameterValue } from "node-ical";

/** Outlook/Office 365 (and Apple Calendar, and anything else) publish a
 * read-only "subscription" link ending in .ics — no OAuth app, no admin
 * approval needed, just a URL the student pastes in. `webcal://` is the
 * same feed as `https://`, just a different protocol hint some calendar
 * apps use in the copied link. */
export function normalizeIcsUrl(input: string): string {
  let trimmed = input.trim();
  // A pasted Google "embed code" (<iframe src="...">): use its link.
  const frame = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
  if (frame) trimmed = frame[1].replace(/&amp;/g, "&");
  if (trimmed.startsWith("webcal://")) return `https://${trimmed.slice("webcal://".length)}`;
  const google = googleCalendarIcs(trimmed);
  return google ?? trimmed;
}

const googleIcs = (id: string) => `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`;

/** Google's public calendar link ("Public URL to this calendar", the embed
 * link, an add link, or just the calendar ID) turned into its iCal feed.
 * Works for calendars made public. */
export function googleCalendarIcs(input: string): string | null {
  const id = input.trim();
  if (/^[^\s/@]+@(group\.calendar\.google\.com|gmail\.com|[\w.-]+)$/.test(id) && !id.includes("://")) return googleIcs(id);
  let url: URL;
  try {
    url = new URL(id);
  } catch {
    return null;
  }
  if (url.hostname !== "calendar.google.com") return null;
  if (url.pathname.startsWith("/calendar/ical/")) return null; // already an ICS link
  const src = url.searchParams.get("src");
  if (src) return googleIcs(src);
  const cid = url.searchParams.get("cid");
  if (cid) {
    try {
      const decoded = Buffer.from(cid, "base64").toString("utf8");
      if (/^[^\s]+@[^\s]+$/.test(decoded)) return googleIcs(decoded);
    } catch {}
    return googleIcs(cid);
  }
  return null;
}

export interface IcsEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  description: string | null;
}

function textValue(v: ParameterValue | undefined): string | null {
  if (v == null) return null;
  return typeof v === "string" ? v : v.val;
}

/** Fetches and parses an ICS feed, expanding recurring events (via
 * node-ical's built-in RRULE/EXDATE/override handling), and returns every
 * occurrence between now and `days` days out. */
/** Events from `daysBack` days ago to `daysAhead` days out. Past days are
 * included (the calendar shouldn't go blank behind "now"), and there's no
 * small cap — a busy school feed used to fill it within days and push
 * every other calendar out. */
export async function fetchIcsEvents(icsUrl: string, daysAhead = 120, daysBack = 60): Promise<IcsEvent[]> {
  const url = normalizeIcsUrl(icsUrl);
  const res = await fetch(url, { headers: { Accept: "text/calendar" }, cache: "no-store" });
  if (!res.ok) throw new Error(`Calendar feed request failed (${res.status})`);
  const text = await res.text();
  const data = ical.parseICS(text);

  const now = new Date();
  const windowStart = new Date(now.getTime() - daysBack * 86_400_000);
  const windowEnd = new Date(now.getTime() + daysAhead * 86_400_000);
  const events: IcsEvent[] = [];

  for (const key of Object.keys(data)) {
    const e = data[key];
    if (!e || e.type !== "VEVENT" || !e.start) continue;

    if (e.rrule) {
      let instances;
      try {
        instances = ical.expandRecurringEvent(e, { from: windowStart, to: windowEnd });
      } catch {
        continue; // malformed RRULE — skip rather than crash the whole feed
      }
      for (const inst of instances) {
        events.push({
          id: `${e.uid ?? key}:${inst.start.toISOString()}`,
          title: textValue(inst.summary) || "(untitled event)",
          start: inst.start.toISOString(),
          end: inst.end ? inst.end.toISOString() : null,
          allDay: inst.isFullDay,
          location: textValue(inst.event.location),
          description: textValue(inst.event.description)?.slice(0, 2000) ?? null,
        });
      }
    } else {
      if (e.start.getTime() > windowEnd.getTime()) continue;
      if ((e.end ?? e.start).getTime() < windowStart.getTime()) continue;
      events.push({
        id: e.uid ?? key,
        title: textValue(e.summary) || "(untitled event)",
        start: e.start.toISOString(),
        end: e.end ? e.end.toISOString() : null,
        allDay: Boolean(e.start.dateOnly),
        location: textValue(e.location),
        description: textValue(e.description)?.slice(0, 2000) ?? null,
      });
    }
  }

  events.sort((a, b) => a.start.localeCompare(b.start));
  return events.slice(0, 4000);
}
