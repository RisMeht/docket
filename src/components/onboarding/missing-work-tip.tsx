"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { CircleCheckBig, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAssignments } from "@/lib/hooks";
import { needsCanvasSubmission } from "@/lib/status";
import { useTour } from "@/components/onboarding/tour-context";

const STORAGE_KEY = "docket-missing-tip-seen";

/**
 * One-time explainer shown right after the first-run tour: Canvas can only
 * complete work through a submission, so in-class and on-paper assignments
 * pile up as "missing" even when they're done. Offers to clear the ones
 * that never needed a submission in one click.
 */
export function MissingWorkTip() {
  const { active, completed } = useTour();
  const pathname = usePathname();
  const { assignments, mutate } = useAssignments();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const missing = assignments.filter((a) => a.status === "missing" || a.status === "overdue");
  const noSubmission = missing.filter((a) => !needsCanvasSubmission({ ...a, dueAt: null }));
  // Frozen while open so the button label doesn't change under the click.
  const [count, setCount] = useState(0);

  const ready = completed && !active && !pathname?.startsWith("/onboarding") && missing.length > 0;

  useEffect(() => {
    if (!ready || open) return;
    let seen = true;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // localStorage unavailable — skip the tip rather than repeat it
    }
    if (seen) return;
    const t = setTimeout(() => {
      setCount(noSubmission.length);
      setOpen(true);
    }, 600);
    return () => clearTimeout(t);
  }, [ready, open, noSubmission.length]);

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // best-effort persistence only
    }
  }

  async function markAll() {
    setBusy(true);
    try {
      const res = await fetch("/api/assignments/complete-missing", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't update those");
      await mutate();
      toast.success(data.completed === 1 ? "Marked 1 assignment done" : `Marked ${data.completed} assignments done`);
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update those");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !busy && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex size-9 items-center justify-center rounded-full bg-accent-soft">
            <CircleCheckBig className="size-4 text-accent" />
          </div>
          <DialogTitle className="pt-2">Lots of “missing” work you already did?</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2.5 text-[14px] leading-relaxed text-foreground-muted">
          <p>
            Canvas only counts an assignment as done when you submit something on it. Work done in class, on paper, or with nothing
            to turn in never gets a submission, so Canvas keeps calling it missing.
          </p>
          <p>Docket keeps track of every assignment. Look through your missing list and check off anything you&apos;ve finished.</p>
        </div>
        <div className="mt-5 flex flex-col gap-2">
          {count > 0 && (
            <Button className="w-full" onClick={markAll} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {count === 1 ? "Mark the 1 that doesn't need a submission as done" : `Mark all ${count} that don't need a submission as done`}
            </Button>
          )}
          <Button className="w-full" variant={count > 0 ? "secondary" : "primary"} onClick={close} disabled={busy}>
            {count > 0 ? "I'll check them myself" : "Got it"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
