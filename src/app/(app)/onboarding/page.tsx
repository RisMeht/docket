"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, GraduationCap } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { useMe } from "@/lib/hooks";

export default function OnboardingPage() {
  const router = useRouter();
  const { data: me } = useMe();
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);

  async function connect() {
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
      router.push("/today");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-[var(--radius-lg)] bg-accent-soft">
            <GraduationCap className="size-6 text-accent" />
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight">
            Welcome{me?.user?.name ? `, ${me.user.name.split(" ")[0]}` : ""}.
          </h1>
          <p className="mt-2 text-sm text-foreground-subtle">
            Connect Canvas and Docket will pull in your courses and assignments in a few seconds.
          </p>
        </div>

        <div className="glass relative flex flex-col gap-4 rounded-[var(--radius-xl)] p-6">
          {connecting ? (
            <CanvasSyncProgress />
          ) : (
            <>
              <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} autoFocusUrl />
              <Button onClick={connect} disabled={!baseUrl || !token} size="lg">
                Connect Canvas
              </Button>
            </>
          )}
        </div>

        <button
          onClick={() => router.push("/today")}
          className="mx-auto mt-5 flex items-center gap-1 text-[13px] text-foreground-subtle transition-colors hover:text-foreground-muted"
        >
          Skip for now <ArrowRight className="size-3" />
        </button>
      </div>
    </div>
  );
}
