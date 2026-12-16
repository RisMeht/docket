"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Flame, Lock, MousePointerClick, Palette, Play, Search, Sun, X, MapPin } from "@/components/icons";
import { ACTION_STEPS, TOUR_STEPS, useTour, type TourStep, type TourVars } from "@/components/onboarding/tour-context";
import { CALM_EASE, CALM_TRANSITION, MOTION } from "@/lib/motion";
import { useAssignments, useMe } from "@/lib/hooks";
import { chaptersFor, estimateSeconds, formatEstimate, planFor, progressAt, welcomeLine, type ChapterId } from "@/lib/tour";
import { openUi, onSignal } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";
import { useFun } from "@/lib/use-fun";
import { safeInsets } from "@/lib/safe-area";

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
const DIM = "rgba(8,10,20,0.5)";

const CHAPTER_ICON: Record<ChapterId, typeof Sun> = {
  basics: Sun,
  plan: CalendarDays,
  ask: Search,
  look: Palette,
  rewards: Flame,
};

function resolve(step: TourStep, vars: TourVars): HTMLElement | null {
  const sel = typeof step.target === "function" ? step.target(vars) : step.target;
  if (!sel) return null;
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    // Never point at the tour's own card.
    if (el.closest("[data-tour-ui]")) continue;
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
  // Never under the status bar / Dynamic Island or the home indicator.
  const safe = safeInsets();
  const top0 = EDGE + safe.top;
  const bottom0 = vh - EDGE - safe.bottom;
  const clampX = (x: number) => Math.min(Math.max(x, EDGE), vw - w - EDGE);
  const clampY = (y: number) => Math.min(Math.max(y, top0), bottom0 - h);
  if (!rect) return { left: (vw - w) / 2, top: Math.max(top0, (vh - h) / 2) };
  if (vw < 640) {
    const lowHalf = rect.top + rect.height / 2 > vh / 2;
    return { left: (vw - w) / 2, top: lowHalf && rect.top > h + 2 * EDGE + safe.top ? top0 + 4 : bottom0 - h - 4 };
  }
  const cx = rect.left + rect.width / 2 - w / 2;
  const cy = rect.top + rect.height / 2 - h / 2;
  if (vh - (rect.top + rect.height) >= h + GAP + EDGE) return { left: clampX(cx), top: rect.top + rect.height + GAP };
  if (rect.top >= h + GAP + EDGE) return { left: clampX(cx), top: rect.top - h - GAP };
  if (vw - (rect.left + rect.width) >= w + GAP + EDGE) return { left: rect.left + rect.width + GAP, top: clampY(cy) };
  if (rect.left >= w + GAP + EDGE) return { left: rect.left - w - GAP, top: clampY(cy) };
  return { left: (vw - w) / 2, top: bottom0 - h - 8 };
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function SpotlightTour() {
  const tour = useTour();
  const { active, phase, step, stepIndex, plan, vars, setVars, markDone, next, back, canBack, skip, close } = tour;
  const router = useRouter();
  const pathname = usePathname();
  const [rect, setRect] = useState<Rect | null>(null);
  // Which step couldn't find its target (so a new step starts unstuck).
  const [stuckOn, setStuckOn] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 360, h: 220 });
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
  }, [active, stepIndex, phase]);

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
        setStuckOn(null);
      } else {
        setRect(null);
        if (step.target && performance.now() - t0 > 1800) {
          if (step.optional) return go(false);
          setStuckOn(step.id);
        }
      }
      // Checks only count once the thing they're about has been seen.
      if (typeof step.advance === "function" && (seen || !step.target) && performance.now() - t0 > 300 && step.advance({ vars, start: start.current })) {
        setTimeout(() => go(true), 220);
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
  }, [active, stepIndex, phase, vars.taskId, pathname]);

  // Moving on without doing it: close whatever the step left open.
  const leave = () => {
    step?.onLeave?.();
    next();
  };

  // "Show me": do the step's action for them, so they still see it happen.
  const showMe = () => {
    if (!step) return;
    const el = resolve(step, vars);
    // A real click on a "click" step counts just like the student's own
    // (the click watcher above picks it up).
    if (step.advance === "click" && el) return el.click();
    if (step.doIt) step.doIt({ push: (p) => router.push(p) });
    else el?.click();
    if (step.advance === "click") {
      if (step.recap) markDone(step.id);
      setTimeout(next, 320);
    }
  };
  const stuck = !!step && stuckOn === step.id;
  const canShow = !!step && (!!step.doIt || step.advance === "click") && !stuck;

  // Keys: → / Enter for Next on reading steps, ← for Back, Esc ends the
  // tour (unless a window is open; then Esc closes the window).
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      const windowUp = document.documentElement.hasAttribute("data-dialog-open") || !!document.querySelector("[data-tour=assistant-panel]");
      if (phase !== "steps") {
        if (e.key === "Escape" && !windowUp) {
          e.preventDefault();
          if (phase === "welcome") skip();
          else close();
        }
        return;
      }
      if (!step) return;
      if (e.key === "Escape" && !windowUp) {
        e.preventDefault();
        skip();
      } else if ((e.key === "ArrowRight" || e.key === "Enter") && step.advance === "next" && !windowUp) {
        // Enter on a focused button already clicks it.
        if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        leave();
      } else if (e.key === "ArrowLeft" && canBack && !windowUp) {
        e.preventDefault();
        back();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, phase, step, canBack, back, skip, close]);

  // The card's real size, for placing it.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [active, phase]);

  if (!active) return null;
  if (phase !== "steps") {
    return createPortal(
      <div data-tour-ui className="fixed inset-0 z-[200] flex items-end justify-center px-3 pb-[var(--sheet-lift)] pt-[calc(var(--sat)+12px)] sm:items-center sm:p-3" aria-live="polite">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: MOTION.content / 1000 }} className="absolute inset-0 backdrop-blur-[3px]" style={{ background: DIM }} />
        <motion.div
          ref={cardRef}
          role="region"
          aria-label="Docket tour"
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={CALM_TRANSITION}
          className="glass dialog-surface relative max-h-[calc(var(--app-h)-var(--sat)-var(--sheet-lift)-12px)] w-[min(440px,calc(100vw-24px))] overflow-y-auto rounded-[28px] p-6 max-sm:p-5"
        >
          {phase === "welcome" ? <Welcome /> : <Finish />}
        </motion.div>
      </div>,
      document.body
    );
  }
  if (!step) return null;

  const centered = !step.target;
  // An optional step stays out of sight until its target shows up, so a
  // new account with nothing to point at never sees a card flash and skip.
  const waiting = !!step.optional && !centered && !rect;
  const isAction = step.advance !== "next";
  const progress = progressAt(plan, stepIndex);
  const ChapterIcon = progress.chapter ? CHAPTER_ICON[progress.chapter] : MapPin;
  const pos = typeof window === "undefined" ? { left: 0, top: 0 } : placeCard(centered ? null : rect, size.w, size.h);
  const ease = "cubic-bezier(0.22,1,0.36,1)";
  const vw = typeof window === "undefined" ? 0 : window.innerWidth;
  const vh = typeof window === "undefined" ? 0 : window.innerHeight;

  // On <body> itself, so it sits above every window and menu (they portal
  // there too) rather than inside the app's own layers.
  return createPortal(
    <div data-tour-ui className="pointer-events-none fixed inset-0 z-[200]" aria-live="polite" style={waiting ? { opacity: 0, visibility: "hidden" } : undefined}>
      {rect && !centered ? (
        <>
          {/* Four panes around the highlight catch stray taps; the
              highlight itself is open, so the real button works. */}
          <div className="pointer-events-auto absolute left-0 right-0 top-0" style={{ height: Math.max(0, rect.top) }} />
          <div className="pointer-events-auto absolute left-0 right-0" style={{ top: rect.top + rect.height, bottom: 0 }} />
          <div className="pointer-events-auto absolute left-0" style={{ top: rect.top, height: rect.height, width: Math.max(0, rect.left) }} />
          <div className="pointer-events-auto absolute" style={{ top: rect.top, height: rect.height, left: rect.left + rect.width, width: Math.max(0, vw - rect.left - rect.width) }} />
          <Spotlight rect={rect} vw={vw} vh={vh} ping={isAction} />
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: MOTION.content / 1000 }}
          className="pointer-events-auto absolute inset-0"
          style={{ background: DIM, height: vh || "100%" }}
        />
      )}

      <div
        ref={cardRef}
        role="region"
        aria-label="Docket tour"
        className="pointer-events-auto absolute w-[min(372px,calc(100vw-24px))]"
        style={{ top: pos.top, left: pos.left, transition: `top 460ms ${ease}, left 460ms ${ease}` }}
      >
        <div className="glass dialog-surface relative overflow-hidden rounded-[24px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
              transition={{ duration: MOTION.content / 1000, ease: EASE }}
              className="p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-[12px] font-semibold text-foreground-muted">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <ChapterIcon className="size-3.5" />
                  </span>
                  <span className="truncate">{progress.chapterTitle}</span>
                  <span className="shrink-0 tabular-nums text-foreground-subtle">
                    {progress.stepInChapter} of {progress.chapterLength}
                  </span>
                </span>
                <button onClick={skip} className="glass-control flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-foreground-subtle transition-colors hover:text-foreground" aria-label="End tour">
                  End tour <X className="size-3" />
                </button>
              </div>
              <p className="mt-3.5 text-balance text-[18px] font-semibold leading-snug tracking-[-0.01em] text-foreground">{step.title}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-foreground-muted">{step.body}</p>
              {(isAction && step.hint) || step.keys ? (
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  {isAction && step.hint && (
                    <span className="flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1.5 text-[13px] font-semibold text-accent">
                      <MousePointerClick className="tour-nudge size-4 shrink-0" />
                      {stuck ? "Can't see it here? Skip ahead" : step.hint}
                    </span>
                  )}
                  {step.keys && (
                    <span className="flex items-center gap-1 text-[12px] text-foreground-subtle max-sm:hidden">
                      {isAction ? "or press" : "Shortcut"}
                      {step.keys.map((k) => (
                        <kbd key={k} className="glass-control min-w-6 rounded-[7px] px-1.5 py-0.5 text-center font-sans text-[12px] font-semibold text-foreground">
                          {k}
                        </kbd>
                      ))}
                    </span>
                  )}
                </div>
              ) : null}
              <div className="mt-4 flex items-center gap-2">
                {canBack && !isAction && (
                  <button onClick={back} aria-label="Back" className="glass-control flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
                    <ArrowLeft className="size-4" />
                  </button>
                )}
                {isAction && (
                  <button onClick={leave} className="rounded-full px-2.5 py-1.5 text-[13px] font-medium text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
                    Skip
                  </button>
                )}
                <span className="flex-1" />
                {isAction && canShow && (
                  <button onClick={showMe} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
                    <Play className="size-3.5" /> Show me
                  </button>
                )}
                {(!isAction || stuck) && (
                  <button onClick={leave} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground transition-transform active:scale-[0.97]">
                    {stepIndex + 1 >= plan.length ? "Finish" : "Next"} <ArrowRight className="size-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
          {/* One segment per chapter. */}
          <div className="flex gap-1 px-5 pb-4" aria-hidden>
            {progress.fill.map((f) => (
              <span key={f.id} className="h-1 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                <motion.span className="block h-full origin-left rounded-full bg-accent" initial={false} animate={{ scaleX: f.value }} transition={{ duration: MOTION.content / 1000, ease: EASE }} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** The dimmed screen with a rounded hole over the highlight. Drawn as one
 * SVG path (a giant box-shadow doesn't always paint over Docket's glass
 * layers), and the hole glides from one target to the next. */
function Spotlight({ rect, vw, vh, ping }: { rect: Rect; vw: number; vh: number; ping: boolean }) {
  const [shown, setShown] = useState(rect);
  const current = useRef(rect);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const step = () => {
      const c = current.current;
      const k = still ? 1 : 0.2;
      const n = { top: c.top + (rect.top - c.top) * k, left: c.left + (rect.left - c.left) * k, width: c.width + (rect.width - c.width) * k, height: c.height + (rect.height - c.height) * k };
      const close = Math.abs(n.top - rect.top) + Math.abs(n.left - rect.left) + Math.abs(n.width - rect.width) + Math.abs(n.height - rect.height) < 1;
      current.current = close ? rect : n;
      setShown(current.current);
      if (!close) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rect]);
  const { top: y, left: x, width: w, height: h } = shown;
  const r = Math.min(18, w / 2, h / 2);
  const hole = `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  return (
    <>
      <motion.svg aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: MOTION.content / 1000 }} className="absolute inset-0" width={vw} height={vh}>
        <path d={`M0 0H${vw}V${vh}H0Z${hole}`} fill={DIM} fillRule="evenodd" />
        <path d={hole} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={2} />
      </motion.svg>
      {ping && <span className="tour-ping absolute rounded-[18px] ring-2 ring-[var(--accent)]" style={{ top: y, left: x, width: w, height: h }} />}
    </>
  );
}

/** First card: a personal hello, and pick what to learn. */
function Welcome() {
  const { begin, skip, seenChapters } = useTour();
  const { data: me } = useMe();
  const { assignments, isLoading } = useAssignments({ excludeHidden: true });
  const [now] = useState(() => Date.now());
  const first = me?.user?.name?.trim().split(/\s+/)[0];
  const returning = seenChapters.length > 0;
  const { fun } = useFun();
  const CHAPTERS = chaptersFor(fun);
  // Fresh runs pick everything; a replay picks what they haven't seen.
  const [picked, setPicked] = useState<Set<ChapterId>>(() => new Set(returning ? CHAPTERS.filter((c) => !seenChapters.includes(c.id)).map((c) => c.id) : CHAPTERS.map((c) => c.id)));
  // The basics are always in a first tour; a replay can leave them out.
  const locked = (c: (typeof CHAPTERS)[number]) => !!c.required && !returning;
  const plan = useMemo(() => planFor([...picked], { only: returning }), [picked, returning]);
  const time = formatEstimate(estimateSeconds(plan, ACTION_STEPS));
  const line = useMemo(() => {
    if (isLoading || !me) return null;
    return welcomeLine({
      connected: !!me.canvasConnection,
      now,
      assignments: assignments.map((a) => ({ dueAt: a.dueAt, courseId: a.courseId, done: a.status === "completed" || a.status === "excused" })),
    });
  }, [assignments, isLoading, me, now]);

  const toggle = (id: ChapterId) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="flex flex-col">
      <motion.span
        initial={{ scale: 0.9, rotate: -6, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ ...CALM_TRANSITION, delay: 0.08 }}
        className="glass-tint flex size-12 items-center justify-center rounded-[16px] text-accent-foreground"
      >
        <Check className="size-6" weight="bold" />
      </motion.span>
      <p className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-foreground">
        {returning ? "Pick up the tour" : first ? `Welcome to Docket, ${first}` : "Welcome to Docket"}
      </p>
      <p className="mt-2 min-h-[2.75em] text-[14px] leading-relaxed text-foreground-muted">
        {returning ? "Choose what you'd like to see. Anything you've already done is marked." : line ?? "Getting your classes ready…"}
      </p>

      <p className="mt-5 text-[12px] font-semibold text-foreground-subtle">What should we show you?</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {CHAPTERS.map((c, i) => {
          const Icon = CHAPTER_ICON[c.id];
          const on = picked.has(c.id) || locked(c);
          const seen = seenChapters.includes(c.id);
          return (
            <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.12 + i * 0.04 }}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-disabled={locked(c) || undefined}
                title={locked(c) ? "Always included" : undefined}
                onClick={() => !locked(c) && toggle(c.id)}
                className={cn(
                  "glass-control flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-[opacity,transform,scale] duration-200 active:scale-[0.99]",
                  !on && "opacity-60",
                  locked(c) && "cursor-default active:scale-100"
                )}
              >
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px] transition-colors", on ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-subtle")}>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
                    {c.title}
                    {seen && <span className="rounded-full bg-success/12 px-1.5 py-px text-[11px] font-semibold text-success">Seen</span>}
                  </span>
                  <span className="block truncate text-[12px] text-foreground-muted">{c.blurb}</span>
                </span>
                <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors", on ? "border-transparent bg-accent text-accent-foreground" : "border-border")}>
                  {on && (locked(c) ? <Lock className="size-2.5" /> : <Check className="size-3" strokeWidth={3} />)}
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>

      <div className="mt-5 flex flex-col gap-2">
        <button
          
          onClick={() => begin([...picked], { only: returning })}
          disabled={plan.length === 0}
          className="glass-tint flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground transition-[transform,scale,opacity] active:scale-[0.98] disabled:opacity-50"
        >
          Show me around <span className="font-medium opacity-80">· {time}</span>
        </button>
        <button onClick={skip} className="h-9 rounded-full text-[13px] font-medium text-foreground-subtle transition-colors hover:text-foreground">
          I&apos;ll explore on my own
        </button>
      </div>
    </div>
  );
}

/** Last card: what they did, and what's left to try. */
function Finish() {
  const { done, close, start, seenChapters } = useTour();
  const { fun } = useFun();
  const CHAPTERS = chaptersFor(fun);
  const lines = Object.values(TOUR_STEPS).filter((s) => s.recap && done.includes(s.id)).map((s) => s.recap!);
  const left = CHAPTERS.filter((c) => !seenChapters.includes(c.id));
  const rewardsSeen = fun && seenChapters.includes("rewards");
  return (
    <div className="relative flex flex-col items-center text-center">
      <Burst />
      <motion.span
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...CALM_TRANSITION, delay: 0.05 }}
        className="relative mt-1 flex size-14 items-center justify-center rounded-full bg-success text-white"
      >
        <Check className="size-7" strokeWidth={3} />
      </motion.span>
      <p className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-foreground">You&apos;re all set</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-foreground-muted">
        {lines.length > 0 ? `You tried ${lines.length} ${lines.length === 1 ? "thing" : "things"} already.` : "Docket keeps up with Canvas on its own from here."}
      </p>
      {lines.length > 0 && (
        <ul className="mt-3 flex w-full flex-wrap justify-center gap-1.5">
          {lines.map((l, i) => (
            <motion.li
              key={l}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.2 + i * 0.05 }}
              className="glass-control flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-[13px] font-medium text-foreground"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-3" strokeWidth={3} />
              </span>
              {l}
            </motion.li>
          ))}
        </ul>
      )}

      {(left.length > 0 || rewardsSeen) && (
        <div className="mt-5 w-full text-left">
          <p className="text-[12px] font-semibold text-foreground-subtle">Keep going</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {left.map((c) => {
              const Icon = CHAPTER_ICON[c.id];
              return (
                <button key={c.id} onClick={() => start({ chapters: [c.id] })} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
                  <Icon className="size-4 text-accent" /> {c.title}
                </button>
              );
            })}
            {rewardsSeen && (
              <button
                onClick={() => {
                  close();
                  openUi("rewards-tour");
                }}
                className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground"
              >
                <Flame className="size-4 text-accent" /> How Rewards works
              </button>
            )}
          </div>
        </div>
      )}

      <p className="mt-4 text-[12px] leading-relaxed text-foreground-subtle">Replay any part from Settings, Help, or ask the assistant for the tour.</p>
      <button onClick={close} className="glass-tint mt-3 flex h-11 w-full items-center justify-center rounded-full text-[15px] font-semibold text-accent-foreground transition-transform active:scale-[0.98]">
        Start using Docket
      </button>
    </div>
  );
}

/** A little burst of color behind the check. */
function Burst() {
  const colors = ["var(--accent)", "var(--success)", "var(--warning)", "#ec4899", "#8b5cf6"];
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-8 size-0">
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
