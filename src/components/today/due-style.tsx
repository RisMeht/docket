"use client";

import { createContext, useContext } from "react";
import { DateTime } from "luxon";
import { formatDueDate } from "@/lib/format";

/** Inside a list already grouped by one day ("Tomorrow"), rows show just
 * the time. A group spanning days ("Next week, Nov 2 to Nov 8") shows the
 * short date with it ("Mon, Nov 2 · 9:00 AM"); elsewhere the full label. */
export type DueStyle = "full" | "time" | "day";
export const DueStyleContext = createContext<DueStyle>("full");

export function useDueLabel() {
  const style = useContext(DueStyleContext);
  return (iso: string | null, timezone: string) => {
    if (!iso || style === "full") return formatDueDate(iso, timezone);
    const at = DateTime.fromISO(iso, { zone: "utc" }).setZone(timezone);
    return style === "day" ? `${at.toFormat("ccc, LLL d")} · ${at.toFormat("h:mm a")}` : at.toFormat("h:mm a");
  };
}

/** "time" when every dated item falls on one day, otherwise "day". */
export function dueStyleFor(dates: (string | null | undefined)[], timezone: string): DueStyle {
  const days = new Set(dates.filter(Boolean).map((d) => DateTime.fromISO(d!, { zone: "utc" }).setZone(timezone).toISODate()));
  return days.size > 1 ? "day" : "time";
}
