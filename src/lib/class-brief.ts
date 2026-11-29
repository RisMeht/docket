import { DateTime } from "luxon";

/**
 * The class page's plain-words summary and its grouped list of upcoming
 * work. Pure so it can be tested; the page passes in what it already has.
 */

export type BriefItem = { id: string; title: string; dueAt: string | null };
export type BriefMeeting = { start: DateTime; end: DateTime | null; location: string | null; now: boolean };

/** "today", "tomorrow", "Friday" (this week) or "Dec 9" (later). */
export function dayWord(when: DateTime, now: DateTime): string {
  const d = when.startOf("day");
  const t = now.setZone(when.zone).startOf("day");
  const diff = Math.round(d.diff(t, "days").days);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  if (diff > 1 && diff < 7) return d.toFormat("cccc");
  return d.toFormat("LLL d");
}

const time = (dt: DateTime) => (dt.minute === 0 ? dt.toFormat("h a") : dt.toFormat("h:mm a"));

/** Late-night Canvas deadlines (11:59 PM) read better without the clock. */
function dueWhen(iso: string, zone: string, now: DateTime): string {
  const dt = DateTime.fromISO(iso).setZone(zone);
  const day = dayWord(dt, now);
  const late = dt.hour === 23 && dt.minute >= 59;
  const on = ["today", "tomorrow", "yesterday"].includes(day) ? day : `on ${day}`;
  return late ? on : `${on} at ${time(dt)}`;
}

export function classBrief({
  missing,
  upcoming,
  meeting,
  zone,
  now = DateTime.now(),
}: {
  missing: number;
  upcoming: BriefItem[];
  meeting?: BriefMeeting | null;
  zone: string;
  now?: DateTime;
}): string {
  const parts: string[] = [];
  const nowZ = now.setZone(zone);
  const dated = upcoming.filter((a) => a.dueAt);
  const soon = dated.filter((a) => DateTime.fromISO(a.dueAt!).diff(nowZ, "days").days <= 14);

  if (missing > 0) parts.push(missing === 1 ? "One thing is missing, so start there." : `${missing} things are missing, so start there.`);

  if (soon[0]) {
    let line = `${soon[0].title} is due ${dueWhen(soon[0].dueAt!, zone, nowZ)}`;
    if (soon[1]) line += `, then ${soon[1].title} ${dueWhen(soon[1].dueAt!, zone, nowZ)}`;
    parts.push(line + ".");
    if (soon.length > 2) parts.push(`${soon.length - 2} more in the next two weeks.`);
  } else if (missing === 0) {
    parts.push(dated.length || upcoming.length ? "Nothing due in the next two weeks." : "You're all caught up in this class.");
  }

  if (meeting) {
    if (meeting.now) parts.push(`Class is on now${meeting.end ? ` until ${time(meeting.end)}` : ""}.`);
    else {
      const day = dayWord(meeting.start, nowZ);
      if (day === "today" || day === "tomorrow") parts.push(`Class meets ${day} at ${time(meeting.start)}${meeting.location ? ` in ${meeting.location}` : ""}.`);
    }
  }
  return parts.join(" ");
}

export type UpcomingGroup<T> = { key: "week" | "next" | "later" | "undated"; label: string; items: T[] };

/** Upcoming work split into This week, Next week, Later and No due date
 * (weeks start Monday, in the student's time zone). Keeps input order. */
export function groupUpcoming<T extends { dueAt: string | null }>(items: T[], zone: string, now: DateTime = DateTime.now()): UpcomingGroup<T>[] {
  const today = now.setZone(zone).startOf("day");
  const nextWeek = today.startOf("week").plus({ weeks: 1 });
  const weekAfter = nextWeek.plus({ weeks: 1 });
  const groups: UpcomingGroup<T>[] = [
    { key: "week", label: "This week", items: [] },
    { key: "next", label: "Next week", items: [] },
    { key: "later", label: "Later", items: [] },
    { key: "undated", label: "No due date", items: [] },
  ];
  for (const a of items) {
    if (!a.dueAt) {
      groups[3].items.push(a);
      continue;
    }
    const d = DateTime.fromISO(a.dueAt).setZone(zone);
    groups[d < nextWeek ? 0 : d < weekAfter ? 1 : 2].items.push(a);
  }
  return groups.filter((g) => g.items.length > 0);
}
