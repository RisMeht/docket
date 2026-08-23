import { DateTime } from "luxon";

export function formatDueDate(iso: string | null, timezone: string): string {
  if (!iso) return "No due date";
  const dt = DateTime.fromISO(iso, { zone: "utc" }).setZone(timezone);
  const now = DateTime.now().setZone(timezone);
  const time = dt.toFormat("h:mm a");

  if (dt.hasSame(now, "day")) return `Today, ${time}`;
  if (dt.hasSame(now.plus({ days: 1 }), "day")) return `Tomorrow, ${time}`;
  if (dt.hasSame(now.minus({ days: 1 }), "day")) return `Yesterday, ${time}`;
  if (dt.year === now.year) return `${dt.toFormat("EEE, MMM d")}, ${time}`;
  return `${dt.toFormat("MMM d, yyyy")}, ${time}`;
}

export function formatShortDate(iso: string | null, timezone: string): string {
  if (!iso) return "—";
  const dt = DateTime.fromISO(iso, { zone: "utc" }).setZone(timezone);
  const now = DateTime.now().setZone(timezone);
  if (dt.hasSame(now, "day")) return "Today";
  if (dt.hasSame(now.plus({ days: 1 }), "day")) return "Tomorrow";
  if (dt.year === now.year) return dt.toFormat("MMM d");
  return dt.toFormat("MMM d, yyyy");
}

export function relativeSyncLabel(iso: string | null): string {
  if (!iso) return "Never synced";
  const dt = DateTime.fromISO(iso);
  return `Synced ${dt.toRelative()}`;
}

export const DETECTED_TIMEZONE =
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "America/New_York";
