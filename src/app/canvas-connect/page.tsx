"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "@/components/icons";
import { DocketWordmark } from "@/components/logo";

const KEY = "docket-canvas-handoff";

/**
 * Where the "Connect Docket" bookmark lands when no Docket tab opened Canvas
 * (a renewal, or Canvas opened by hand). The token arrives in the URL
 * fragment, which browsers never send to a server; it's cleared from the
 * address bar right away and kept only in this tab's session storage until
 * it's connected (across a log-in, if needed).
 */
export default function CanvasHandoffPage() {
  const router = useRouter();
  const [state, setState] = useState<{ kind: "working" | "done" | "error"; text: string }>({ kind: "working", text: "Connecting your Canvas…" });

  useEffect(() => {
    let params = new URLSearchParams(window.location.hash.slice(1));
    if (params.toString()) {
      try { sessionStorage.setItem(KEY, params.toString()); } catch { /* fine */ }
      history.replaceState(null, "", "/canvas-connect");
    } else {
      try { params = new URLSearchParams(sessionStorage.getItem(KEY) ?? ""); } catch { /* fine */ }
    }
    const token = params.get("token");
    const host = params.get("host");
    const finish = (kind: "done" | "error", text: string) => {
      try { sessionStorage.removeItem(KEY); } catch { /* fine */ }
      setState({ kind, text });
    };
    if (params.get("error")) { finish("error", "Your school doesn't let Docket make a Canvas key automatically. The guided steps in Settings work instead."); return; }
    if (!token || !host) { finish("error", "Nothing to connect. Click Connect Docket on your Canvas page."); return; }
    (async () => {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: host, token, ...(params.get("expires") ? { expiresOn: params.get("expires") } : {}) }),
      });
      if (res.status === 401) { router.replace("/login?next=/canvas-connect"); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { finish("error", data.error ?? "Couldn't connect to Canvas."); return; }
      finish("done", "Canvas is connected.");
      setTimeout(() => router.replace("/today"), 1400);
    })().catch(() => finish("error", "Couldn't reach Docket. Check your connection and click Connect Docket again."));
  }, [router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background px-6 text-center">
      <DocketWordmark size={30} />
      <div role="status" className="flex flex-col items-center gap-4">
        <span className={`flex size-14 items-center justify-center rounded-full ${state.kind === "done" ? "bg-success text-white" : "bg-overlay-hover"}`}>
          {state.kind === "working" ? <Loader2 className="size-6 animate-spin" /> : state.kind === "done" ? <Check className="size-7" weight="bold" /> : <span className="text-[22px] font-semibold">!</span>}
        </span>
        <p className="max-w-[420px] text-[20px] font-semibold tracking-tight text-foreground">{state.text}</p>
        {state.kind === "error" && <Link href="/settings" className="text-[15px] font-medium text-accent hover:underline">Open Settings</Link>}
      </div>
    </main>
  );
}
