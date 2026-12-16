"use client";

import { enterApp } from "@/lib/enter-app";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";

/** `link`: a quiet text link (log-in only, for accounts first made with Canvas). */
export function CanvasButton({ link = false }: { link?: boolean } = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || !baseUrl || token.trim().length < 20) return;
    setError(null);
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch("/api/auth/canvas", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, token, timezone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't sign in with Canvas");
      setToken("");
      enterApp(router, "/today");
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setLoading(false); }
  }

  return (
    <>
      {link ? <button type="button" onClick={() => setOpen(true)} className="font-medium text-accent hover:text-accent-hover">Log in with Canvas</button> : <button type="button" onClick={() => setOpen(true)} className="canvas-signin-button flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 text-[14px] font-medium text-foreground transition-colors hover:bg-overlay-hover">
        <GraduationCap className="size-[18px] text-accent" />Continue with Canvas
      </button>}
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value && !loading) { setToken(""); setError(null); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Connect your Canvas</DialogTitle><DialogDescription className={baseUrl ? "sr-only" : undefined}>Find your school. We&apos;ll guide you from there.</DialogDescription></DialogHeader>
          {loading && <CanvasSyncProgress />}
          <form onSubmit={submit} className={loading ? "hidden" : "flex flex-col gap-4"}>
            <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} autoFocusUrl mode="signin" />
            {error && <p role="alert" className="text-[14px] leading-relaxed text-danger">{error}</p>}
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
