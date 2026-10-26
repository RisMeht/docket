"use client";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X, ArrowRight, Check, MousePointerClick, Sparkles } from "@/components/icons";
import { useTour, TOUR_STEPS, type TourStep, type TourVars } from "@/components/onboarding/tour-context";
import { onSignal } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const GAP = 16;
const EDGE = 12;
const EASE = CALM_EASE;
// Welcome and the wrap-up aren't "steps" you do.
const COUNTED = TOUR_STEPS.length - 2;

function resolve(step: TourStep, vars: TourVars): HTMLElement | null {
  const sel = typeof step.target === "function" ? step.target(vars) : step.target;
  if (!sel) return null;
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/** Where the card goes: beside the highlight if there's room, docked to the
 * bottom (or top) of the screen if not. Phones always dock. */
function placeCard(rect: Rect | null, w: number, h: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.min(Math.max(x, EDGE), vw - w - EDGE);
  const clampY = (y: number) => Math.min(Math.max(y, EDGE), vh - h - EDGE);
  if (!rect) return { left: (vw - w) / 2, top: (vh - h) / 2 };
  if (vw < 640) {
    const lowHalf = rect.top + rect.height / 2 > vh / 2;
    return { left: (vw - w) / 2, top: lowHalf && rect.top > h + 2 * EDGE ? EDGE + 4 : vh - h - EDGE - 4 };
  }
  const cx = rect.left + rect.width / 2 - w / 2;
  const cy = rect.top + rect.height / 2 - h / 2;
  if (vh - (rect.top + rect.height) >= h + GAP + EDGE) return { left: clampX(cx), top: rect.top + rect.height + GAP };
  if (rect.top >= h + GAP + EDGE) return { left: clampX(cx), top: rect.top - h - GAP };
  if (vw - (rect.left + rect.width) >= w + GAP + EDGE) return { left: rect.left + rect.width + GAP, top: clampY(cy) };
  if (rect.left >= w + GAP + EDGE) return { left: rect.left - w - GAP, top: clampY(cy) };
  return { left: (vw - w) / 2, top: vh - h - EDGE - 8 };
}

export function SpotlightTour() {
  const { active, step, stepIndex, vars, setVars, done, markDone, next, skip } = useTour();
  const router = useRouter();
  const pathname = usePathname();
  const [rect, setRect] = useState<Rect | null>(null);
  const [stuck, setStuck] = useState(false);
  const [size, setSize] = useState({ w: 340, h: 210 });
  const cardRef = useRef<HTMLDivElement>(null);
  const start = useRef({ path: "", scene: "" });

  // Remember the practice task as soon as it's added.
  useEffect(() => {
    if (!active) return;
    return onSignal((s) => {
      if (s.name === "task-created") setVars({ taskId: s.id });
    });
  }, [active, setVars]);

  // A new step: take note of where we are, and go where it happens.
  useEffect(() => {
    if (!active || !step) return;
    start.current = { path: location.pathname, scene: document.documentElement.dataset.scene ?? "classic" };
    if (step.route && !location.pathname.startsWith(step.route)) router.push(step.route);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stepIndex]);

  // Follow the target around (it can move, open, animate) and watch for
  // the student doing the thing.
  useEffect(() => {
    if (!active || !step) return;
    const t0 = performance.now();
    let seen = false;
    let scrolled = false;
    let moved = false;
    const go = (didIt: boolean) => {
      if (moved) return;
      moved = true;
      if (didIt && step.recap) markDone(step.id);
      next();
    };
    const tick = () => {
      // Nothing to do here (e.g. the window it's about was never opened).
      if (step.needs && !seen && performance.now() - t0 > 350 && !step.needs(vars)) return go(false);
      const el = resolve(step, vars);
      if (el) {
        seen = true;
        if (!scrolled) {
          scrolled = true;
          const r0 = el.getBoundingClientRect();
          if (r0.top < 64 || r0.bottom > window.innerHeight - 64) el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        const r = el.getBoundingClientRect();
        const nextRect = { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
        setRect((p) => (p && Math.abs(p.top - nextRect.top) < 0.5 && Math.abs(p.left - nextRect.left) < 0.5 && Math.abs(p.width - nextRect.width) < 0.5 && Math.abs(p.height - nextRect.height) < 0.5 ? p : nextRect));
        setStuck(false);
      } else {
        setRect(null);
        if (step.target && performance.now() - t0 > 1600) {
          if (step.optional) return go(false);
          setStuck(true);
        }
      }
      // Checks only count once the thing they're about has been seen.
      if (typeof step.advance === "function" && (seen || !step.target) && performance.now() - t0 > 300 && step.advance({ vars, start: start.current })) {
        setTimeout(() => go(true), 200);
      }
    };
    const first = setTimeout(tick, 0);
    const iv = setInterval(tick, 110);
    const onClick = (e: MouseEvent) => {
      if (step.advance !== "click") return;
      const el = resolve(step, vars);
      if (el && e.target instanceof Node && el.contains(e.target)) setTimeout(() => go(true), 320);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(first);
      clearInterval(iv);
      document.removeEventListener("click", onClick, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stepIndex, vars.taskId, pathname]);

  // The card's real size, for placing it.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [active]);

  if (!active || !step) return null;

  const centered = !step.target;
  const isAction = step.advance !== "next";
  const counted = TOUR_STEPS.slice(1, -1).findIndex((s) => s.id === step.id) + 1;
  const pos = typeof window === "undefined" ? { left: 0, top: 0 } : placeCard(centered ? null : rect, size.w, size.h);
  const ease = "cubic-bezier(0.22,1,0.36,1)";
  const glide = `top 420ms ${ease}, left 420ms ${ease}, width 420ms ${ease}, height 420ms ${ease}`;
  const vw = typeof window === "undefined" ? 0 : window.innerWidth;
  const vh = typeof window === "undefined" ? 0 : window.innerHeight;

  // On <body> itself, so it sits above every window and menu (they portal
  // there too) rather than inside the app's own layers.
  return createPortal(
    <div data-tour-ui className="pointer-events-none fixed inset-0 z-[200]" aria-live="polite">
      {rect && !centered ? (
        <>
          {/* Four panes around the highlight catch stray taps; the
              highlight itself is open, so the real button works. */}
          <div className="pointer-events-auto absolute left-0 right-0 top-0" style={{ height: Math.max(0, rect.top) }} />
          <div className="pointer-events-auto absolute left-0 right-0" style={{ top: rect.top + rect.height, bottom: 0 }} />
          <div className="pointer-events-auto absolute left-0" style={{ top: rect.top, height: rect.height, width: Math.max(0, rect.left) }} />
          <div className="pointer-events-auto absolute" style={{ top: rect.top, height: rect.height, left: rect.left + rect.width, width: Math.max(0, vw - rect.left - rect.width) }} />
          <div
            className="absolute rounded-[18px]"
            style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: "0 0 0 9999px rgba(8,10,20,0.55)", transition: glide }}
          >
            <span className="absolute inset-0 rounded-[18px] ring-2 ring-white/90" />
            {isAction && <span className="tour-ping absolute inset-0 rounded-[18px] ring-2 ring-[var(--accent)]" />}
          </div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: MOTION.content / 1000 }}
          className="pointer-events-auto absolute inset-0"
          style={{ background: "rgba(8,10,20,0.55)", height: vh || "100%" }}
        />
      )}

      <div
        ref={cardRef}
        className="pointer-events-auto absolute w-[min(360px,calc(100vw-24px))]"
        style={{ top: pos.top, left: pos.left, transition: `top 460ms ${ease}, left 460ms ${ease}` }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: MOTION.content / 1000, ease: EASE }}
            className="relative overflow-hidden rounded-[22px] border border-border bg-surface p-5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)]"
          >
            {step.id === "welcome" ? (
              <Welcome onStart={next} onSkip={skip} />
            ) : step.id === "done" ? (
              <Finish done={done} onFinish={next} />
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold tabular-nums text-accent">
                    {counted} of {COUNTED}
                  </span>
                  <button onClick={skip} className="flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground" aria-label="End tour">
                    End tour <X className="size-3.5" />
                  </button>
                </div>
                <p className="mt-3 text-[18px] font-semibold tracking-[-0.01em] text-foreground">{step.title}</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-foreground-muted">{step.body}</p>
                {isAction && step.hint && (
                  <p className="mt-3.5 flex items-center gap-2 rounded-[12px] bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent">
                    <MousePointerClick className="tour-nudge size-4 shrink-0" />
                    {stuck ? "Can't find it? Skip ahead" : step.hint}
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between gap-2">
                  {isAction ? (
                    <button onClick={() => next()} className="rounded-full px-2.5 py-1.5 text-[13px] font-medium text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
                      Skip this step
                    </button>
                  ) : (
                    <span />
                  )}
                  {(!isAction || stuck) && (
                    <button onClick={() => next()} className="flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.97]">
                      Next <ArrowRight className="size-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
            <div className="absolute inset-x-0 bottom-0 h-[3px] bg-overlay-hover">
              <motion.div className="h-full origin-left bg-accent" animate={{ scaleX: (stepIndex + 1) / TOUR_STEPS.length }} transition={{ duration: MOTION.content / 1000, ease: EASE }} />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>,
    document.body
  );
}

function Welcome({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  return (
    <div className="flex flex-col items-center text-center">
      <motion.span
        initial={{ scale: 0.985, rotate: -2, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ ...CALM_TRANSITION, delay: 0.1 }}
        className="mt-1 flex size-14 items-center justify-center rounded-[18px] bg-accent text-accent-foreground"
      >
        <Sparkles className="size-7" />
      </motion.span>
      <p className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-foreground">Welcome to Docket</p>
      <p className="mt-2 text-[14px] leading-relaxed text-foreground-muted">
        You&apos;ll learn it by using it: tap the real buttons as we go. It takes about two minutes and you can skip any step.
      </p>
      <div className="mt-5 flex w-full flex-col gap-2">
        <button onClick={onStart} className="flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.98]">
          Show me around <ArrowRight className="size-4" />
        </button>
        <button onClick={onSkip} className="h-9 rounded-full text-[13px] font-medium text-foreground-subtle transition-colors hover:text-foreground">
          I&apos;ll explore on my own
        </button>
      </div>
    </div>
  );
}

function Finish({ done, onFinish }: { done: string[]; onFinish: () => void }) {
  const lines = TOUR_STEPS.filter((s) => s.recap && done.includes(s.id)).map((s) => s.recap!);
  return (
    <div className="flex flex-col items-center text-center">
      <Burst />
      <motion.span
        initial={{ scale: 0.985, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...CALM_TRANSITION, delay: 0.05 }}
        className="relative mt-1 flex size-14 items-center justify-center rounded-full bg-success text-white"
      >
        <Check className="size-7" strokeWidth={3} />
      </motion.span>
      <p className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-foreground">You&apos;re all set</p>
      {lines.length > 0 && (
        <ul className="mt-3 flex w-full flex-col gap-1.5 text-left">
          {lines.map((l, i) => (
            <motion.li
              key={l}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.25 + i * 0.07 }}
              className="flex items-center gap-2.5 rounded-[12px] bg-overlay-hover px-3 py-2 text-[14px] font-medium text-foreground"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-3" strokeWidth={3} />
              </span>
              {l}
            </motion.li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[13px] leading-relaxed text-foreground-muted">Replay this tour any time from Settings → App &amp; help.</p>
      <button onClick={onFinish} className="mt-4 flex h-11 w-full items-center justify-center rounded-full bg-accent text-[15px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.98]">
        Start using Docket
      </button>
    </div>
  );
}

/** A little burst of color behind the check. */
function Burst() {
  const colors = ["var(--accent)", "var(--success)", "var(--warning)", "#ec4899", "#8b5cf6"];
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-12 size-0">
      {Array.from({ length: 14 }).map((_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const d = 70 + (i % 3) * 22;
        return (
          <motion.span
            key={i}
            className={cn("absolute size-2 rounded-full", i % 2 && "size-1.5 rounded-[2px]")}
            style={{ background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.985 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 1, rotate: 180 }}
            transition={{ duration: 1.1, ease: CALM_EASE, delay: 0.1 }}
          />
        );
      })}
    </div>
  );
}
