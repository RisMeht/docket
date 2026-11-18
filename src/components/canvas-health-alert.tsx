"use client";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { DateTime } from "luxon";
import { AlertTriangle, KeyRound, RefreshCw, Loader2 } from "@/components/icons";
import { mutate as globalMutate } from "swr";
import { useMe } from "@/lib/hooks";

const AUTH_ERROR = /401|403|invalid.*token|token.*(invalid|expired|revoked)|unauthori[sz]ed|expired|access token|reconnect/i;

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
  const tokenProblem = !!error && AUTH_ERROR.test(error);
  const stale = !error && c.lastSyncedAt && DateTime.fromISO(c.lastSyncedAt) < DateTime.now().minus({ hours: 24 });
  // Personal tokens end on the date the student picked in Canvas (some
  // schools cap it at 30 days). Warn calmly a few days ahead.
  const ends = c.connectionSource === "token" && c.tokenExpiresAt ? DateTime.fromISO(c.tokenExpiresAt) : null;
  const endingSoon = !error && !stale && !!ends && ends.diffNow("days").days <= 5;
  const show = Boolean(error || stale || endingSoon);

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
            <Link href="/settings?tab=connections" className="glass-tint flex h-10 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-semibold text-accent-foreground">Renew now</Link>
          </motion.div>
        </Collapse>
      )}
      {show && !endingSoon && (
        <Collapse key="canvas-health">
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="relative overflow-hidden rounded-[var(--radius-xl)] border border-danger/30 bg-danger/10 p-5 backdrop-blur-md refined:border-[var(--refined-line)] refined:bg-[color-mix(in_srgb,var(--surface-glass)_92%,var(--surface))] refined:px-5 refined:py-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-danger text-white shadow-md refined:size-10 refined:rounded-full refined:bg-danger-soft refined:text-danger refined:shadow-none refined:max-sm:hidden">
          {tokenProblem ? <KeyRound className="size-6" /> : <AlertTriangle className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-semibold tracking-tight text-foreground refined:text-[16px]">
            {tokenProblem ? "Your Canvas token expired, so assignments aren't syncing" : stale ? "Canvas hasn't synced in over a day" : "Canvas isn't syncing"}
          </p>
          <p className="mt-0.5 text-[14px] text-foreground-muted">
            {tokenProblem
              ? "Anything new from your teachers won't show up until you reconnect. It takes a minute in Settings."
              : `What you see here may be out of date${c.lastSyncedAt ? ` (last synced ${DateTime.fromISO(c.lastSyncedAt).toRelative()})` : ""}.`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!tokenProblem && (
            <button onClick={retry} disabled={retrying} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground">
              {retrying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Try again
            </button>
          )}
          <Link href="/settings?tab=connections" className="flex h-10 items-center rounded-full bg-danger px-5 text-[14px] font-semibold text-white shadow-md transition-[filter] hover:brightness-110 refined:bg-foreground refined:text-background refined:shadow-none">
            {tokenProblem ? "Reconnect Canvas" : "Open Settings"}
          </Link>
        </div>
      </div>
    </motion.div>
        </Collapse>
      )}
    </AnimatePresence>
  );
}
