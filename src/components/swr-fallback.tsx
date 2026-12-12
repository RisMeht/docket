"use client";

import { useState, type ReactNode } from "react";
import { SWRConfig, preload } from "swr";
import { keepFirstPaint } from "@/lib/batch-fetch";

/** Data the server already read for this page, so its first paint is the
 * real page instead of a skeleton. The same answers also go to the app
 * shell's first reads (top bar, tab bar), so nothing is fetched twice on
 * load. SWR still refreshes as usual afterwards. */
export function SwrFallback({ fallback, children }: { fallback: Record<string, unknown>; children: ReactNode }) {
  useState(() => {
    if (typeof window !== "undefined") {
      for (const [k, v] of Object.entries(fallback)) preload(k, () => Promise.resolve(v));
      void keepFirstPaint(fallback);
    }
    return 0;
  });
  return <SWRConfig value={{ fallback }}>{children}</SWRConfig>;
}
