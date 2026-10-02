const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

// Read every calendar, and add events to the ones the student can edit.
const SCOPE = "openid email https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events";

export function isGoogleCalendarConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Separate from the sign-in flow — this asks for offline access (a refresh
 * token) and the calendar scope, which sign-in deliberately doesn't request. */
export function buildGoogleCalendarAuthUrl(redirectUri: string, state: string): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  return url.toString();
}

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

export interface GoogleCalendarTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  email: string;
}

export async function exchangeGoogleCalendarCode(code: string, redirectUri: string): Promise<GoogleCalendarTokens> {
  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) throw new Error("Google rejected the authorization code");
  const tokens = (await tokenRes.json()) as GoogleTokenResponse;
  if (!tokens.refresh_token) {
    throw new Error("Google didn't grant offline access — try disconnecting any prior access at myaccount.google.com/permissions and reconnecting");
  }

  const userRes = await fetch(GOOGLE_USERINFO_URL, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
  if (!userRes.ok) throw new Error("Couldn't fetch your Google profile");
  const profile = (await userRes.json()) as { email?: string };
  if (!profile.email) throw new Error("Your Google account has no email");

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    email: profile.email,
  };
}

/** Exchanges a stored refresh token for a fresh access token. Google never
 * rotates the refresh token on this grant, so callers keep reusing the same one. */
export async function refreshGoogleAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error("Couldn't refresh your Google Calendar access — you may need to reconnect it in Settings");
  const data = (await res.json()) as GoogleTokenResponse;
  return { accessToken: data.access_token, expiresAt: new Date(Date.now() + data.expires_in * 1000) };
}

export interface GoogleCalendarEvent {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  location: string | null;
  description: string | null;
  /** Which of the student's calendars it's on ("School", "Cross Country"…). */
  calendar: string;
  color: string | null;
}

interface CalendarListEntry {
  id: string;
  summary?: string;
  summaryOverride?: string;
  backgroundColor?: string;
  selected?: boolean;
  hidden?: boolean;
  primary?: boolean;
}

/** Every calendar the student has switched on in Google Calendar — not just
 * their primary one (school, team and club calendars are usually separate). */
async function fetchVisibleCalendars(accessToken: string): Promise<CalendarListEntry[]> {
  const url = new URL(`${CALENDAR_API}/users/me/calendarList`);
  url.searchParams.set("minAccessRole", "reader");
  url.searchParams.set("maxResults", "100");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) return [{ id: "primary", primary: true }];
  const data = (await res.json()) as { items?: CalendarListEntry[] };
  const list = (data.items ?? []).filter((c) => !c.hidden && (c.selected !== false || c.primary));
  return list.length ? list : [{ id: "primary", primary: true }];
}

type RawEvent = {
  id: string;
  summary?: string;
  htmlLink?: string;
  location?: string;
  description?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
};

