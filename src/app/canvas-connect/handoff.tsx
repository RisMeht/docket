"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "@/components/icons";
import { CONNECT_CHANNEL } from "@/lib/canvas/connect-ladder";
import { track } from "@/lib/marketing-analytics";

const KEY = "docket-canvas-handoff";

/**
 * Where the "Connect Docket" bookmark lands when no Docket tab answered it
 * (Canvas opened by hand, or a renewal). The bookmark POSTed the key to
 * /api/canvas/bookmark, which keeps it sealed in a short-lived cookie;
 * this page claims it with the student's Docket session (after a log-in,
 * if needed). Then it tells an open onboarding or Settings tab, which
 * carries on into Building.
 */
export function CanvasHandoff() {
  const router = useRouter();
  const [state, setState] = useState<{ kind: "working" | "done" | "error"; text: string }>({ kind: "working", text: "Connecting your Canvas…" });

  useEffect(() => {
    const fail = (text: string) => setState({ kind: "error", text });
    if (new URLSearchParams(window.location.search).get("error")) {
      fail("Canvas didn't hand over a key. Go back to Docket and use an access key: it takes about a minute.");
      return;
    }
    // Bookmarks saved before 3.8.2 could pass the key in the URL fragment
    // (never sent to a server) when Docket's script couldn't load. Clear it
    // from the address bar at once and connect it the old way.
    const legacy = new URLSearchParams(window.location.hash.slice(1));
    if (legacy.toString()) {
      try { sessionStorage.setItem(KEY, legacy.toString()); } catch { /* fine */ }
      history.replaceState(null, "", "/canvas-connect");
    }
    let saved = new URLSearchParams();
    try { saved = new URLSearchParams(sessionStorage.getItem(KEY) ?? ""); } catch { /* fine */ }

    (async () => {
      const token = saved.get("token");
      const res = token
        ? await fetch("/api/canvas/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: saved.get("host"), token, background: true, ...(saved.get("expires") ? { expiresOn: saved.get("expires") } : {}) }) })
        : await fetch("/api/canvas/bookmark/claim", { method: "POST" });
      if (res.status === 401) { router.replace("/login?next=/canvas-connect"); return; }
      try { sessionStorage.removeItem(KEY); } catch { /* fine */ }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 404) { fail("Nothing to connect yet. On your Canvas, click Connect Docket in your bookmarks bar."); return; }
      if (!res.ok) { fail(data.error ?? "Couldn't connect to Canvas."); return; }
      track("canvas_connect_success", { method: "bookmark" });
      // An onboarding or Settings tab waiting on the bookmark takes it from
      // here; otherwise go to Today.
      let answered = false;
      let channel: BroadcastChannel | null = null;
      try {
        channel = new BroadcastChannel(CONNECT_CHANNEL);
        channel.onmessage = (e) => { if (e.data?.type === "waiting") answered = true; };
        channel.postMessage({ type: "connected" });
      } catch { /* old browser: just go on */ }
      await new Promise((r) => setTimeout(r, 700));
      channel?.close();
      if (answered) {
        setState({ kind: "done", text: "Canvas is connected. Head back to your Docket tab." });
        window.close();
        return;
      }
      setState({ kind: "done", text: "Canvas is connected." });
      setTimeout(() => router.replace("/today"), 1400);
    })().catch(() => fail("Couldn't reach Docket. Check your connection, then click Connect Docket on Canvas again."));
  }, [router]);

  return (
    <div role="status" className="pub-status glass flex flex-col items-center gap-4">
      <span className={`flex size-14 items-center justify-center rounded-full ${state.kind === "done" ? "bg-[#16a34a] text-white" : state.kind === "error" ? "bg-[#fde8e8] text-[#c53030]" : "bg-[rgb(27_118_208/.1)] text-[var(--v2-blue)]"}`}>
        {state.kind === "working" ? <Loader2 className="size-6 animate-spin" /> : state.kind === "done" ? <Check className="size-7" weight="bold" /> : <span className="text-[22px] font-semibold">!</span>}
      </span>
      <p className="max-w-[420px] text-[20px] font-semibold tracking-tight">{state.text}</p>
      {state.kind === "error" && <Link href="/settings" className="v2-link text-[15px] font-medium">Open Settings</Link>}
    </div>
  );
}
