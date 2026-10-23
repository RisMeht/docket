"use client";

import { createContext, useContext } from "react";
import { DateTime } from "luxon";
import { formatDueDate } from "@/lib/format";

/** Inside a list already grouped by day ("Tomorrow"), rows show just the
 * time; everywhere else they show the day too. */
export const DueStyleContext = createContext<"full" | "time">("full");

export function useDueLabel() {
  const style = useContext(DueStyleContext);
  return (iso: string | null, timezone: string) =>
    style === "time" && iso ? DateTime.fromISO(iso, { zone: "utc" }).setZone(timezone).toFormat("h:mm a") : formatDueDate(iso, timezone);
}
