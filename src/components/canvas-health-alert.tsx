"use client";

import Link from "next/link";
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
  const show = Boolean(error || stale);

  async function retry() {
    setRetrying(true);
    try {
      await fetch("/api/canvas/sync", { method: "POST" });
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
    } finally {
      setRetrying(false);
    }
  }

  // Opens smoothly when sync starts failing (or a stale state loads in)
  // instead of shoving the page down in one frame.
  return (
    <AnimatePresence initial={false}>
      {show && (
        <Collapse key="canvas-health">
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[var(--radius-xl)] border border-danger/30 bg-danger/10 p-5 shadow-[0_10px_30px_-14px_var(--danger)] backdrop-blur-md">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-danger text-white shadow-md">
          {tokenProblem ? <KeyRound className="size-6" /> : <AlertTriangle className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-bold tracking-tight text-foreground">
            {tokenProblem ? "Your Canvas token expired, so assignments aren't syncing" : stale ? "Canvas hasn't synced in over a day" : "Canvas isn't syncing"}
          </p>
          <p className="mt-0.5 text-[13.5px] text-foreground-muted">
            {tokenProblem
              ? "Anything new from your teachers won't show up until you reconnect. It takes a minute in Settings."
              : `What you see here may be out of date${c.lastSyncedAt ? ` (last synced ${DateTime.fromISO(c.lastSyncedAt).toRelative()})` : ""}.`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!tokenProblem && (
            <button onClick={retry} disabled={retrying} className="glass-control flex h-10 items-center gap-1.5 rounded-[var(--radius-pill)] px-4 text-[13.5px] font-semibold text-foreground">
              {retrying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Try again
            </button>
          )}
          <Link href="/settings?tab=connections" className="flex h-10 items-center rounded-[var(--radius-pill)] bg-danger px-5 text-[13.5px] font-semibold text-white shadow-md transition-[filter] hover:brightness-110">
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
