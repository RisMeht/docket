import { DateTime } from "luxon";

/**
 * Reading dates from every calendar source the same way, in the student's
 * time zone. Each source sends dates differently:
 *  - Google all-day events and linked-calendar all-day events: plain dates
 *    ("2026-12-01"), which mean that date wherever you are.
 *  - Canvas and Docket all-day events: midnight of that day as an instant,
 *    which is only the right date once it's turned into the student's zone
 *    (cutting the text at "T" gave the day before east of London).
 *  - Timed events: instants with an offset, or wall-clock times with none
 *    ("floating" times in some school feeds), which belong to the
 *    student's zone, not the server's.
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A timed event's start or end in the student's zone. */
export function instant(value: string, tz: string): DateTime {
  return DateTime.fromISO(value, { zone: tz });
}

/** The calendar date ("2026-12-01") an all-day value stands for. */
export function allDayDate(value: string, tz: string): string {
  if (DATE_ONLY.test(value)) return value;
  // Linked calendars used to send all-day dates as UTC midnight; read
  // those copies (still in a browser's or server's cache) by their date.
  if (/T00:00:00(\.000)?Z$/.test(value)) return value.slice(0, 10);
  return DateTime.fromISO(value, { zone: tz }).toISODate() ?? value.slice(0, 10);
}

/** The exclusive end date for an all-day end value. A plain date already
 * is one; an instant at midnight ends before that day, and one later in a
 * day (Canvas sometimes sends 11:59 PM) still covers that day. */
export function allDayEnd(value: string, tz: string): string {
  if (DATE_ONLY.test(value)) return value;
  if (/T00:00:00(\.000)?Z$/.test(value)) return value.slice(0, 10);
  const t = DateTime.fromISO(value, { zone: tz });
  if (!t.isValid) return value.slice(0, 10);
  return (+t === +t.startOf("day") ? t : t.startOf("day").plus({ days: 1 })).toISODate()!;
}

/**
 * The days an all-day event covers, given its first date and its end
 * date (exclusive, as Google and iCal send it). An end on or before the
 * start means one day. At most 62 days.
 */
export function allDayDays(start: string, endExclusive: string | null): string[] {
  const first = DateTime.fromISO(start, { zone: "utc" });
  const end = endExclusive ? DateTime.fromISO(endExclusive, { zone: "utc" }) : first.plus({ days: 1 });
  const out: string[] = [];
  for (let d = first; (d < end || out.length === 0) && out.length < 62; d = d.plus({ days: 1 })) out.push(d.toISODate()!);
  return out;
}

/** Hours since midnight on the clock (so a DST day still lines up with the
 * hour labels), clamped to the day: before it is 0, after it is 24. */
export function clockHours(t: DateTime, day: DateTime): number {
  if (t < day.startOf("day")) return 0;
  if (!t.hasSame(day, "day")) return 24;
  return t.hour + t.minute / 60 + t.second / 3600;
}

/** The time zone this device is set to. */
export function deviceZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** Whether two zone names keep the same clock right now (e.g. "US/Pacific"
 * and "America/Los_Angeles"), so a mismatch only shows when it matters. */
export function sameClock(a: string, b: string, at = DateTime.now()): boolean {
  const x = at.setZone(a);
  const y = at.setZone(b);
  return x.isValid && y.isValid && x.offset === y.offset && x.plus({ months: 6 }).offset === y.plus({ months: 6 }).offset;
}
