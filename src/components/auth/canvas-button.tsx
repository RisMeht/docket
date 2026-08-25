"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function CanvasButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Continue with Canvas</DialogTitle>
            <DialogDescription>
              Sign in — or create your account — using your Canvas URL and access token. No password needed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div>
              <Label className="mb-1.5 block">Canvas URL</Label>
              <Input
                placeholder="yourschool.instructure.com"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div>
              <Label className="mb-1.5 block">Access token</Label>
              <Input
                type="password"
                placeholder="Paste your Canvas API token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </div>
            <details className="text-[12px] text-foreground-subtle">
              <summary className="cursor-pointer text-foreground-muted">Where do I find my access token?</summary>
              <p className="mt-2 leading-relaxed">
                In Canvas: <strong>Account → Settings</strong> → scroll to <strong>Approved Integrations</strong> →{" "}
                <strong>+ New Access Token</strong>. Paste it here.
              </p>
            </details>
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Button type="submit" disabled={!baseUrl || !token || loading} size="lg">
              {loading ? "Connecting…" : "Continue"}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-foreground-subtle">
              <ShieldCheck className="size-3" /> Encrypted at rest. Never shown again after saving.
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
