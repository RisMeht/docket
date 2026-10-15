import { DateTime } from "luxon";

/*
 * What a student wants to hear about, and when. Stored as `notify` in the
 * account's settings JSON (User.workspaceEmoji), so it needs no migration.
 * Everything defaults to on; quiet hours default to off.
 */

export type NotifyKind = "grades" | "comments" | "newWork" | "dueChanges" | "announcements" | "messages" | "reminders";

export type NotifyPrefs = Record<NotifyKind, boolean> & {
  /** Local hour (0-23) pushes pause from, and resume at. Both null = off. */
  quietStart: number | null;
  quietEnd: number | null;
};

export const NOTIFY_KINDS: { key: NotifyKind; title: string; desc: string }[] = [
  { key: "grades", title: "Grades and status", desc: "A grade posted or changed, excused, or marked missing." },
  { key: "comments", title: "Teacher comments", desc: "Feedback on your work." },
  { key: "newWork", title: "New assignments", desc: "When a teacher adds something." },
  { key: "dueChanges", title: "Due date changes", desc: "When a deadline moves." },
  { key: "announcements", title: "Announcements", desc: "Posts from your teachers." },
  { key: "messages", title: "Messages", desc: "New messages in your Canvas Inbox." },
  { key: "reminders", title: "Reminders and due soon", desc: "Your reminders, due-in-3-hours nudges and the morning summary." },
];

export const DEFAULT_NOTIFY: NotifyPrefs = {
  grades: true,
  comments: true,
  newWork: true,
  dueChanges: true,
  announcements: true,
  messages: true,
  reminders: true,
  quietStart: null,
  quietEnd: null,
};

const hour = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 23 ? v : null);

export function notifyPrefsFromJson(raw: string | null | undefined): NotifyPrefs {
  try {
    const v = (JSON.parse(raw ?? "null") as { notify?: Partial<Record<keyof NotifyPrefs, unknown>> } | null)?.notify;
    if (!v || typeof v !== "object") return DEFAULT_NOTIFY;
    const out = { ...DEFAULT_NOTIFY };
    for (const { key } of NOTIFY_KINDS) if (typeof v[key] === "boolean") out[key] = v[key] as boolean;
    out.quietStart = hour(v.quietStart);
    out.quietEnd = hour(v.quietEnd);
    if (out.quietStart == null || out.quietEnd == null) {
      out.quietStart = null;
      out.quietEnd = null;
    }
    return out;
  } catch {
    return DEFAULT_NOTIFY;
  }
}

/** True when `now` falls in the student's quiet hours (which may wrap midnight). */
export function inQuietHours(p: NotifyPrefs, now: Date, tz: string): boolean {
  if (p.quietStart == null || p.quietEnd == null || p.quietStart === p.quietEnd) return false;
  const h = DateTime.fromJSDate(now).setZone(tz).hour;
  return p.quietStart < p.quietEnd ? h >= p.quietStart && h < p.quietEnd : h >= p.quietStart || h < p.quietEnd;
}

