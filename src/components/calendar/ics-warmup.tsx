"use client";

import { useIcsCalendars } from "@/lib/hooks";
import { useIcsEvents } from "@/lib/ics-events";

/** Keeps external calendar events loaded app-wide, so Calendar opens with them ready. */
export function IcsWarmup() {
  const { connections } = useIcsCalendars();
  useIcsEvents(connections.length > 0);
  return null;
}
