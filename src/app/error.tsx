"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { StatusPage } from "@/components/status-page/status-page";
import { isStaleBuildError, reloadForNewBuild, reportClientError } from "@/lib/stale-build";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

/**
 * A page that failed to load. Most often (Dec 11 investigation) an open tab
 * was on an older build after a deploy and a piece of its code was gone:
 * that reloads straight into the new build ("Updating Docket"). Offline says
 * so and carries on when the connection is back. Anything else is reported
 * (/api/client-error) and retries by itself every 20s.
 */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const stale = isStaleBuildError(error);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [seconds, setSeconds] = useState(20);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    reportClientError(stale ? "boundary-stale-build" : "boundary", error, error.digest);
    if (stale && navigator.onLine) {
      const t = setTimeout(() => setReloading(reloadForNewBuild()), 0);
      return () => clearTimeout(t);
    }
  }, [error, stale]);

  // Back online: try again at once.
  useEffect(() => {
    if (!online) return;
    const t = setTimeout(() => (stale ? setReloading(reloadForNewBuild()) : retry()), 0);
    return () => clearTimeout(t);
    // Only when the connection comes back, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  useEffect(() => {
    if (reloading) return;
    const id = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          if (stale) window.location.reload();
          else retry();
          return 20;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [retry, stale, reloading]);

  if (reloading) return <StatusPage code="One sec." title="Updating Docket" body="A newer version of Docket is out. Loading it now." />;

  return (
    <StatusPage
      code="Hmm."
      title={!online ? "You're offline" : "This page didn't load"}
      body={
        <>
          {!online ? "Docket picks up where you left off as soon as you're back online. " : "Your assignments are fine. "}
          Trying again in <span className="font-semibold tabular-nums text-foreground">{seconds}s</span>.
        </>
      }
    >
      <button onClick={() => (stale ? window.location.reload() : retry())} className="glass-tint rounded-full px-5 py-2.5 text-[14px] font-semibold text-accent-foreground">
        Try again now
      </button>
    </StatusPage>
  );
}
