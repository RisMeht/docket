"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, X } from "@/components/icons";
import { SPRING } from "@/lib/motion";

/** Set to "pending" by onboarding's Open Docket; "done" once seen. */
export const FIRST_TIPS_KEY = "docket-first-tips";

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Three small one-time tips on Today, right after onboarding. A single
 * glass card in the corner, one tip at a time, gone for good once closed.
 * (They replace the long tour for students who come through onboarding;
 * the tour is still in Help.)
 */
export function FirstRunTips() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => {
    let pending = false;
    try { pending = localStorage.getItem(FIRST_TIPS_KEY) === "pending"; } catch {}
    if (!pending) return;
    // After Today has settled, not on top of its first paint.
    const t = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(t);
  }, []);
  const close = () => {
    setOpen(false);
    try { localStorage.setItem(FIRST_TIPS_KEY, "done"); } catch {}
  };
  const tips = [
    { title: "Check things off", body: "Tap the circle when you finish something. Docket keeps track, even for work you hand in on paper." },
    { title: "Tonight's plan is ready", body: "Up next follows the plan Docket just made you. Change it any time with Plan tonight." },
    { title: "Find anything fast", body: `Press ${isMac() ? "⌘K" : "Ctrl K"} to jump to any class, assignment or page.` },
  ];
  const tip = tips[i];
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="dialog"
          aria-label="Tips for getting started"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.18 } }}
          transition={SPRING.default}
          className="glass fixed bottom-[calc(var(--sab,0px)+88px)] left-4 right-4 z-40 rounded-[var(--r-xl)] p-4 md:bottom-6 md:left-auto md:right-6 md:w-[340px]"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-bold tabular-nums text-accent-foreground">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={i} initial={reduce ? { opacity: 0 } : { opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                  <p className="t-headline text-foreground">{tip.title}</p>
                  <p className="t-callout mt-0.5 text-foreground-muted">{tip.body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <button type="button" onClick={close} aria-label="Close tips" className="lg-hit -mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground"><X className="size-4" /></button>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="flex gap-1.5" aria-label={`Tip ${i + 1} of ${tips.length}`}>
              {tips.map((t, k) => <i key={t.title} className="size-1.5 rounded-full transition-colors" style={{ background: k === i ? "var(--accent)" : "var(--overlay-hover-strong)" }} />)}
            </span>
            <button type="button" onClick={() => (i < tips.length - 1 ? setI(i + 1) : close())} className="glass-tint inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground">
              {i < tips.length - 1 ? <>Next <ArrowRight className="size-3.5" /></> : "Got it"}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
