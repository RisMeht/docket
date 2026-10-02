const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

const SCOPE = "openid email https://www.googleapis.com/auth/calendar.readonly";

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
        calendar: cal.summaryOverride ?? cal.summary ?? "Google Calendar",
        color: cal.backgroundColor ?? null,
      });
    }
  }
  return events.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
}
