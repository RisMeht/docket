// Day maths in the student's own timezone would need a tz library; the
// phone's local zone is the student's zone in practice, so plain Date works.

const DAY = 86_400_000;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function dayDiff(iso: string, now = new Date()): number {
  return Math.round((startOfDay(new Date(iso)).getTime() - startOfDay(now).getTime()) / DAY);
}

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const monthDay = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const full = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

/** "Today", "Tomorrow", "Friday", "Dec 14". */
export function dayLabel(iso: string, now = new Date()): string {
  const n = dayDiff(iso, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n > 1 && n < 7) return weekday.format(new Date(iso));
  return monthDay.format(new Date(iso));
}

/** "Due today at 11:59 PM", "Due Friday at 8:00 AM". */
export function dueLabel(iso: string | null, now = new Date()): string {
  if (!iso) return "No due date";
  const day = dayLabel(iso, now);
  const prefix = dayDiff(iso, now) < 0 ? "Was due" : "Due";
  return `${prefix} ${day === "Today" || day === "Tomorrow" || day === "Yesterday" ? day.toLowerCase() : day} at ${formatTime(iso)}`;
}

export function fullDate(d: Date): string {
  return full.format(d);
}

/** The website's greeting rule, in the student's own time zone. */
export function greeting(tz?: string | null, now = new Date()): string {
  let h = now.getHours();
  if (tz) {
    try {
      h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now));
    } catch {}
  }
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** Mail-style stamp: "3:42 PM" today, "Tuesday" this week, else "Dec 3". */
export function shortStamp(iso: string, now = new Date()): string {
  const n = dayDiff(iso, now);
  if (n === 0) return formatTime(iso);
  if (n === -1) return "Yesterday";
  if (n > -7 && n < 0) return weekday.format(new Date(iso));
  return monthDay.format(new Date(iso));
}
