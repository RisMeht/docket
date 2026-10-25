"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight } from "@/components/icons";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";

export default function OnboardingPage() {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function connect(event: FormEvent) {
    event.preventDefault();
    if (connecting || !baseUrl || token.trim().length < 20) return;
    setError(null);
    setConnecting(true);
    try {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect");
      toast.success(`${data.sync.assignmentsFound} assignments imported`);
      setToken("");
      router.push("/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="my-auto w-full max-w-lg shrink-0 py-2">
      <section className="glass rounded-[var(--radius-xl)] p-5 sm:p-6">
        <header className="mb-5">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-foreground">Connect Canvas</h1>
          {!baseUrl && <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">Bring your classes and assignments into Docket. We&apos;ll guide you through it.</p>}
        </header>
        {connecting && <CanvasSyncProgress />}
        <form onSubmit={connect} className={connecting ? "hidden" : "flex flex-col gap-4"}>
          <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} autoFocusUrl />
          {error && <p role="alert" className="text-[14px] leading-relaxed text-danger">{error}</p>}
        </form>
      </section>
      <button type="button" onClick={() => router.push("/today")} disabled={connecting} className="glass-control mx-auto mt-4 flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-foreground-muted transition-colors hover:text-foreground disabled:opacity-50">
        Skip for now <ArrowRight className="size-3.5" />
      </button>
    </div>
  );
}
