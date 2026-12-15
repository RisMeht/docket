"use client";

import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import { outboxBusy } from "@/lib/outbox";

/** After this long with no touch, key or scroll, background refreshes stop. */
const IDLE_PAUSE_MS = 10 * 60_000;

// When the student last did anything here. Coming back to the tab counts,
// and these listeners are added before SWR's own (capture phase, at import),
// so a returning student's focus refresh is never skipped.
let lastActivity = Date.now();
if (typeof window !== "undefined") {
  const mark = () => { lastActivity = Date.now(); };
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart", "focus"]) window.addEventListener(ev, mark, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") mark(); }, { capture: true });
}

/** App-wide data fetching defaults. Coming back to the tab still refreshes,
 * but at most every 2 minutes: SWR's default of every 5 seconds meant each
 * alt-tab re-ran about eight server requests, and server CPU is the scarce
 * resource on Vercel's free plan.
 *
 * A tab nobody is using stops refreshing in the background: the database
 * sleeps after 5 minutes without a query, and a window left open overnight
 * re-woke it (and was billed for it) every 15 minutes.
 *
 * While changes made offline wait to be sent (lib/outbox.ts), refreshes
 * pause too, so an old copy can't undo them on screen; the outbox reads the
 * lists again once it has sent everything. */
export function SwrProvider({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ focusThrottleInterval: 2 * 60_000, dedupingInterval: 10_000, isPaused: () => Date.now() - lastActivity > IDLE_PAUSE_MS || outboxBusy() }}>
      {children}
    </SWRConfig>
  );
}
