"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const BEAT_MS = 5 * 60_000;
const IDLE_MS = 5 * 60_000;

function device() {
  const w = window.innerWidth;
  return w < 768 ? "mobile" : w < 1100 ? "tablet" : "desktop";
}

/** Presence heartbeat: reports this tab every 5 minutes while it's visible
 * and in use, marks it idle once after 5 minutes without input, then goes
 * quiet until the student touches the page again. It removes the tab when
 * it closes or stays hidden for 2 minutes. (Quick tab switches send
 * nothing: reporting every switch was a real share of the server's CPU.)
 *
 * Going quiet matters for the database: it sleeps after 5 minutes without
 * a query, and a beat every 5 minutes from a window left open overnight
 * kept it awake (and billed) around the clock. */
const AWAY_MS = 2 * 60_000;
export function ActivityPing() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const tabId = useRef<string>("");
  const lastInput = useRef(0);

  useEffect(() => {
    tabId.current = crypto.randomUUID();
    lastInput.current = Date.now();
    const send = (reason: "open" | "beat" | "nav") => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          tabId: tabId.current,
          path: pathRef.current,
          idle: Date.now() - lastInput.current > IDLE_MS,
          device: device(),
          reason,
        }),
      }).catch(() => {});
    };
    let away: ReturnType<typeof setTimeout> | null = null;
    let gone = false;
    const leave = () => {
      if (away) clearTimeout(away);
      away = null;
      if (gone) return;
      gone = true;
      fetch(`/api/activity?tabId=${tabId.current}`, { method: "DELETE", keepalive: true }).catch(() => {});
    };
    const onInput = () => {
      const wasIdle = Date.now() - lastInput.current > IDLE_MS;
      lastInput.current = Date.now();
      if (wasIdle) send("open");
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        if (away) clearTimeout(away);
        away = null;
        if (gone) {
          gone = false;
          send("open");
        }
      } else if (!away && !gone) {
        away = setTimeout(leave, AWAY_MS);
      }
    };

    send("open");
    let quiet = false;
    const id = setInterval(() => {
      const idle = Date.now() - lastInput.current > IDLE_MS;
      if (idle && quiet) return;
      quiet = idle;
      send("beat");
    }, BEAT_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(ev, onInput, { passive: true });
    return () => {
      clearInterval(id);
      leave();
      if (away) clearTimeout(away);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.removeEventListener(ev, onInput);
    };
  }, []);

  useEffect(() => {
    if (pathRef.current === pathname) return;
    pathRef.current = pathname;
    if (tabId.current && document.visibilityState === "visible") {
      fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tabId: tabId.current, path: pathname, idle: false, device: device(), reason: "nav" }),
      }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
