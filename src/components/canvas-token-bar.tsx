"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DateTime } from "luxon";
import { mutate as globalMutate } from "swr";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { AlertTriangle, KeyRound, Loader2, RefreshCw } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";

const FIX = "/settings?tab=canvas&renew=1";

/**
 * Canvas trouble, on every page, impossible to miss:
 *  - token dead (expired or refused): a solid red bar, and once per visit a
 *    window that says what's wrong and opens the fix;
 *  - sync failing for another reason, or nothing synced in a day: an amber
 *    bar with Sync now.
 * Settings already shows the fix, so the bar stays off there.
 */
export function CanvasTokenBar() {
  const { data: me, mutate } = useMe();
  const path = usePathname();
  const c = me?.canvasConnection;
  const dead = canvasTokenDead(c);
  const failing = !dead && c?.lastSyncStatus === "error";
  const stale = !dead && !failing && !!c?.lastSyncedAt && DateTime.fromISO(c.lastSyncedAt) < DateTime.now().minus({ hours: 24 });
  const [retrying, setRetrying] = useState(false);
  const [modal, setModal] = useState(false);
  const inSettings = path.startsWith("/settings");

  useEffect(() => {
    if (!dead || inSettings) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("docket-canvas-dead-seen") === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setModal(true), 600);
    return () => clearTimeout(t);
  }, [dead, inSettings]);
  const closeModal = () => {
    setModal(false);
    try {
      sessionStorage.setItem("docket-canvas-dead-seen", "1");
    } catch {}
  };

  async function retry() {
    setRetrying(true);
    try {
      await fetch("/api/canvas/sync?force=1", { method: "POST" });
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
    } finally {
      setRetrying(false);
    }
  }

  if (!c || inSettings || (!dead && !failing && !stale)) return null;
  const since = c.lastSyncedAt ? DateTime.fromISO(c.lastSyncedAt).toRelative() : null;

  return (
    <>
      <div className="px-4 pt-3 md:px-8">
        {dead ? (
          <div role="alert" className="canvas-alert-urgent mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-4 gap-y-3 rounded-[20px] px-4 py-3.5 sm:px-5">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white/20">
              <KeyRound className="size-5" />
              <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-white canvas-alert-ping" />
            </span>
            <p className="min-w-[min(100%,15rem)] flex-1 text-[15px] leading-snug">
              <b className="block text-[16px] font-bold">Canvas stopped syncing</b>
              <span className="text-white/85">Your Canvas token expired{since ? ` and nothing has come in since ${since}` : ""}. New assignments and grades won&apos;t show up until you fix it.</span>
            </p>
            <Link href={FIX} className="flex h-11 shrink-0 items-center rounded-full bg-white px-5 text-[15px] font-bold text-[#b91c1c] shadow-md transition-transform active:scale-[0.97]">Fix now, 1 min</Link>
          </div>
        ) : (
          <div role="status" className="glass mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] border border-warning/40 px-4 py-2.5">
            <AlertTriangle className="size-5 shrink-0 text-warning" />
            <p className="min-w-[min(100%,14rem)] flex-1 text-[14px] text-foreground">
              <b className="font-semibold">{failing ? "Canvas sync failed." : `Canvas last synced ${since}.`}</b>
              <span className="text-foreground-muted"> What you see may be out of date.</span>
            </p>
            <button type="button" onClick={() => void retry()} disabled={retrying} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground">
              {retrying ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Sync now
            </button>
            <Link href="/settings?tab=canvas" className="flex h-9 items-center rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">Settings</Link>
          </div>
        )}
      </div>

      <Dialog open={modal} onOpenChange={(v) => !v && closeModal()}>
        <DialogContent className="max-w-md text-center">
          <span className="mx-auto mt-2 grid size-16 place-items-center rounded-full bg-danger text-white shadow-lg"><KeyRound className="size-8" /></span>
          <DialogTitle className="mt-3 text-[24px]">Canvas stopped syncing</DialogTitle>
          <DialogDescription className="text-[15px] leading-relaxed">
            Your Canvas token expired, so Docket can&apos;t see new assignments, due dates or grades. Anything your teachers post now won&apos;t show up here until you paste a new token. It takes about a minute.
          </DialogDescription>
          <div className="mt-4 flex flex-col gap-2">
            <Link href={FIX} onClick={closeModal} className="glass-tint flex h-12 items-center justify-center rounded-full text-[16px] font-bold text-accent-foreground">Fix it now</Link>
            <button type="button" onClick={closeModal} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:text-foreground">Later</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
