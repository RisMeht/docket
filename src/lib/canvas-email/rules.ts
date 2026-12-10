import { DateTime } from "luxon";

/* Canvas-style emails (behind the "canvas-emails" SiteFlag). Pure rules so
   they can be tested: what a student wants, what's queued, and what goes
   out now. The server half (server.ts) loads and saves the state.

   No spam, by construction:
   - every change has a stable key, and a key is only ever queued once
   - everything ready at the same time goes out as ONE email (bursts batch)
   - instant emails are at least BURST_GAP_MS apart; what arrives inside
     the gap waits and rides along with the next one
   - quiet hours hold everything until they end
   - at most DAILY_MAX emails a day; past that, it waits for tomorrow's digest */

export type CanvasEmailKind = "graded" | "newWork" | "updated" | "due" | "announcement" | "comment" | "missing";
export type Delivery = "instant" | "digest" | "off";

export const KINDS: { id: CanvasEmailKind; label: string; hint: string }[] = [
  { id: "graded", label: "Grades", hint: "A score is posted or changed" },
  { id: "announcement", label: "Announcements", hint: "A teacher posts to a class" },
  { id: "due", label: "Due date changes", hint: "A due date moves" },
  { id: "newWork", label: "New assignments", hint: "Something new is assigned" },
  { id: "updated", label: "Assignment changes", hint: "Excused, or details change" },
  { id: "comment", label: "Teacher comments", hint: "A comment on your work" },
  { id: "missing", label: "Missing work", hint: "Canvas marks something missing" },
];

export interface CanvasEmailPrefs {
  /** One-click unsubscribe from every Canvas email. */
  off: boolean;
  kinds: Record<CanvasEmailKind, Delivery>;
  /** Local hours, [start, end). null = no quiet hours. */
  quiet: { start: number; end: number } | null;
  /** Local hour the daily digest goes out. */
  digestHour: number;
}

export const DEFAULT_PREFS: CanvasEmailPrefs = {
  off: false,
  kinds: { graded: "instant", announcement: "instant", due: "instant", newWork: "digest", updated: "digest", comment: "digest", missing: "digest" },
  quiet: { start: 21, end: 7 },
  digestHour: 17,
};

export interface CanvasEmailItem {
  key: string;
  kind: CanvasEmailKind;
  title: string;
  body: string;
  course: string;
  /** Path inside Docket, like /today?assignment=... */
  path: string;
  at: string;
}

export interface CanvasEmailState {
  queue: CanvasEmailItem[];
  /** Keys already queued (newest last), so a change is never sent twice. */
  seen: string[];
  sentDay: string | null;
  sentCount: number;
  lastInstantAt: string | null;
  lastDigestDay: string | null;
}

export const EMPTY_STATE: CanvasEmailState = { queue: [], seen: [], sentDay: null, sentCount: 0, lastInstantAt: null, lastDigestDay: null };
export const DAILY_MAX = 4;
export const BURST_GAP_MS = 15 * 60_000;
const SEEN_KEEP = 400;
const MAX_AGE_MS = 7 * 86_400_000;
const QUEUE_MAX = 60;

const clampHour = (h: unknown, d: number) => (typeof h === "number" && Number.isInteger(h) && h >= 0 && h <= 23 ? h : d);

export function prefsFrom(raw: unknown): CanvasEmailPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CanvasEmailPrefs>;
  const kinds = { ...DEFAULT_PREFS.kinds };
  if (r.kinds && typeof r.kinds === "object") {
    for (const k of KINDS) {
      const v = (r.kinds as Record<string, unknown>)[k.id];
      if (v === "instant" || v === "digest" || v === "off") kinds[k.id] = v;
    }
  }
  const quiet = r.quiet === null ? null : r.quiet && typeof r.quiet === "object" ? { start: clampHour(r.quiet.start, 21), end: clampHour(r.quiet.end, 7) } : DEFAULT_PREFS.quiet;
  return { off: r.off === true, kinds, quiet, digestHour: clampHour(r.digestHour, DEFAULT_PREFS.digestHour) };
}

export function stateFrom(raw: unknown): CanvasEmailState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CanvasEmailState>;
  return {
    queue: Array.isArray(r.queue) ? r.queue : [],
    seen: Array.isArray(r.seen) ? r.seen : [],
    sentDay: r.sentDay ?? null,
    sentCount: typeof r.sentCount === "number" ? r.sentCount : 0,
    lastInstantAt: r.lastInstantAt ?? null,
    lastDigestDay: r.lastDigestDay ?? null,
  };
}

export function inQuiet(hour: number, quiet: CanvasEmailPrefs["quiet"]): boolean {
  if (!quiet || quiet.start === quiet.end) return false;
  return quiet.start < quiet.end ? hour >= quiet.start && hour < quiet.end : hour >= quiet.start || hour < quiet.end;
}

