"use client";
import { useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { toast } from "sonner";
import { Check, Star } from "@/components/icons";
import { cn } from "@/lib/utils";

const COMMIT = 64; // px to pass before letting go does the action
const FLICK = 0.55; // px/ms: a quick flick commits from FLICK_MIN on
const FLICK_MIN = 28;
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch {} };
const EDGE = 24; // px from the screen edge reserved for swipe-back

/**
 * Touch-only swipe actions for a list row, like Mail: swipe right to check
 * it off, left to star it. Vertical scrolling is untouched (pan-y), the
 * screen-edge back swipe is left alone, a mouse never drags, and a swipe
 * never also opens the row. Buttons on the row keep working as before.
 */
export function SwipeRow({ children, onRight, onLeft, done, starred, className }: { children: ReactNode; onRight: () => void; onLeft: () => void; done: boolean; starred: boolean; className?: string }) {
  const x = useMotionValue(0);
  const g = useRef<{ id: number; x0: number; y0: number; axis: "x" | "y" | null; passed: boolean; t: number; px: number; vx: number } | null>(null);
  const swallowClick = useRef(false);
  // Each color only fills the gap the row leaves behind, never under it.
  const rightW = useTransform(x, (v) => Math.max(0, v));
  const leftW = useTransform(x, (v) => Math.max(0, -v));
  const rightOpacity = useTransform(x, [0, 24, COMMIT], [0, 0.7, 1]);
  const leftOpacity = useTransform(x, [-COMMIT, -24, 0], [1, 0.7, 0]);
  const iconScaleR = useTransform(x, [24, COMMIT], [0.7, 1.08]);
  const iconScaleL = useTransform(x, [-COMMIT, -24], [1.08, 0.7]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    if (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE) return;
    g.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, axis: null, passed: false, t: e.timeStamp, px: e.clientX, vx: 0 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = g.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (!s.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y";
      if (s.axis === "x") (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (s.axis !== "x") return;
    // Smoothed horizontal speed, for flicks.
    const dt = Math.max(1, e.timeStamp - s.t);
    s.vx = s.vx * 0.6 + ((e.clientX - s.px) / dt) * 0.4;
    s.t = e.timeStamp;
    s.px = e.clientX;
    // Rubber band past the commit point.
    const v = Math.abs(dx) > COMMIT ? Math.sign(dx) * (COMMIT + (Math.abs(dx) - COMMIT) * 0.35) : dx;
    x.set(v);
    const passed = Math.abs(dx) >= COMMIT;
    if (passed !== s.passed) {
      s.passed = passed;
      if (passed) buzz(8);
    }
  };
  const end = (e: React.PointerEvent, cancel: boolean) => {
    const s = g.current;
    if (!s || s.id !== e.pointerId) return;
    g.current = null;
    if (s.axis === "x") {
      swallowClick.current = true;
      setTimeout(() => { swallowClick.current = false; }, 350);
      const v = x.get();
      const flick = Math.abs(s.vx) >= FLICK && Math.abs(v) >= FLICK_MIN && Math.sign(s.vx) === Math.sign(v);
      const dir = cancel ? 0 : v >= COMMIT || (flick && v > 0) ? 1 : v <= -COMMIT || (flick && v < 0) ? -1 : 0;
      if (dir) {
        buzz(12);
        const act = dir > 0 ? onRight : onLeft;
        act();
        const label = dir > 0 ? (done ? "Marked not done" : "Marked done") : starred ? "Unstarred" : "Starred";
        toast(label, { duration: 3500, action: { label: "Undo", onClick: () => act() } });
      }
      // Spring home, carrying the finger's speed (px/s) so it doesn't stall.
      animate(x, 0, { type: "spring", stiffness: 520, damping: 38, velocity: s.vx * 1000 });
      return;
    }
    animate(x, 0, { type: "spring", stiffness: 520, damping: 38 });
  };

  return (
    <div className={cn("relative isolate", className)} style={{ touchAction: "pan-y" }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={(e) => end(e, false)} onPointerCancel={(e) => end(e, true)} onClickCapture={(e) => { if (swallowClick.current) { e.stopPropagation(); e.preventDefault(); } }}>
      <motion.div aria-hidden style={{ opacity: rightOpacity, width: rightW }} className="pointer-events-none absolute inset-y-0 left-0 -z-10 flex items-center overflow-hidden whitespace-nowrap rounded-[var(--radius-md)] bg-emerald-500 pl-4 text-white">
        <motion.span style={{ scale: iconScaleR }} className="flex items-center gap-1.5 text-[14px] font-semibold"><Check className="size-5" weight="bold" />{done ? "Not done" : "Done"}</motion.span>
      </motion.div>
      <motion.div aria-hidden style={{ opacity: leftOpacity, width: leftW }} className="pointer-events-none absolute inset-y-0 right-0 -z-10 flex items-center justify-end overflow-hidden whitespace-nowrap rounded-[var(--radius-md)] bg-amber-400 pr-4 text-white">
        <motion.span style={{ scale: iconScaleL }} className="flex items-center gap-1.5 text-[14px] font-semibold">{starred ? "Unstar" : "Star"}<Star className="size-5" weight="bold" /></motion.span>
      </motion.div>
      <motion.div style={{ x }}>{children}</motion.div>
    </div>
  );
}
