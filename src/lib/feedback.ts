/*
 * Bug reports and feature requests. The BugReport table only holds the
 * message, the page and a resolved date, so everything else a report
 * carries (what kind it is, how bad, what the student expected, their
 * device, where it is in the queue, the reply) lives in a SiteFlag row
 * `fb:<reportId>` as JSON. No schema change.
 *
 * The rating pop-up's "one feature you'd love" lives next to the AppReview
 * row in `wish:<reviewId>`.
 */

export const FEEDBACK_KINDS = ["bug", "idea", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const SEVERITIES = ["blocking", "annoying", "small"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const STATUSES = ["new", "looking", "planned", "fixed", "wont"] as const;
export type FeedbackStatus = (typeof STATUSES)[number];

export const AREAS = ["today", "calendar", "inbox", "grades", "classes", "assistant", "rewards", "canvas", "notes", "settings", "other"] as const;
export type Area = (typeof AREAS)[number];

export const AREA_LABELS: Record<Area, string> = {
  today: "Today",
  calendar: "Calendar",
  inbox: "Inbox",
  grades: "Grades",
  classes: "Classes",
  assistant: "Assistant",
  rewards: "Rewards and shop",
  canvas: "Canvas sync",
  notes: "Notes and files",
  settings: "Settings",
  other: "Somewhere else",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  blocking: "It stops me",
  annoying: "It's annoying",
  small: "Small thing",
};

/** What the student sees on their own report. */
export const STATUS_LABELS: Record<FeedbackStatus, string> = {
  new: "Sent",
  looking: "Looking into it",
  planned: "Planned",
  fixed: "Fixed",
  wont: "Not planned",
};

export type DeviceInfo = { ua?: string; w?: number; h?: number; app?: boolean; version?: string; tz?: string };

export type FeedbackMeta = {
  kind: FeedbackKind;
  severity?: Severity;
  area: Area;
  expected?: string;
  device?: DeviceInfo;
  status: FeedbackStatus;
  reply?: string;
  repliedAt?: string;
  guide?: string | null;
};

export const flagKey = (reportId: string) => `fb:${reportId}`;
export const wishKey = (reviewId: string) => `wish:${reviewId}`;

/** The part of Docket a page belongs to. */
export function areaFor(path: string | null | undefined): Area {
  const p = (path ?? "").split("?")[0].toLowerCase();
  if (!p) return "other";
  if (p.startsWith("/today") || p === "/") return "today";
  if (p.startsWith("/calendar")) return "calendar";
  if (p.startsWith("/inbox") || p.startsWith("/activity")) return "inbox";
  if (p.startsWith("/grades")) return "grades";
  if (p.startsWith("/courses") || p.startsWith("/classes") || p.startsWith("/class")) return "classes";
  if (p.startsWith("/assistant") || p.startsWith("/ask")) return "assistant";
  if (p.startsWith("/rewards") || p.startsWith("/shop") || p.startsWith("/friends") || p.startsWith("/league") || p.startsWith("/invite") || p.startsWith("/guide")) return "rewards";
  if (p.startsWith("/notes") || p.startsWith("/files")) return "notes";
  if (p.startsWith("/settings") || p.startsWith("/more")) return "settings";
  return "other";
}

/**
 * Reads a stored meta row, or works one out from an old report that only
 * has a message ("[Guide] [Idea] ..." prefixes) and a resolved date.
 */
export function readMeta(raw: string | null | undefined, report: { message: string; pageUrl: string | null; resolvedAt: Date | string | null }): FeedbackMeta {
  if (raw) {
    try {
      const m = JSON.parse(raw) as Partial<FeedbackMeta>;
      return {
        kind: FEEDBACK_KINDS.includes(m.kind as FeedbackKind) ? (m.kind as FeedbackKind) : "bug",
        severity: SEVERITIES.includes(m.severity as Severity) ? m.severity : undefined,
        area: AREAS.includes(m.area as Area) ? (m.area as Area) : areaFor(report.pageUrl),
        expected: typeof m.expected === "string" ? m.expected : undefined,
        device: m.device && typeof m.device === "object" ? m.device : undefined,
        status: STATUSES.includes(m.status as FeedbackStatus) ? (m.status as FeedbackStatus) : report.resolvedAt ? "fixed" : "new",
        reply: typeof m.reply === "string" ? m.reply : undefined,
        repliedAt: typeof m.repliedAt === "string" ? m.repliedAt : undefined,
        guide: m.guide ?? null,
      };
    } catch {}
  }
  const legacy = splitLegacy(report.message);
  return { kind: legacy.idea ? "idea" : "bug", area: areaFor(report.pageUrl), status: report.resolvedAt ? "fixed" : "new", guide: legacy.guide ? "guide" : null };
}

/** Old reports were prefixed with "[Guide] " and "[Idea] ". */
export function splitLegacy(message: string): { text: string; idea: boolean; guide: boolean } {
  let text = message;
  let idea = false;
  let guide = false;
  for (;;) {
    if (text.startsWith("[Guide] ")) {
      guide = true;
      text = text.slice(8);
    } else if (text.startsWith("[Idea] ")) {
      idea = true;
      text = text.slice(7);
    } else break;
  }
  return { text, idea, guide };
}

/** A closed report: fixed or not planned. */
export const isClosed = (s: FeedbackStatus) => s === "fixed" || s === "wont";

/** A short line about a device, for the admin inbox. */
export function deviceLine(d?: DeviceInfo): string | null {
  if (!d) return null;
  const ua = d.ua ?? "";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : null;
  const browser = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : null;
  const parts = [d.app ? "Docket app" : browser, os, d.w && d.h ? `${d.w}×${d.h}` : null, d.version ? `v${d.version}` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

const STOP = new Set(
  "a an and are be but by can could do docket for from get have i if in into is it its just like make me more my of on or so some that the their them there this to up was way we what when where which while who will with would you your want wish love feature able add better see option should also really thing things".split(" ")
);

/** The words that carry a wish ("dark mode for calendar" → dark, mode, calendar). */
export function wishWords(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
        .filter((w) => w.length > 2 && !STOP.has(w))
    ),
  ];
}

/**
 * What students ask for most: the words that turn up across the most
 * wishes, each with up to three of the wishes that said it. A theme needs
 * at least two people.
 */
export function topWishes(wishes: string[], limit = 8): { word: string; count: number; examples: string[] }[] {
  const byWord = new Map<string, string[]>();
  for (const w of wishes) {
    const t = w.trim();
    if (!t) continue;
    for (const word of wishWords(t)) byWord.set(word, [...(byWord.get(word) ?? []), t]);
  }
  return [...byWord.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word, list]) => ({ word, count: list.length, examples: list.slice(0, 3) }));
}

