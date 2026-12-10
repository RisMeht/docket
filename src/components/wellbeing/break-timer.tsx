"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resetFocusRun } from "@/lib/focus-run";

const LENGTH = 10 * 60;
const BREATH = 10; // 4 s in, 6 s out

/** A 10-minute break with a slow breathing circle. Closing it early is fine. */
export function BreakTimer({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[420px] rounded-[32px] p-6 text-center sm:p-8">
        {open && <Breathing onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Breathing({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(LENGTH);
  useEffect(() => {
    resetFocusRun();
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const phase = (LENGTH - left) % BREATH < 4 ? "Breathe in" : "Breathe out";
  const done = left === 0;
  return (
    <div className="flex flex-col items-center gap-5">
      <DialogTitle className="text-[22px]">{done ? "Break's over" : "Take ten"}</DialogTitle>
      <DialogDescription className="-mt-3">{done ? "Welcome back. Pick up where you left off." : "Step away from the screen, get some water, stretch. Docket will be right here."}</DialogDescription>
      <div className="relative grid size-56 place-items-center" aria-hidden>
        <span className="wb-breathe absolute inset-0 rounded-full" />
        <span className="relative text-[17px] font-medium text-foreground">{done ? "Done" : phase}</span>
      </div>
      <p className="t-num text-[28px] font-semibold tracking-tight text-foreground" aria-live="off">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </p>
      <button type="button" onClick={onDone} className="h-11 min-w-[160px] rounded-full bg-accent px-5 text-[15px] font-semibold text-accent-foreground transition-transform active:scale-95">
        {done ? "Back to work" : "End break"}
      </button>
    </div>
  );
}
