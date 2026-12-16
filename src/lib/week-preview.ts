import { DateTime } from "luxon";

/** What the Sunday reset shows (3.22.0): the next seven days at a glance. */
export type PreviewItem = { title: string; dueAt: string | null; done: boolean };
export type WeekPreview = {
  total: number;
  days: { iso: string; label: string; count: number }[];
  /** The busiest day(s), if 3 or more are due on it. */
  heavy: { iso: string; label: string; count: number }[];
  /** Where to start: the three soonest. */
  first: { title: string; when: string }[];
};

/** Sunday from 4 PM on, local time. */
export function isSundayEvening(now: DateTime): boolean {
  return now.weekday === 7 && now.hour >= 16;
}

export function weekPreview(items: PreviewItem[], now: DateTime): WeekPreview {
  const start = now.plus({ days: 1 }).startOf("day");
  const end = start.plus({ days: 7 });
  const due = items
    .filter((i) => !i.done && i.dueAt)
    .map((i) => ({ ...i, at: DateTime.fromISO(i.dueAt!, { zone: now.zone }) }))
    .filter((i) => i.at >= start && i.at < end)
    .sort((a, b) => a.at.toMillis() - b.at.toMillis());
  const days = Array.from({ length: 7 }, (_, k) => {
    const d = start.plus({ days: k });
    return { iso: d.toISODate()!, label: d.toFormat("ccc"), count: due.filter((i) => i.at.hasSame(d, "day")).length };
  });
  const top = Math.max(0, ...days.map((d) => d.count));
  const heavy = days.filter((d) => d.count >= 3 && d.count === top);
  const first = due.slice(0, 3).map((i) => ({ title: i.title, when: i.at.toFormat("ccc") }));
  return { total: due.length, days, heavy, first };
}
