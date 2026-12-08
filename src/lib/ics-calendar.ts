import { DateTime } from "luxon";
import { assertPublicUrl } from "@/lib/net-guard";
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
  if (/^webcals?:\/\//i.test(trimmed)) trimmed = `https://${trimmed.replace(/^webcals?:\/\//i, "")}`;
  // Outlook's "HTML" link is the same calendar as its ICS link.
  if (/^https:\/\/outlook\.(office365|live|office)\.com\/owa\/calendar\//i.test(trimmed)) trimmed = trimmed.replace(/\/calendar\.html(\?.*)?$/i, "/calendar.ics");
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
  /** All-day: a plain date ("2026-12-01", end exclusive). Timed: an ISO
   * instant, or a wall-clock time with no offset ("2026-12-01T15:30:00")
   * for a "floating" time the feed didn't tie to a time zone, which the
   * calendar reads in the student's own time zone. */
  start: string;
  end: string | null;
  allDay: boolean;
  location: string | null;
  description: string | null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The feed's own time zone (X-WR-TIMEZONE), if it names a real one. */
function feedZone(text: string): string | null {
  const name = /^X-WR-TIMEZONE:(.+)$/m.exec(text)?.[1]?.trim();
  return name && DateTime.local().setZone(name).isValid ? name : null;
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
// A personal Google calendar with years of history can be big.
const MAX_FEED_BYTES = 25 * 1024 * 1024;

/** A calendar link that can't be read, with a reason a student can act on. */
export class IcsFeedError extends Error {
  status = 422;
}

function reasonFor(status: number, url: string): string {
  const google = /(^|\.)google\.com$/i.test(new URL(url).hostname);
  if (google && (status === 404 || status === 403 || status === 401)) {
    return /\/private-[^/]+\//.test(url)
      ? "Google says that secret address doesn't work. It may have been reset or copied only partly. In Google Calendar, open the calendar's settings and copy \"Secret address in iCal format\" again."
      : "Google says this calendar isn't shared. School Google accounts often block sharing outside the school even when it's set to public, so use the \"Secret address in iCal format\" from the calendar's settings instead.";
  }
  if (status === 404) return "That calendar link doesn't exist anymore. Copy a fresh one from your calendar app.";
  if (status === 401 || status === 403) return "That calendar is private. Use its secret or published link instead.";
  if (status === 429) return "That calendar is busy right now. Docket will try again soon.";
  return `That calendar couldn't be read right now (error ${status}). Docket will try again soon.`;
}

/** Downloads a calendar feed from a public address only: every hop of a
 * redirect is checked (no internal addresses), and big files are cut off. */
export async function fetchFeedText(start: string): Promise<string> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicUrl(url, { allowHttp: true });
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: "text/calendar, text/plain;q=0.9, */*;q=0.5", "User-Agent": "Docket Calendar (+https://docketplanner.me)" }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(25_000) });
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) throw new IcsFeedError("That calendar took too long to answer. Docket will try again soon.");
      throw new IcsFeedError("Couldn't reach that calendar link. Check that it's copied in full.");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = new URL(res.headers.get("location")!, url);
      // A sign-in page means the calendar isn't shared with the outside.
      if (/^accounts\.google\.com$|^login\.(microsoftonline|live)\.com$/i.test(next.hostname)) throw new IcsFeedError(reasonFor(403, url));
      url = next.toString();
      continue;
    }
    if (!res.ok) throw new IcsFeedError(reasonFor(res.status, url));
    if (Number(res.headers.get("content-length") ?? 0) > MAX_FEED_BYTES) throw new IcsFeedError("That calendar is too big to load.");
    const reader = res.body?.getReader();
    if (!reader) return await res.text();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FEED_BYTES) {
        await reader.cancel();
        throw new IcsFeedError("That calendar is too big to load.");
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  }
  throw new IcsFeedError("That calendar link redirects too many times.");
}

export async function fetchIcsEvents(icsUrl: string, daysAhead = 120, daysBack = 60): Promise<IcsEvent[]> {
  const url = normalizeIcsUrl(icsUrl);
  if (/^https:\/\/calendar\.google\.com\//i.test(url) && !/^https:\/\/calendar\.google\.com\/calendar\/ical\//i.test(url)) {
    throw new IcsFeedError("That's a link to the Google Calendar website, not a calendar feed. In Google Calendar, open the calendar's Settings and copy \"Secret address in iCal format\".");
  }
  return parseIcsEvents(await fetchFeedText(url), daysAhead, daysBack);
}

