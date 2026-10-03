"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";

// Mirrors the server-only CANVAS_OAUTH_* vars (see src/lib/canvas/oauth.ts)
// — set alongside them, true only once a school's Canvas admin has
// actually registered a Developer Key for Docket. Until then this button
// falls back to the manual access-token flow below, which works
// everywhere with no setup on the school's end.
const OAUTH_ENABLED = process.env.NEXT_PUBLIC_CANVAS_OAUTH_ENABLED === "true";

export function CanvasButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (OAUTH_ENABLED) {
    return (
      <motion.a
        href={`/api/auth/canvas/oauth?tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`}
        whileTap={{ scale: 0.97 }}
        whileHover={{ scale: 1.01 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 text-[14px] font-medium text-foreground transition-colors hover:bg-overlay-hover"
      >
        <GraduationCap className="size-[18px] text-accent" />
        Continue with Canvas
      </motion.a>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch("/api/auth/canvas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, token, timezone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't sign in with Canvas");
      router.push(data.isNew ? "/onboarding" : "/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.97 }}
        whileHover={{ scale: 1.01 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 text-[14px] font-medium text-foreground transition-colors hover:bg-overlay-hover"
      >
        <GraduationCap className="size-[18px] text-accent" />
        Continue with Canvas
      </motion.button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Continue with Canvas</DialogTitle>
            <DialogDescription>
              Three quick steps, about a minute. No password needed.
            </DialogDescription>
          </DialogHeader>
          {loading ? (
            <CanvasSyncProgress />
          ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <CanvasConnectFields
              baseUrl={baseUrl}
              onBaseUrlChange={setBaseUrl}
              token={token}
              onTokenChange={setToken}
              autoFocusUrl
            />
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Button type="submit" disabled={!baseUrl || !token || loading} size="lg">
              {loading ? "Connecting…" : "Continue"}
            </Button>
          </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
