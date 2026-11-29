import type { DateTime } from "luxon";

export type ReminderKey = "due" | "hour" | "morning" | "day" | "tonight" | "tomorrow";

/** The one-tap reminder choices for a task, newest rules first: relative to
 * the due date when there is one, then tonight and tomorrow morning. Only
 * times still ahead are offered. Shared by quick add and the task window. */
export function reminderOptions(due: DateTime | null, now: DateTime): { key: ReminderKey; label: string; at: DateTime }[] {
  const options: { key: ReminderKey; label: string; at: DateTime }[] = [];
  if (due) {
    options.push({ key: "due", label: "At due time", at: due });
    options.push({ key: "hour", label: "1 hour before", at: due.minus({ hours: 1 }) });
    const morning = due.set({ hour: 8, minute: 0 });
    if (morning < due) options.push({ key: "morning", label: "Morning of", at: morning });
    options.push({ key: "day", label: "1 day before", at: due.minus({ days: 1 }) });
  }
  if (now.hour < 20) options.push({ key: "tonight", label: "Tonight 8 PM", at: now.set({ hour: 20, minute: 0, second: 0 }) });
  options.push({ key: "tomorrow", label: "Tomorrow 8 AM", at: now.plus({ days: 1 }).set({ hour: 8, minute: 0, second: 0 }) });
  return options.filter((o) => o.at > now);
}
