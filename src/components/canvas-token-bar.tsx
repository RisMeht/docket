"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { AlertTriangle, KeyRound, Loader2, RefreshCw, X } from "@/components/icons";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";
import { cn } from "@/lib/utils";
import { usePromptTurn } from "@/lib/prompt-queue";
import { openCanvasConnect, useCanvasConnectRequest } from "@/lib/canvas/connect-store";

const SEEN = "docket-canvas-alert-seen";
const LATER = "docket-canvas-renew-later";
const noSubscribe = () => () => {};
const today = () => new Date().toDateString();
const readLater = () => { try { return localStorage.getItem(LATER) === today(); } catch { return false; } };

/**
 * Canvas trouble, on every page, impossible to miss. The connection died,
 * syncs fail, nothing came in for a day, or the key ends within 5 days: a
 * glass bar pinned above the page with one button, Reconnect. It opens the
 * same connect window as everywhere else (CanvasConnectHost), and the
 * extension does the rest. A dead connection also opens that window once a
 * visit.
 */
export function CanvasTokenBar() {
  const { data: me, mutate } = useMe();
  const path = usePathname();
  const c = me?.canvasConnection;
  const dead = canvasTokenDead(c);
  const failing = !dead && c?.lastSyncStatus === "error";
  const stale = !dead && !failing && !!c?.lastSyncedAt && DateTime.fromISO(c.lastSyncedAt) < DateTime.now().minus({ hours: 24 });
  const ends = !dead && c?.connectionSource === "token" && c.tokenExpiresAt ? DateTime.fromISO(c.tokenExpiresAt) : null;
  const laterStored = useSyncExternalStore(noSubscribe, readLater, () => false);
  const [snoozed, setSnoozed] = useState(false);
  const ending = !failing && !stale && !!ends && ends > DateTime.now() && ends.diffNow("days").days <= 5 && !snoozed && !laterStored;
  const [retrying, setRetrying] = useState(false);
  const req = useCanvasConnectRequest();
  // Opened by itself (once a visit) it waits its turn behind other windows;
  // Reconnect opens it straight away.
  const [auto, setAuto] = useState(false);
  const [autoOpened, setAutoOpened] = useState(false);
  const inSettings = path.startsWith("/settings");
  const show = !!c && !inSettings && (dead || failing || stale || ending);

  // A broken connection opens the connect window by itself, once per visit.
  useEffect(() => {
    if (!(dead || failing) || inSettings) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN) === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setAuto(true), 600);
    return () => clearTimeout(t);
  }, [dead, failing, inSettings]);
  const autoTurn = usePromptTurn("canvas-fix", auto && show, "urgent");
  useEffect(() => {
    if (!autoTurn || autoOpened) return;
    try { sessionStorage.setItem(SEEN, "1"); } catch {}
    const t = setTimeout(() => { setAutoOpened(true); openCanvasConnect({ why: "reconnect", autoStart: false }); }, 0);
    return () => clearTimeout(t);
  }, [autoTurn, autoOpened]);
  // Closing the window hands the turn back.
  useEffect(() => {
    if (!autoOpened || req) return;
    const t = setTimeout(() => { setAutoOpened(false); setAuto(false); }, 0);
    return () => clearTimeout(t);
  }, [autoOpened, req]);

  async function retry() {
    setRetrying(true);
    try {
      const res = await fetch("/api/canvas/sync?force=1", { method: "POST" });
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
      if (res.ok) toast.success("Canvas synced");
      else openCanvasConnect({ why: "reconnect" });
    } finally {
      setRetrying(false);
    }
  }

  if (!show || !c) return null;
  const since = c.lastSyncedAt ? DateTime.fromISO(c.lastSyncedAt).toRelative() : null;
  // Ending soon is a heads-up, not an emergency: calm colors, can wait a day.
  const calm = ending && !dead;
  const title = dead ? "Canvas stopped syncing" : failing ? "Canvas sync is failing" : stale ? `Canvas hasn't synced since ${since}` : ends && ends.diffNow("days").days <= 1 ? "Your Canvas connection ends tomorrow" : `Your Canvas connection ends ${ends?.toFormat("cccc")}`;
  const body = dead
    ? `Your Canvas connection expired${since ? `, so nothing has come in since ${since}` : ""}. Reconnect and the Docket extension does the rest.`
    : failing
      ? "Docket can't reach your Canvas right now, so new work and grades may be missing. Reconnecting usually fixes it."
      : stale
        ? "What you see may be out of date. Try again, or reconnect if it keeps happening."
        : "Reconnect now and nothing stops syncing. It takes a few seconds.";

  function later() {
    try { localStorage.setItem(LATER, today()); } catch {}
    setSnoozed(true);
  }

  return (
    <div className="relative z-20 shrink-0 px-3 pt-2 md:px-6">
      <div role={calm ? "status" : "alert"} className={cn("glass mx-auto flex max-w-[1180px] items-center gap-x-3 rounded-[22px] px-2.5 py-2 sm:px-4 sm:py-3.5", !calm && "canvas-alert")}>
        <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-full text-white sm:size-11", calm ? "bg-warning shadow-[0_6px_16px_-6px_rgba(217,119,6,0.7)]" : "bg-danger shadow-[0_6px_16px_-6px_rgba(220,38,38,0.8)]")}>
          {dead || calm ? <KeyRound className="size-4 sm:size-5" /> : <AlertTriangle className="size-4 sm:size-5" />}
          {!calm && <span className="canvas-alert-ping absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-white bg-danger" />}
        </span>
        <p className="min-w-0 flex-1 text-[14px] leading-snug">
          <b className={cn("line-clamp-2 block text-[14px] font-bold tracking-[-0.01em] sm:text-[17px]", calm ? "text-foreground" : "text-danger")}>{title}</b>
          {/* On phones the title alone is enough; Reconnect explains the rest. */}
          <span className="font-medium text-foreground max-sm:hidden">{body}</span>
        </p>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {(failing || stale) && (
            <button type="button" onClick={() => void retry()} disabled={retrying} aria-label="Try syncing again" className="glass-control flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[14px] font-semibold text-foreground sm:h-11 sm:px-4">
              {retrying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              <span className="max-sm:hidden">Try again</span>
            </button>
          )}
          <button type="button" onClick={() => openCanvasConnect({ why: "reconnect" })} className={cn("flex h-9 items-center justify-center gap-2 rounded-full px-3.5 text-[14px] font-bold transition-[scale,background-color,filter] active:scale-[0.97] sm:h-11 sm:px-5 sm:text-[15px]", calm ? "glass-tint text-accent-foreground" : "bg-danger text-white shadow-[0_8px_20px_-8px_rgba(220,38,38,0.9)] hover:bg-[#b91c1c]")}>
            <RefreshCw className="size-4 max-sm:hidden" /> Reconnect
          </button>
          {calm && (
            <button type="button" onClick={later} aria-label="Remind me tomorrow" className="grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted hover:bg-overlay-hover hover:text-foreground sm:size-11">
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
