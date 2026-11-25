"use client";

import { cn } from "@/lib/utils";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { DateTime } from "luxon";
import { AlertTriangle, KeyRound, RefreshCw, Loader2 } from "@/components/icons";
import { mutate as globalMutate } from "swr";
import { useMe } from "@/lib/hooks";
import { CANVAS_AUTH_ERROR, canvasTokenDead } from "@/lib/canvas-auth-error";


/**
 * A big, can't-miss warning on Today when Canvas stops syncing — most
 * often because the access token expired — so nobody trusts a stale list.
 */
export function CanvasHealthAlert() {
  const { data: me, mutate } = useMe();
  const [retrying, setRetrying] = useState(false);
  const c = me?.canvasConnection;
  if (!c) return <AnimatePresence initial={false} />;
  const error = c.lastSyncStatus === "error" ? (c.lastSyncError ?? "Sync failed") : null;
  const tokenProblem = canvasTokenDead(c) || (!!error && CANVAS_AUTH_ERROR.test(error));
  const stale = !error && c.lastSyncedAt && DateTime.fromISO(c.lastSyncedAt) < DateTime.now().minus({ hours: 24 });
  // Personal tokens end on the date the student picked in Canvas (some
  // schools cap it at 30 days). Warn calmly a few days ahead.
  const ends = c.connectionSource === "token" && c.tokenExpiresAt ? DateTime.fromISO(c.tokenExpiresAt) : null;
  const endingSoon = !error && !stale && !!ends && ends > DateTime.now() && ends.diffNow("days").days <= 5;
  // Failures and stale syncs show in the bar on every page (CanvasTokenBar).
  const show = false && Boolean(error || stale || endingSoon || tokenProblem);

  async function retry() {
    setRetrying(true);
    try {
      await fetch("/api/canvas/sync?force=1", { method: "POST" });
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
    } finally {
      setRetrying(false);
    }
  }

  // Opens smoothly when sync starts failing (or a stale state loads in)
  // instead of shoving the page down in one frame.
  return (
    <AnimatePresence initial={false}>
      {endingSoon && ends && (
        <Collapse key="canvas-renew">
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
            className="glass relative flex flex-col gap-4 rounded-[var(--radius-xl)] p-5 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-warning-soft text-warning"><KeyRound className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold tracking-tight text-foreground">
                {ends.diffNow("days").days <= 1 ? "Your Canvas connection ends tomorrow" : `Your Canvas connection ends ${ends.toFormat("cccc, MMM d")}`}
              </p>
              <p className="mt-0.5 text-[14px] text-foreground-muted">Make a new token before then so nothing stops syncing. It takes about a minute, and Docket walks you through it.</p>
            </div>
            <Link href="/settings?tab=canvas&renew=1" className="glass-tint flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-semibold text-accent-foreground">Renew now</Link>
          </motion.div>
        </Collapse>
      )}
      {show && !endingSoon && (
        <Collapse key="canvas-health">
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className={cn("glass relative overflow-hidden rounded-[var(--radius-xl)]", tokenProblem ? "px-5 py-4" : "px-4 py-2.5")}>
      {tokenProblem ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger max-sm:hidden">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold tracking-tight text-foreground">Your Canvas token expired, so new assignments aren&apos;t coming in</p>
            <p className="mt-0.5 text-[14px] text-foreground-muted">Anything new from your teachers won&apos;t show up until you reconnect. Paste a new token in Settings and you&apos;re back. It takes about a minute.</p>
          </div>
          <Link href="/settings?tab=canvas&renew=1" className="glass-tint flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-semibold text-accent-foreground">
            Get a new token
          </Link>
        </div>
      ) : (
        // Out of date, but nothing is broken: one quiet line with the fix.
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <AlertTriangle className="size-4 shrink-0 text-warning" />
          <p className="min-w-[min(100%,15rem)] flex-1 text-[14px] text-foreground">
            <span className="font-semibold">{c.lastSyncedAt ? `Canvas last synced ${DateTime.fromISO(c.lastSyncedAt).toRelative()}.` : "Canvas isn't syncing."}</span>
            <span className="text-foreground-muted"> What you see may be out of date.</span>
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <button onClick={retry} disabled={retrying} className="glass-control flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
              {retrying ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Sync now
            </button>
            <Link href="/settings?tab=connections" className="flex h-8 items-center rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
              Settings
            </Link>
          </div>
        </div>
      )}
    </motion.div>
        </Collapse>
      )}
    </AnimatePresence>
  );
}
