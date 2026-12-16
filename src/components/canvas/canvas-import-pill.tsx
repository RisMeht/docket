"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, Loader2, X } from "@/components/icons";
import { dismissCanvasImport, importLine, resumeCanvasImport, retryCanvasImport, useCanvasImport } from "@/lib/canvas/import-runner";
import { openCanvasConnect } from "@/lib/canvas/connect-store";

const CONTACT_HREF = "mailto:hello@docketplanner.me?subject=Connecting%20Canvas";

/**
 * "Importing your classes: 4 of 7" at the bottom of every page while the
 * first Canvas import runs (lib/canvas/import-runner.ts), so the student can
 * use Today as classes land. Done: a short "All your classes are in". A
 * pause: what happened, Try again, and how to reach us. Never a spinner
 * that doesn't end.
 */
export function CanvasImportPill() {
  const v = useCanvasImport();
  const reduce = useReducedMotion();
  // Opening Docket mid-import (a reload, a new tab) carries on from here.
  useEffect(() => { void resumeCanvasImport(); }, []);

  // Current classes all in: that's what matters on Today, so say so (past
  // classes keep coming quietly).
  const currentIn = v.phase === "importing" && v.listed && v.total > 0 && v.done >= v.total;
  const shown = v.phase === "done" || currentIn ? "done" : v.phase;
  // Hidden once the "all in" note has been read, for this import only.
  const [quietRun, setQuietRun] = useState(-1);
  const quiet = quietRun === v.run;
  useEffect(() => {
    if (shown !== "done") return;
    const run = v.run;
    const t = setTimeout(() => { if (v.phase === "done") dismissCanvasImport(); else setQuietRun(run); }, 3200);
    return () => clearTimeout(t);
  }, [shown, v.phase, v.run]);

  const pct = v.listed && v.total ? Math.min(100, Math.round((v.done / v.total) * 100)) : 6;

  return (
    <AnimatePresence initial={false}>
      {shown !== "idle" && !(quiet && shown === "done") && (
        <motion.div
          key="canvas-import"
          role={shown === "error" ? "alert" : "status"}
          aria-live="polite"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.2 } }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="import-pill glass fixed z-[46] flex max-w-[calc(100vw-24px)] flex-col gap-1.5 rounded-2xl px-3.5 py-2.5 text-[13px] text-foreground shadow-[0_16px_40px_-18px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-2">
            {shown === "importing" && <Loader2 className="size-4 shrink-0 animate-spin text-accent" aria-hidden />}
            {shown === "done" && <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[var(--success,#22a35a)] text-white"><Check className="size-3" weight="bold" /></span>}
            {shown === "error" && <AlertCircle className="size-4 shrink-0 text-warning" aria-hidden />}
            <span className="min-w-0 font-semibold">
              {shown === "importing" ? importLine(v) : shown === "done" ? "All your classes are in" : "Importing paused"}
            </span>
            {shown !== "importing" && (
              <button type="button" onClick={dismissCanvasImport} aria-label="Hide" className="-mr-1 ml-auto grid size-7 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {shown === "importing" && (
            <div className="h-1 w-[min(260px,70vw)] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)]" aria-hidden>
              <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
            </div>
          )}
          {shown === "error" && (
            <>
              <p className="max-w-[300px] text-[12.5px] leading-snug text-foreground-muted">{v.error} {v.reconnect ? "" : "What's in already stays."}</p>
              <div className="flex flex-wrap items-center gap-2">
                {v.reconnect
                  ? <button type="button" onClick={() => { dismissCanvasImport(); openCanvasConnect(); }} className="glass-tint inline-flex min-h-8 items-center rounded-full px-3 text-[12.5px] font-semibold text-accent-foreground">Connect again</button>
                  : <button type="button" onClick={retryCanvasImport} className="glass-tint inline-flex min-h-8 items-center rounded-full px-3 text-[12.5px] font-semibold text-accent-foreground">Try again</button>}
                <a href={CONTACT_HREF} className="text-[12.5px] font-medium text-foreground-muted underline-offset-2 hover:underline">Email us</a>
              </div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