async function fetchCalendarEvents(accessToken: string, calendarId: string, timeMin: Date, timeMax: Date): Promise<RawEvent[]> {
  const out: RawEvent[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 4; page++) {
    const url = new URL(`${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`);
    url.searchParams.set("timeMin", timeMin.toISOString());
    url.searchParams.set("timeMax", timeMax.toISOString());
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("orderBy", "startTime");
    url.searchParams.set("maxResults", "250");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) {
      // One calendar failing (removed, no access) shouldn't hide the others.
      if (calendarId === "primary" && out.length === 0) throw new Error(`Google Calendar request failed (${res.status})`);
      break;
    }
    const data = (await res.json()) as { items?: RawEvent[]; nextPageToken?: string };
    out.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

/** Events from every visible calendar between `daysBack` days ago and
 * `daysAhead` days out — past days included, so the calendar isn't empty
 * behind today. Sorted by start time. */
export async function fetchUpcomingEvents(accessToken: string, daysAhead = 120, daysBack = 60): Promise<GoogleCalendarEvent[]> {
  const now = Date.now();
  const timeMin = new Date(now - daysBack * 86_400_000);
  const timeMax = new Date(now + daysAhead * 86_400_000);
  const calendars = await fetchVisibleCalendars(accessToken);
  const perCalendar = await Promise.all(
    calendars.map(async (cal) => ({ cal, events: await fetchCalendarEvents(accessToken, cal.id, timeMin, timeMax).catch(() => [] as RawEvent[]) }))
  );

  const seen = new Set<string>();
  const events: GoogleCalendarEvent[] = [];
  for (const { cal, events: raw } of perCalendar) {
    for (const e of raw) {
      if (e.status === "cancelled") continue;
      if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) continue;
      const start = e.start?.dateTime ?? e.start?.date ?? null;
      // The same event shared onto two calendars shows once.
      const dedupe = `${e.summary}|${start}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      events.push({
        id: `${cal.id}:${e.id}`,
        title: e.summary || "(untitled event)",
        start,
        end: e.end?.dateTime ?? e.end?.date ?? null,
        allDay: Boolean(e.start?.date && !e.start?.dateTime),
        htmlLink: e.htmlLink ?? null,
        location: e.location ?? null,
        description: e.description?.slice(0, 2000) ?? null,
        calendar: cal.summaryOverride ?? cal.summary ?? "Google Calendar",
        color: cal.backgroundColor ?? null,
      });
    }
  }
  return events.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
}

export interface WritableCalendar {
  id: string;
  name: string;
  color: string | null;
  primary: boolean;
}

/** Calendars the student can add events to (owner or writer access). */
export async function fetchWritableCalendars(accessToken: string): Promise<WritableCalendar[]> {
  const url = new URL(`${CALENDAR_API}/users/me/calendarList`);
  url.searchParams.set("minAccessRole", "writer");
  url.searchParams.set("maxResults", "100");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Google Calendar request failed (${res.status})`);
  const data = (await res.json()) as { items?: (CalendarListEntry & { accessRole?: string })[] };
  return (data.items ?? [])
    .filter((c) => !c.hidden)
    .map((c) => ({ id: c.id, name: c.summaryOverride ?? c.summary ?? "Calendar", color: c.backgroundColor ?? null, primary: Boolean(c.primary) }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
}

export interface NewGoogleEvent {
  calendarId: string;
  title: string;
  allDay: boolean;
  /** All-day: "YYYY-MM-DD" (end is the last day, inclusive). Timed: local "YYYY-MM-DDTHH:mm". */
  start: string;
  end: string;
  timeZone: string;
  location?: string | null;
  description?: string | null;
  /** RRULE lines, e.g. ["RRULE:FREQ=WEEKLY;BYDAY=MO,WE"]. */
  recurrence?: string[];
  /** Minutes before the event for a popup reminder; null = calendar default, [] = none. */
  reminders?: number[] | null;
}

export class GoogleScopeError extends Error {}

export async function createGoogleEvent(accessToken: string, e: NewGoogleEvent): Promise<{ id: string; htmlLink: string | null }> {
  const nextDay = (d: string) => {
    const dt = new Date(`${d}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + 1);
    return dt.toISOString().slice(0, 10);
  };
  const body: Record<string, unknown> = {
    summary: e.title,
    location: e.location || undefined,
    description: e.description || undefined,
    // Google's all-day end date is exclusive, so a one-day event ends the next day.
    start: e.allDay ? { date: e.start } : { dateTime: `${e.start}:00`, timeZone: e.timeZone },
    end: e.allDay ? { date: nextDay(e.end) } : { dateTime: `${e.end}:00`, timeZone: e.timeZone },
    recurrence: e.recurrence?.length ? e.recurrence : undefined,
    reminders:
      e.reminders == null
        ? { useDefault: true }
        : { useDefault: false, overrides: e.reminders.slice(0, 5).map((m) => ({ method: "popup", minutes: m })) },
  };
  const res = await fetch(`${CALENDAR_API}/calendars/${encodeURIComponent(e.calendarId)}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 403 || res.status === 401) {
    const text = await res.text();
    if (/insufficient|scope|permission/i.test(text)) throw new GoogleScopeError("Docket needs permission to add events — reconnect Google Calendar in Settings.");
    throw new Error("Google didn't allow adding to that calendar.");
  }
  if (!res.ok) throw new Error(`Couldn't create the event (${res.status})`);
  const data = (await res.json()) as { id: string; htmlLink?: string };
  return { id: data.id, htmlLink: data.htmlLink ?? null };
}