function parseEventByEvent(text: string): ReturnType<typeof ical.parseICS> {
  const zones = text.match(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE\r?\n?/g) ?? [];
  const head = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + zones.join("");
  const out: ReturnType<typeof ical.parseICS> = {};
  // A repeating event and its edited occurrences share a UID and have to be
  // read together, or the edits replace the series.
  const groups = new Map<string, string[]>();
  for (const block of text.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? []) {
    const uid = block.match(/^UID:(.*)$/m)?.[1]?.trim() ?? `#${groups.size}`;
    groups.set(uid, [...(groups.get(uid) ?? []), block]);
  }
  for (const blocks of groups.values()) {
    try {
      Object.assign(out, ical.parseICS(`${head}${blocks.join("\r\n")}\r\nEND:VCALENDAR`));
    } catch {
      // This one event can't be read; skip it.
    }
  }
  return out;
}

/** Every event in an ICS file between `daysBack` days ago and `daysAhead`
 * days out. One broken event (a bad date or repeat rule, which real
 * personal calendars have) is skipped, never the whole calendar. */
export function parseIcsEvents(raw: string, daysAhead = 120, daysBack = 60, now = new Date()): IcsEvent[] {
  const text = raw.replace(/^\uFEFF/, "");
  if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 2000))) {
    throw new IcsFeedError(/<html|<!doctype/i.test(text.slice(0, 500)) ? "That link opens a web page, not a calendar feed. Copy the link that ends in .ics (in Google Calendar: \"Secret address in iCal format\")." : "That link isn't a calendar feed. Copy the link that ends in .ics.");
  }
  let data: ReturnType<typeof ical.parseICS>;
  try {
    data = ical.parseICS(text);
  } catch {
    // The parser gives up on the whole file over one bad event. Read the
    // events one at a time instead (each with the file's time zones) and
    // keep every one that reads.
    data = parseEventByEvent(text);
    if (!Object.keys(data).length) throw new IcsFeedError("That calendar file is damaged, so Docket couldn't read it.");
  }

  const windowStart = new Date(now.getTime() - daysBack * 86_400_000);
  const windowEnd = new Date(now.getTime() + daysAhead * 86_400_000);
  const events: IcsEvent[] = [];

  const valid = (d: Date | undefined | null): d is Date => d instanceof Date && !Number.isNaN(d.getTime());
  // The parser turns dates without a zone into this server's local time, so
  // they're written back out from the local parts: all-day events as plain
  // dates (Dec 1 stays Dec 1 anywhere), and floating times as wall-clock
  // times, in the feed's own zone when it names one.
  const calZone = feedZone(text);
  const out = (d: Date, allDay: boolean, floating: boolean) => {
    if (allDay) return localDate(d);
    if (!floating) return d.toISOString();
    const wall = `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    return calZone ? DateTime.fromISO(wall, { zone: calZone }).toUTC().toISO()! : wall;
  };
  const isFloating = (d: Date) => !(d as Date & { tz?: string }).tz;
  for (const key of Object.keys(data)) {
    const e = data[key];
    if (!e || e.type !== "VEVENT" || !valid(e.start)) continue;
    if ((e as { status?: string }).status === "CANCELLED") continue;
    try {

    if (e.rrule) {
      let instances;
      try {
        instances = ical.expandRecurringEvent(e, { from: windowStart, to: windowEnd });
      } catch {
        continue; // malformed RRULE — skip rather than crash the whole feed
      }
      const floating = isFloating(e.start);
      for (const inst of instances) {
        if (!valid(inst.start)) continue;
        events.push({
          id: `${e.uid ?? key}:${inst.start.toISOString()}`,
          title: textValue(inst.summary) || "(untitled event)",
          start: out(inst.start, inst.isFullDay, floating),
          end: valid(inst.end) ? out(inst.end, inst.isFullDay, floating) : null,
          allDay: inst.isFullDay,
          location: textValue(inst.event.location),
          description: textValue(inst.event.description)?.slice(0, 2000) ?? null,
        });
      }
    } else {
      if (e.start.getTime() > windowEnd.getTime()) continue;
      if ((valid(e.end) ? e.end : e.start).getTime() < windowStart.getTime()) continue;
      events.push({
        id: e.uid ?? key,
        title: textValue(e.summary) || "(untitled event)",
        start: out(e.start, Boolean(e.start.dateOnly), isFloating(e.start)),
        end: valid(e.end) ? out(e.end, Boolean(e.start.dateOnly), isFloating(e.end)) : null,
        allDay: Boolean(e.start.dateOnly),
        location: textValue(e.location),
        description: textValue(e.description)?.slice(0, 2000) ?? null,
      });
    }
    } catch {
      // One unreadable event; keep the rest of the calendar.
    }
  }

  events.sort((a, b) => a.start.localeCompare(b.start));
  return events.slice(0, 4000);
}
