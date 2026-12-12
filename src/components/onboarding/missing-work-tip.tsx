"use client";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { CircleCheckBig, Loader2 } from "@/components/icons";
import { AnimatePresence, motion } from "framer-motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAssignments, useMe } from "@/lib/hooks";
import { needsCanvasSubmission } from "@/lib/status";
import { useTour } from "@/components/onboarding/tour-context";
import { usePromptTurn } from "@/lib/prompt-queue";

const STORAGE_KEY = "docket-missing-tip-seen";
/** Closed without "Don't show again": it may come back after this long. */
const SNOOZE_MS = 7 * 86_400_000;

/** "1" (old: seen once) or a time (ms) it was closed. */
function snoozed(raw: string | null, now: number): boolean {
  if (!raw) return false;
  const at = Number(raw);
  if (raw === "1" || !Number.isFinite(at)) return true;
  return now - at < SNOOZE_MS;
}
const EASE = CALM_EASE;

// Each block rises in on its own (never a shared wrapper fade, which
// would flatten the glass buttons' blur until it finished).
const rise = (i: number) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: MOTION.content / 1000, delay: 0.08 + i * 0.06, ease: EASE },
});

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
  const { data: me, mutate: mutateMe } = useMe();
  const hidden = !!me?.user?.hiddenTips?.includes("missing-tip");
  const [never, setNever] = useState(false);
  const [open, setOpen] = useState(false);
  const turn = usePromptTurn("missing-tip", open, "nice");
  const [busy, setBusy] = useState(false);
  const [doneCount, setDoneCount] = useState<number | null>(null);

  const missing = assignments.filter((a) => a.status === "missing" || a.status === "overdue");
  const noSubmission = missing.filter((a) => !needsCanvasSubmission({ ...a, dueAt: null }));
  // Frozen while open so the button label doesn't change under the click.
  const [count, setCount] = useState(0);

  const ready = completed && !active && !hidden && !!me?.user && !pathname?.startsWith("/onboarding") && missing.length > 0;

  useEffect(() => {
    if (!ready || open) return;
    let seen = true;
    try {
      seen = snoozed(localStorage.getItem(STORAGE_KEY), Date.now());
    } catch {
      // localStorage unavailable — skip the tip rather than repeat it
    }
    if (seen) return;
    const t = setTimeout(() => {
      setCount(noSubmission.length);
      setDoneCount(null);
      setOpen(true);
    }, 600);
    return () => clearTimeout(t);
  }, [ready, open, noSubmission.length]);

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, never ? "1" : String(Date.now()));
    } catch {
      // best-effort persistence only
    }
    if (never) {
      // On the account, so no other device or browser shows it again.
      void mutateMe((cur) => (cur?.user ? { ...cur, user: { ...cur.user, hiddenTips: [...(cur.user.hiddenTips ?? []), "missing-tip"] } } : cur), { revalidate: false });
      void fetch("/api/user/tips", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "missing-tip" }) }).catch(() => {});
    }
  }

  async function markAll() {
    setBusy(true);
    try {
      const res = await fetch("/api/assignments/complete-missing", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't update those");
      // Celebrate in place, let the count roll up, then close on its own.
      setDoneCount(0);
      requestAnimationFrame(() => setDoneCount(data.completed));
      await mutate();
      setTimeout(close, 1500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update those");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={turn} onOpenChange={(v) => !v && !busy && close()}>
      <DialogContent className="max-w-md">
        <AnimatePresence mode="popLayout" initial={false}>
          {doneCount === null ? (
            <motion.div key="ask" exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
              <DialogHeader>
                <motion.div
                  initial={{ scale: 0.985, rotate: -25, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ ...CALM_TRANSITION, delay: 0.05 }}
                  className="flex size-9 items-center justify-center"
                >
                  <CircleCheckBig className="size-4 text-accent" />
                </motion.div>
                <motion.div {...rise(0)}>
                  <DialogTitle className="pt-2">Lots of “missing” work you already did?</DialogTitle>
                </motion.div>
              </DialogHeader>
              <div className="flex flex-col gap-2.5 text-[14px] leading-relaxed text-foreground-muted">
                <motion.p {...rise(1)}>
                  Canvas only counts an assignment as done when you submit something on it. Work done in class, on paper, or with
                  nothing to turn in never gets a submission, so Canvas keeps calling it missing.
                </motion.p>
                <motion.p {...rise(2)}>Docket keeps track of every assignment. Look through your missing list and check off anything you&apos;ve finished.</motion.p>
              </div>
              <div className="mt-5 flex flex-col gap-2">
                {count > 0 && (
                  <motion.div {...rise(3)}>
                    <Button className="w-full" onClick={markAll} disabled={busy}>
                      {busy && <Loader2 className="animate-spin" />}
                      {count === 1 ? "Mark the 1 that doesn't need a submission as done" : `Mark all ${count} that don't need a submission as done`}
                    </Button>
                  </motion.div>
                )}
                <motion.div {...rise(count > 0 ? 4 : 3)}>
                  <Button className="w-full" variant={count > 0 ? "secondary" : "primary"} onClick={close} disabled={busy}>
                    {count > 0 ? "I'll check them myself" : "Got it"}
                  </Button>
                </motion.div>
                <motion.label {...rise(count > 0 ? 5 : 4)} className="mt-1 flex min-h-11 cursor-pointer items-center justify-center gap-2.5 text-[14px] text-foreground-muted">
                  <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} className="size-[18px] accent-[var(--accent)]" />
                  Don&apos;t show this again
                </motion.label>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: MOTION.content / 1000, ease: EASE }}
              className="flex flex-col items-center gap-3 py-6 text-center"
            >
              <motion.span
                initial={{ scale: 0.985 }}
                animate={{ scale: 1 }}
                transition={{ ...CALM_TRANSITION }}
                className="flex size-16 items-center justify-center rounded-full bg-success text-white"
              >
                <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: MOTION.content / 1000, delay: 0.15, ease: EASE }} />
                </svg>
              </motion.span>
              <DialogTitle className="flex items-baseline gap-1.5 text-[20px]">
                <AnimatedNumber value={doneCount} /> {doneCount === 1 ? "assignment" : "assignments"} marked done
              </DialogTitle>
              <motion.p {...rise(2)} className="text-[14px] text-foreground-muted">
                Anything else that&apos;s really finished, just check it off.
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
