"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Link2, RefreshCw } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SettingsCanvasConnect } from "@/components/canvas/settings-canvas-connect";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";
import { CONNECT_PARAM, closeCanvasConnect, openCanvasConnect, useCanvasConnectRequest, type ConnectWhy } from "@/lib/canvas/connect-store";
import { cn } from "@/lib/utils";

/**
 * The one Canvas connect window. Every Connect / Reconnect / Fix button in
 * Docket opens this (openCanvasConnect), so a student always meets the same
 * steps: the extension does it in one click, the Connect Docket bookmark
 * takes over where extensions are blocked, and a short guide for making a
 * key by hand comes last. Mounted once, in the app layout.
 */
export function CanvasConnectHost() {
  const req = useCanvasConnectRequest();
  const { data: me, mutate } = useMe();
  const c = me?.canvasConnection ?? null;
  const why: ConnectWhy = req?.why ?? (!c ? "connect" : c.connectionSource === "extension" ? "upgrade" : "reconnect");

  async function connected() {
    closeCanvasConnect();
    toast.success(why === "connect" ? "Canvas connected" : "Canvas is back. Everything's syncing again.");
    await Promise.all([mutate(), globalMutate("/api/assignments"), globalMutate("/api/courses")]);
  }

  const words = copyFor(why, c);
  return (
    <>
      <Suspense fallback={null}><ConnectParam /></Suspense>
      <Dialog open={!!req} onOpenChange={(v) => { if (!v) closeCanvasConnect(); }}>
        <DialogContent className="max-w-lg" detents>
          <div className="flex items-start gap-3">
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-white", words.tone === "danger" ? "bg-danger shadow-[0_8px_20px_-8px_rgba(220,38,38,0.9)]" : "bg-accent shadow-[0_8px_20px_-8px_rgba(27,118,208,0.8)]")}>
              {why === "connect" ? <Link2 className="size-5" /> : <RefreshCw className="size-5" />}
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-[21px]">{words.title}</DialogTitle>
              <DialogDescription className="text-[14px] leading-relaxed">{words.body}</DialogDescription>
            </div>
          </div>
          {req && (
            <div className="mt-4">
              <SettingsCanvasConnect
                key={req.n}
                currentBaseUrl={why === "connect" ? null : c?.baseUrl}
                email={me?.user?.email}
                autoStart={why !== "connect" && req.autoStart}
                onConnected={() => void connected()}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function copyFor(why: ConnectWhy, c: { tokenExpiresAt?: string | null; lastSyncStatus: string | null; lastSyncError: string | null; connectionSource: string } | null): { title: string; body: ReactNode; tone: "danger" | "accent" } {
  if (why === "connect") return { title: "Connect Canvas", body: "Every assignment, what's missing, what's done and your grades, kept up to date by itself.", tone: "accent" };
  if (why === "upgrade") return { title: "Connect Canvas fully", body: "One click and Docket can also show teacher comments and what you turned in.", tone: "accent" };
  const dead = canvasTokenDead(c);
  const ends = c?.tokenExpiresAt ? DateTime.fromISO(c.tokenExpiresAt) : null;
  if (!dead && ends && ends > DateTime.now()) {
    return { title: "Reconnect Canvas", body: `Your Canvas connection ends ${ends.toFormat("cccc, MMM d")}. Reconnect now and nothing stops syncing. Your classes, notes and progress stay as they are.`, tone: "accent" };
  }
  if (dead) return { title: "Reconnect Canvas", body: "Your Canvas connection expired. Reconnecting takes a few seconds, and your classes, notes and progress stay as they are.", tone: "danger" };
  return { title: "Reconnect Canvas", body: "Docket hasn't heard from your Canvas lately. Reconnect and everything syncs again. Your classes, notes and progress stay as they are.", tone: "accent" };
}

/** ?connect=canvas on any app page opens the window (emails, the assistant,
 * broadcasts), then leaves the address clean. */
function ConnectParam() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (params.get(CONNECT_PARAM) !== "canvas") return;
    openCanvasConnect();
    const rest = new URLSearchParams(params.toString());
    rest.delete(CONNECT_PARAM);
    const q = rest.toString();
    router.replace(q ? `${path}?${q}` : path, { scroll: false });
  }, [params, path, router]);
  return null;
}

/** A Connect Canvas button that opens the one connect window. */
export function ConnectCanvasButton({ children = "Connect Canvas", why, className }: { children?: ReactNode; why?: ConnectWhy; className?: string }) {
  return (
    <button type="button" onClick={() => openCanvasConnect(why ? { why } : {})} className={className}>
      {children}
    </button>
  );
}