/** Days a new account gets before a required rating pop-up can show. */
export const RATE_GRACE_DAYS = 3;

/*
 * Praise or request? Students often write both in one note ("love the
 * calendar, wish it had a week view"). sortFeedback splits a note into
 * sentences (and on "but" / "however") and tags each one, so the admin
 * view can show what they like apart from what they want changed.
 */
export type FeedbackTone = "like" | "want" | "problem" | "note";
export type FeedbackPart = { tone: FeedbackTone; text: string };

const WANT = /\b(wish|would (love|like|be|help)|i'?d (love|like)|it'?d be|could (you|we|there|it)|can (you|we|there|it)|should|please|pls|plz|add(ing)?|i want|want(ed)? (to|a|an|it|the)|need(s|ed)?|make it|maybe|option (to|for)|ability|let (me|us)|allow|hope|feature|improve|better if|instead of|more (options|customi[sz]ation|themes|colors|items)|integrat|sync with)\b/i;
const PROBLEM = /\b(bug|broken|break|doesn'?t|does not|didn'?t|can'?t|cannot|won'?t|isn'?t|aren'?t|crash|glitch|error|slow|lag|laggy|wrong|stuck|freez|not (working|good|great|helpful|loading|showing)|confus|hard to|annoying|missing|disappear|fail)/i;
const LIKE = /\b(love|loving|like|liked|great|awesome|amazing|nice|good|helpful|cool|best|thank|thanks|perfect|clean|beautiful|pretty|easy|useful|fun|smooth|enjoy|fantastic|excellent|goat|fire|slay|better than)\b/i;

export function toneOf(sentence: string): FeedbackTone | null {
  if (WANT.test(sentence)) return "want";
  if (PROBLEM.test(sentence)) return "problem";
  if (LIKE.test(sentence)) return "like";
  return null;
}

/** Splits a note into praise, requests and problems. Untagged sentences
 * join the part before them, or take `fallback` when they come first. */
export function sortFeedback(text: string | null | undefined, fallback: FeedbackTone = "note"): FeedbackPart[] {
  const t = (text ?? "").trim();
  if (!t) return [];
  const pieces = t
    .split(/(?<=[.!?])\s+|\n+|\s*[,;]?\s+(?=(?:but|however|although|though|except)\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const parts: FeedbackPart[] = [];
  for (const p of pieces) {
    const tone = toneOf(p) ?? parts[parts.length - 1]?.tone ?? fallback;
    const last = parts[parts.length - 1];
    if (last && last.tone === tone) last.text += " " + p;
    else parts.push({ tone, text: p });
  }
  return parts;
}

const JUNK = /^(yay|yes|no|nope|none|nothing|n\/?a|idk|ok|okay|lol|name one feature|i haven'?t tried it( yet)?|not sure|.)$/i;
const PRAISE_WISH = /\b(simplicity|simple|organi[sz]ation|organi[sz]ed|design|everything|all of it)\b/i;

/** The rating pop-up used to ask for "one feature you'd love", and many students
 * answer with something they already love ("the today page", "better than
 * canvas"). Read the wish on its own terms: a request, praise, a problem,
 * or a throwaway answer. */
export function wishTone(wish: string | null | undefined): FeedbackTone {
  const w = (wish ?? "").trim().replace(/[.!?]+$/, "");
  if (w.length < 3 || JUNK.test(w) || /(.)\1{3,}|[bcdfghjklmnpqrstvwxz]{5,}/i.test(w)) return "note";
  if (/\bbetter than\b/i.test(w)) return "like";
  if (WANT.test(w) || /^(better|more|a|an|some|study|dark)\b/i.test(w)) return "want";
  if (LIKE.test(w) || PRAISE_WISH.test(w) || /^the\b/i.test(w)) return "like";
  if (PROBLEM.test(w) || /\b(suck|sucks|bad|hate)\b/i.test(w)) return "problem";
  return "want";
}
