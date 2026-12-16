"use client";

import { useEffect } from "react";
import { useSWRConfig } from "swr";

/** Set when this browser has seen Google Tasks connected (the Settings panel
 * keeps it right). Everyone else never sends the request. */
export const GTASKS_FLAG = "docket-gtasks";

/** A quiet Google Tasks sync once a visit, when the page is idle. The server
 * skips it if the last one was under ten minutes ago. */
export function GoogleTasksWarmup() {
  const { mutate } = useSWRConfig();
  useEffect(() => {
    try {
      if (localStorage.getItem(GTASKS_FLAG) !== "1" || sessionStorage.getItem(GTASKS_FLAG)) return;
      sessionStorage.setItem(GTASKS_FLAG, "1");
    } catch {
      return;
    }
    void fetch("/api/google-tasks/sync?soon=1", { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { changed?: number } | null) => {
        if (r?.changed) void Promise.all([mutate("/api/tasks"), mutate("/api/lists")]);
      })
      .catch(() => {});
  }, [mutate]);
  return null;
}
