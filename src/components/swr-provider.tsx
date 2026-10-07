"use client";

import type { ReactNode } from "react";
import { SWRConfig } from "swr";

/** App-wide data fetching defaults. Coming back to the tab still refreshes,
 * but at most every 2 minutes: SWR's default of every 5 seconds meant each
 * alt-tab re-ran about eight server requests, and server CPU is the scarce
 * resource on Vercel's free plan. */
export function SwrProvider({ children }: { children: ReactNode }) {
  return <SWRConfig value={{ focusThrottleInterval: 2 * 60_000, dedupingInterval: 10_000 }}>{children}</SWRConfig>;
}
