"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { AlertTriangle, KeyRound, Loader2, RefreshCw } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";
import { cn } from "@/lib/utils";
import { usePromptTurn } from "@/lib/prompt-queue";

const SEEN = "docket-canvas-alert-seen";

/**
 * Canvas trouble, on every page, impossible to miss. Any sync problem (the
 * token died, syncs fail, or nothing came in for a day) is a red liquid
 * glass bar pinned above the page (it never scrolls away), with a Fix now
 * button that replaces the token right here in a window: no trip to
 * Settings. A dead or failing token also opens that window once a visit.
 */
export function CanvasTokenBar() {
  const { data: me, mutate } = useMe();
  const path = usePathname();
  const c = me?.canvasConnection;
  const dead = canvasTokenDead(c);
  const failing = !dead && c?.lastSyncStatus === "error";
  const stale = !dead && !failing && !!c?.lastSyncedAt && DateTime.fromISO(c.lastSyncedAt) < DateTime.now().minus({ hours: 24 });
  const [retrying, setRetrying] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  // Opened by itself (once a visit) it waits its turn behind other windows;
  // Fix now opens it straight away.
  const [auto, setAuto] = useState(false);
  const inSettings = path.startsWith("/settings");
  const show = !!c && !inSettings && (dead || failing || stale);

  // A broken token opens the fix window by itself, once per visit.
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
  const closeFix = (v: boolean) => {
    setFixOpen(v);
    if (!v) {
      setAuto(false);
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {}
    }
  };

  async function retry() {
    setRetrying(true);
    try {
      const res = await fetch("/api/canvas/sync?force=1", { method: "POST" });
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
      if (res.ok) toast.success("Canvas synced");
      else setFixOpen(true);
    } finally {
      setRetrying(false);
    }
  }

  const autoTurn = usePromptTurn("canvas-fix", auto && show, "urgent");
  if (!show || !c) return null;
  const since = c.lastSyncedAt ? DateTime.fromISO(c.lastSyncedAt).toRelative() : null;
  const title = dead ? "Canvas stopped syncing" : failing ? "Canvas sync is failing" : `Canvas hasn't synced since ${since}`;
  const body = dead
    ? `Your Canvas token expired${since ? `, so nothing has come in since ${since}` : ""}. New assignments and grades won't show up until you replace it.`
    : failing
      ? "Docket can't reach your Canvas right now, so new work and grades may be missing. A new token usually fixes it."
      : "What you see may be out of date. Try again, or replace your token if it keeps happening.";

  return (
    <>
      <div className="relative z-20 shrink-0 px-3 pt-2 md:px-6">
        <div role="alert" className="glass canvas-alert mx-auto flex max-w-[1180px] items-center gap-x-3 rounded-[22px] px-2.5 py-2 sm:px-4 sm:py-3.5">
          <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-danger text-white shadow-[0_6px_16px_-6px_rgba(220,38,38,0.8)] sm:size-11">
            {dead ? <KeyRound className="size-4 sm:size-5" /> : <AlertTriangle className="size-4 sm:size-5" />}
            <span className="canvas-alert-ping absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-white bg-danger" />
          </span>
          <p className="min-w-0 flex-1 text-[14px] leading-snug">
            <b className="line-clamp-2 block text-[14px] font-bold tracking-[-0.01em] text-danger sm:text-[17px]">{title}</b>
            {/* On phones the title alone is enough; Fix now explains the rest. */}
            <span className="font-medium text-foreground max-sm:hidden">{body}</span>
          </p>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!dead && (
              <button type="button" onClick={() => void retry()} disabled={retrying} aria-label="Try syncing again" className="glass-control flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[14px] font-semibold text-foreground sm:h-11 sm:px-4">
                {retrying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                <span className="max-sm:hidden">Try again</span>
              </button>
            )}
            <button type="button" onClick={() => setFixOpen(true)} className="flex h-9 items-center justify-center gap-2 rounded-full bg-danger px-3.5 text-[14px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(220,38,38,0.9)] transition-[scale,background-color] hover:bg-[#b91c1c] active:scale-[0.97] sm:h-11 sm:px-5 sm:text-[15px]">
              <KeyRound className="size-4 max-sm:hidden" /> Fix<span className="max-sm:hidden"> now</span>
            </button>
          </div>
        </div>
      </div>
      <CanvasFixDialog open={fixOpen || autoTurn} onOpenChange={closeFix} baseUrl={c.baseUrl} dead={dead} />
    </>
  );
}

/** Replace the Canvas token from any page: same steps as Settings. */
function CanvasFixDialog({ open, onOpenChange, baseUrl: start, dead }: { open: boolean; onOpenChange: (v: boolean) => void; baseUrl: string; dead: boolean }) {
  const { mutate } = useMe();
  const [baseUrl, setBaseUrl] = useState(start);
  const [token, setToken] = useState("");
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl || start, token, ...(expiresOn ? { expiresOn } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect");
      toast.success(`Canvas is back. Synced ${data.sync?.assignmentsFound ?? 0} assignments.`);
      setToken("");
      onOpenChange(false);
      await Promise.all([mutate(), globalMutate("/api/assignments")]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-danger text-white shadow-[0_8px_20px_-8px_rgba(220,38,38,0.9)]"><KeyRound className="size-6" /></span>
          <div className="min-w-0">
            <DialogTitle className="text-[22px]">{dead ? "Your Canvas token expired" : "Fix your Canvas connection"}</DialogTitle>
            <DialogDescription className="text-[14px] leading-relaxed">Make a new token and Docket picks up right where it left off. About a minute, and your classes, notes and progress stay as they are.</DialogDescription>
          </div>
        </div>
        <div className={cn("mt-4", busy && "pointer-events-none opacity-60")}>
          <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onConnect={() => void save()} onExpiresOnChange={setExpiresOn} submitLabel={busy ? "Saving…" : "Save new token"} />
        </div>
        <button type="button" onClick={() => onOpenChange(false)} className="mx-auto mt-2 block h-10 rounded-full px-5 text-[14px] font-semibold text-foreground-muted hover:text-foreground">Later</button>
      </DialogContent>
    </Dialog>
  );
}