/** Adds new changes, skipping anything already seen or turned off. */
export function enqueue(state: CanvasEmailState, items: CanvasEmailItem[], prefs: CanvasEmailPrefs): CanvasEmailState {
  if (prefs.off) return state;
  const seen = new Set(state.seen);
  const added: CanvasEmailItem[] = [];
  for (const i of items) {
    if (seen.has(i.key) || prefs.kinds[i.kind] === "off") continue;
    seen.add(i.key);
    added.push(i);
  }
  if (!added.length) return state;
  return { ...state, queue: [...state.queue, ...added].slice(-QUEUE_MAX), seen: [...state.seen, ...added.map((i) => i.key)].slice(-SEEN_KEEP) };
}

export interface Outgoing {
  type: "instant" | "digest";
  items: CanvasEmailItem[];
}

/** What to send now, and the state after sending it. */
export function plan(state: CanvasEmailState, prefs: CanvasEmailPrefs, now: Date, tz: string): { send: Outgoing[]; state: CanvasEmailState } {
  const local = DateTime.fromJSDate(now).setZone(tz || "UTC");
  const today = local.toISODate()!;
  let s: CanvasEmailState = { ...state, queue: state.queue.filter((i) => now.getTime() - Date.parse(i.at) < MAX_AGE_MS) };
  if (s.sentDay !== today) s = { ...s, sentDay: today, sentCount: 0 };
  if (prefs.off) return { send: [], state: { ...s, queue: [] } };
  // A kind turned off after it was queued doesn't go out.
  s = { ...s, queue: s.queue.filter((i) => prefs.kinds[i.kind] !== "off") };
  if (!s.queue.length || inQuiet(local.hour, prefs.quiet)) return { send: [], state: s };

  const send: Outgoing[] = [];
  const instant = s.queue.filter((i) => prefs.kinds[i.kind] === "instant");
  const gapOk = !s.lastInstantAt || now.getTime() - Date.parse(s.lastInstantAt) >= BURST_GAP_MS;
  // One send is kept back for the digest.
  if (instant.length && gapOk && s.sentCount < DAILY_MAX - 1) {
    send.push({ type: "instant", items: instant });
    const sent = new Set(instant.map((i) => i.key));
    s = { ...s, queue: s.queue.filter((i) => !sent.has(i.key)), sentCount: s.sentCount + 1, lastInstantAt: now.toISOString() };
  }
  // A digest hour inside quiet hours moves to when they end.
  const digestHour = prefs.quiet && inQuiet(prefs.digestHour, prefs.quiet) ? prefs.quiet.end : prefs.digestHour;
  const digestTime = local.hour >= digestHour && s.lastDigestDay !== today;
  // The digest takes everything left, instant items held by the cap included.
  const left = s.queue.filter((i) => prefs.kinds[i.kind] === "digest" || s.sentCount >= DAILY_MAX - 1);
  if (digestTime && left.length && s.sentCount < DAILY_MAX) {
    send.push({ type: "digest", items: left });
    const sent = new Set(left.map((i) => i.key));
    s = { ...s, queue: s.queue.filter((i) => !sent.has(i.key)), sentCount: s.sentCount + 1, lastDigestDay: today };
  }
  return { send, state: s };
}

/** A send that failed gives back what plan() charged for it: its items go
 * back to the front of the queue, and it doesn't count toward the daily
 * cap, the burst gap or today's digest. Without this, one provider error
 * (a rate limit, no provider on that server) used up the day and the
 * items sat behind the cap until they expired. */
export function undoFailed(before: CanvasEmailState, after: CanvasEmailState, failed: Outgoing[]): CanvasEmailState {
  if (!failed.length) return after;
  let s = { ...after, queue: [...failed.flatMap((o) => o.items), ...after.queue] };
  for (const o of failed) {
    s = { ...s, sentCount: Math.max(0, s.sentCount - 1) };
    if (o.type === "instant") s = { ...s, lastInstantAt: before.lastInstantAt };
    else s = { ...s, lastDigestDay: before.lastDigestDay };
  }
  return s;
}

/** Subject lines: specific for one change, a count for several. */
export function subjectFor(o: Outgoing): string {
  if (o.type === "digest") return `Your Canvas updates today: ${o.items.length} ${o.items.length === 1 ? "change" : "changes"}`;
  if (o.items.length === 1) return o.items[0].title;
  const grades = o.items.filter((i) => i.kind === "graded").length;
  return grades === o.items.length ? `${grades} new grades` : `${o.items.length} updates from Canvas`;
}

/** An announcement's HTML as one short plain line. */
export function plainSnippet(html: string, max: number): string {
  const t = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
