"use client";

import { useEffect } from "react";

const KEY = "docket-last-open";
const GAP_MS = 20 * 60 * 1000;

export function ActivityPing() {
  useEffect(() => {
    function maybePing() {
      if (document.visibilityState !== "visible") return;
      let last = 0;
      try {
        last = Number(localStorage.getItem(KEY)) || 0;
      } catch {}
      const now = Date.now();
      if (now - last < GAP_MS) {
        try {
          localStorage.setItem(KEY, String(now));
        } catch {}
        return;
      }
      try {
        localStorage.setItem(KEY, String(now));
      } catch {}
      fetch("/api/activity", { method: "POST", keepalive: true }).catch(() => {});
    }
    maybePing();
    document.addEventListener("visibilitychange", maybePing);
    return () => document.removeEventListener("visibilitychange", maybePing);
  }, []);
  return null;
}
