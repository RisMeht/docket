"use client";

import { useEffect } from "react";
import { isStaleBuildError, pageBuild, reloadForNewBuild, reportClientError } from "@/lib/stale-build";

const CHECK_EVERY = 10 * 60_000;

/**
 * Keeps an open tab on the current build (lib/stale-build.ts):
 *  - a code file that fails to load reloads into the new build;
 *  - coming back to the tab checks for a newer deploy, and once there is
 *    one, the next link tap is a full page load instead of an in-app one,
 *    so the new page's code always comes from the same build.
 */
export function StaleBuildGuard() {
  useEffect(() => {
    const mine = pageBuild();
    let stale = false;
    let lastCheck = Date.now();

    const onError = (ev: ErrorEvent | Event) => {
      const t = ev.target as HTMLScriptElement | HTMLLinkElement | null;
      const src = t && "src" in t && t.src ? t.src : t && "href" in t ? (t as HTMLLinkElement).href : "";
      if (src && /\/_next\/static\//.test(src)) {
        reportClientError("chunk-404", { name: "ChunkLoadError", message: src.replace(location.origin, "") });
        if (navigator.onLine) reloadForNewBuild();
      }
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      if (!isStaleBuildError(ev.reason)) return;
      reportClientError("chunk-rejection", ev.reason);
      if (navigator.onLine) reloadForNewBuild();
    };

    async function check() {
      if (!mine || stale || !navigator.onLine) return;
      lastCheck = Date.now();
      try {
        const res = await fetch("/api/build", { cache: "no-store" });
        const { dpl } = (await res.json()) as { dpl?: string | null };
        if (dpl && dpl !== mine) stale = true;
      } catch { /* offline or blocked: check next time */ }
    }
    const onVisible = () => { if (document.visibilityState === "visible" && Date.now() - lastCheck > 60_000) void check(); };
    // A newer build is out: let the browser load the next page for real.
    const onClick = (ev: MouseEvent) => {
      if (!stale || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      const a = (ev.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      ev.preventDefault();
      ev.stopPropagation();
      window.location.assign(a.href);
    };

    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onRejection);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("click", onClick, true);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void check(); }, CHECK_EVERY);
    // The app may have opened on the saved Today (public/sw.js, launchToday):
    // look for a newer build soon after launch, not ten minutes later.
    const first = navigator.serviceWorker?.controller ? window.setTimeout(() => void check(), 4000) : 0;
    return () => {
      window.removeEventListener("error", onError, true);
      window.removeEventListener("unhandledrejection", onRejection);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("click", onClick, true);
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, []);
  return null;
}
