"use client";

import { CALM_EASE, CALM_EASE_CSS, LAYOUT_EASE_CSS, MOTION } from "@/lib/motion";
import { AnimatePresence, motion, PresenceContext, usePresence } from "framer-motion";
import { revealBlocks } from "@/components/motion/reveal";
import { useContext, useEffect, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode, type RefObject } from "react";

/*
 * The three pieces every list needs so nothing ever just vanishes:
 *  - RowList: rows animate out (each row owns its exit) instead of being
 *    ripped out of the DOM mid-animation.
 *  - ExitGroup: a whole section (a day, a class) collapses away when its
 *    last row leaves.
 *  - FadeSwap: a list and its empty state cross-fade instead of swapping.
 */

export const EASE = CALM_EASE;

/** Collapse timing, shared by every row, card and section. A symmetric
 * ease-in-out: a decelerating curve crawls through the last few pixels,
 * which reads as "stopped early, then snapped shut". */
export const COLLAPSE_MS = MOTION.layout;
const COLLAPSE_EASE = LAYOUT_EASE_CSS;

/**
 * Smoothly closes an element down to *zero* space — its height, padding,
 * border and margins, plus the flex/grid gap it shares with a neighbour.
 * Leaving the gap behind is what used to make lists jump right at the end,
 * when the element was finally removed. Resolves once it takes up no room,
 * so removing it afterwards is invisible.
 */
const collapsing = new WeakMap<HTMLElement, Promise<void>>();

export function collapseElement(el: HTMLElement, { slide = false }: { slide?: boolean } = {}): Promise<void> {
  if (el.dataset.collapsed) return Promise.resolve();
  const pending = collapsing.get(el);
  if (pending) return pending;
  // Something around this is already closing: it takes this with it, in one
  // motion (a second, nested collapse would fight it).
  for (let p = el.parentElement; p; p = p.parentElement) {
    const around = collapsing.get(p);
    if (around) return around;
  }
  const cs = getComputedStyle(el);
  const parent = el.parentElement;
  const pcs = parent ? getComputedStyle(parent) : null;
  const gap = pcs && /flex|grid/.test(pcs.display) && pcs.flexDirection !== "row" ? parseFloat(pcs.rowGap) || 0 : 0;
  // Close the gap on the side that has a neighbour.
  const shown = (n: Element | null) => {
    while (n && (n as HTMLElement).dataset?.collapsed) n = n.nextElementSibling;
    return n;
  };
  const hasPrev = !!el.previousElementSibling;
  const hasNext = !!shown(el.nextElementSibling);
  const mt = hasPrev ? -gap : 0;
  const mb = !hasPrev && hasNext ? -gap : 0;
  // The height on screen, read before anything about its layout changes.
  const startHeight = el.offsetHeight;
  el.style.overflow = "hidden";
  el.style.pointerEvents = "none";
  // Same as expandElement: out of flex sharing while it closes, so it starts
  // from exactly the height on screen.
  const shrink = el.style.flexShrink;
  el.style.flexShrink = "0";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The content fades out first, at once, on a quick ease-out; the space
  // closes a beat later. Sharing one slow-start curve made a card look like
  // it shrank (clipped while still solid) and only then faded: "glitchy".
  const fadeMs = reduce ? 1 : Math.round(COLLAPSE_MS * 0.42);
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fadeMs, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" });
  const anim = el.animate(
    [
      {
        height: `${startHeight}px`,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        borderTopWidth: cs.borderTopWidth,
        borderBottomWidth: cs.borderBottomWidth,
        marginTop: cs.marginTop,
        marginBottom: cs.marginBottom,
        transform: "none",
      },
      {
        height: "0px",
        paddingTop: "0px",
        paddingBottom: "0px",
        borderTopWidth: "0px",
        borderBottomWidth: "0px",
        marginTop: `${mt}px`,
        marginBottom: `${mb}px`,
        transform: slide ? "translateX(4px)" : "none",
      },
    ],
    { duration: reduce ? 1 : COLLAPSE_MS, delay: reduce ? 0 : Math.round(fadeMs * 0.45), easing: COLLAPSE_EASE, fill: "both" }
  );
  // Tagged so moving rows (useFlipOnMove) leave sliding sections alone.
  anim.id = "row-size";
  const finished = anim.finished.then(
    () => { el.dataset.collapsed = "1"; },
    () => { el.style.overflow = ""; el.style.pointerEvents = ""; el.style.flexShrink = shrink; }
  ).finally(() => collapsing.delete(el));
  collapsing.set(el, finished);
  return finished;
}

/** An ancestor that's opening or closing right now (a size animation). */
function sizeAnimatingAncestor(el: HTMLElement) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (collapsing.has(p)) return p;
    for (const a of p.getAnimations()) if (a.id === "row-size" && a.playState === "running") return p;
  }
  return null;
}

/**
 * The opposite of collapseElement: something that turns up after the page
 * is already on screen (a banner, an alert, a section coming back) opens
 * its own space smoothly, so everything below glides down instead of
 * jumping. Space only (height, padding, margins, the shared gap) — no
 * opacity here, so glass inside keeps its blur; the content fades itself.
 */
export function expandElement(el: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Never stack: if something around this is already opening, it reveals
  // this too. Two size animations on top of each other is what made things
  // glide, stall, and then jump.
  if (sizeAnimatingAncestor(el)) return;
  // Never nest: a row inside this one may have started opening first (child
  // effects run before parents). Measured mid-way, this would aim for a
  // height that's too short, hold there, then snap open when it finished.
  // Stop theirs; this one opening reveals them in a single motion.
  for (const a of el.getAnimations({ subtree: true })) {
    if (a.id === "row-size" && a.effect && (a.effect as KeyframeEffect).target !== el) a.cancel();
  }
  const h = el.offsetHeight;
  if (!h) return;
  const cs = getComputedStyle(el);
  const parent = el.parentElement;
  const pcs = parent ? getComputedStyle(parent) : null;
  const gap = pcs && /flex|grid/.test(pcs.display) && pcs.flexDirection !== "row" ? parseFloat(pcs.rowGap) || 0 : 0;
  const hasPrev = !!el.previousElementSibling;
  const hasNext = !!el.nextElementSibling;
  el.style.overflow = "hidden";
  // In a container that shares its height (flex-shrink), the browser keeps
  // shrinking the animated height too, so it never reaches its target and
  // snaps the rest of the way when the animation ends. Hold it out of the
  // sharing while it opens; its final size was measured with sharing on.
  const shrink = el.style.flexShrink;
  el.style.flexShrink = "0";
  const anim = el.animate(
    [
      {
        height: "0px",
        paddingTop: "0px",
        paddingBottom: "0px",
        borderTopWidth: "0px",
        borderBottomWidth: "0px",
        marginTop: `${hasPrev ? -gap : 0}px`,
        marginBottom: `${!hasPrev && hasNext ? -gap : 0}px`,
      },
      {
        height: `${h}px`,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        borderTopWidth: cs.borderTopWidth,
        borderBottomWidth: cs.borderBottomWidth,
        marginTop: cs.marginTop,
        marginBottom: cs.marginBottom,
      },
    ],
    { duration: COLLAPSE_MS + 40, easing: COLLAPSE_EASE }
  );
  // Tagged so moving rows (useFlipOnMove) leave sliding sections alone.
  anim.id = "row-size";
  const done = () => {
    el.style.overflow = "";
    el.style.flexShrink = shrink;
  };
  anim.finished.then(done, done);
}

/** Collapse a list row. If it's the last row left in its section (a day,
 * "Missing", …) the whole section closes in the same single motion,
 * instead of the row closing and then the header closing after it. */
export function collapseRow(row: HTMLElement): Promise<void> {
  const group = row.closest<HTMLElement>("[data-collapse-group]");
  const others = group ? [...group.querySelectorAll<HTMLElement>("[data-row]")].filter((r) => r !== row && !r.dataset.collapsed) : [1];
  if (group && others.length === 0) {
    return collapseElement(group).then(() => {
      row.dataset.collapsed = "1";
    });
  }
  return collapseElement(row, { slide: true });
}

/** Inside AnimatePresence: collapse (as above) before being removed. */
export function useCollapseOnExit(ref: RefObject<HTMLElement | null>, slide = false, enabled = true) {
  const [isPresent, safeToRemove] = usePresence();
  useEffect(() => {
    if (isPresent || !enabled) {
      const el = ref.current;
      if (el?.dataset.collapsed || (el && collapsing.has(el))) {
        for (const animation of el.getAnimations()) if (animation.id === "row-size") animation.cancel();
        el.style.overflow = "";
        el.style.pointerEvents = "";
        delete el.dataset.collapsed;
      }
      // A parent Motion row can own the exit animation. usePresence still
      // registers this child, so release our registration instead of
      // leaving the parent's finished, invisible row attached forever.
      if (!isPresent && !enabled) safeToRemove?.();
      return;
    }
    const el = ref.current;
    if (!el) {
      safeToRemove?.();
      return;
    }
    let exiting = true;
    void collapseElement(el, { slide }).then(() => { if (exiting) safeToRemove?.(); });
    return () => { exiting = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent, enabled]);
}

/**
 * Inside AnimatePresence: when this mounts *after* the list was already
 * showing (a row starred, a note added), open its space smoothly and fade
 * it in — instead of it popping into place and shoving the rest down.
 * First-render children (AnimatePresence initial={false}) stay put.
 * `fade` is for plain rows; glass blocks fade themselves.
 */
export function useExpandOnEnter(ref: RefObject<HTMLElement | null>, { fade = false, skip = false }: { fade?: boolean; skip?: boolean } = {}) {
  const presence = useContext(PresenceContext);
  const entering = !skip && presence !== null && presence.initial !== false;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!entering || !el) return;
    expandElement(el);
    if (fade && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], {
        duration: MOTION.content,
        delay: 0,
        easing: CALM_EASE_CSS,
        fill: "backwards",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** A block that collapses away when it leaves an AnimatePresence. */
export function Collapse({ children, group, noEnter, ...rest }: HTMLAttributes<HTMLDivElement> & { group?: boolean; noEnter?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useCollapseOnExit(ref);
  useExpandOnEnter(ref, { skip: noEnter });
  return (
    <div ref={ref} data-collapse-group={group || undefined} {...rest}>
      {children}
    </div>
  );
}

export function RowList({ children, className, layout = false, mode = "sync" }: { children: ReactNode; className?: string; layout?: boolean; mode?: "sync" | "wait" | "popLayout" }) {
  return (
    <motion.div layout={layout || undefined} className={className}>
      {/* Rows close their own gap (useCollapseOnExit), so unless this list
          glides with framer layout, an exit needn't re-render every row:
          a stable presence context keeps memoized rows still. */}
      <AnimatePresence initial={false} mode={mode} presenceAffectsLayout={layout}>{children}</AnimatePresence>
    </motion.div>
  );
}

/** A whole section that collapses away (gap included) when it leaves. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ExitGroup({ children, className, gap }: { children: ReactNode; className?: string; gap?: number }) {
  return <Collapse group className={className}>{children}</Collapse>;
}

export function GroupList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
  );
}

export function FadeSwap({ id, children, quiet = false }: { id: string; children: ReactNode; quiet?: boolean }) {
  return <RevealSwap key={id} quiet={quiet}>{children}</RevealSwap>;
}

// Each list/empty state rises in on its own (no wrapper fade, which would
// strip the glass of its blur until the fade finished).
function RevealSwap({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!quiet && ref.current) revealBlocks(ref.current, { distance: 4, stagger: 0, maxSteps: 0, duration: MOTION.content });
  }, [quiet]);
  return <div ref={ref}>{children}</div>;
}

/* ---------- Rows glide to their new spot instead of teleporting ---------- */

// Last known layout position of each row by id, so a row that moves to
// another section (remounting there) can glide from where it was.
const lastPos = new Map<string, { x: number; y: number }>();
let lastPath = "";

/** Position from layout alone (offsetTop chain): unaffected by transforms
 * (page reveals, a glide already running) and by scrolling. */
function layoutPos(el: HTMLElement) {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

const sectionsSliding = (self: HTMLElement) =>
  document.getAnimations().some((a) => a.id === "row-size" && a.playState === "running" && (a.effect as KeyframeEffect | null)?.target !== self);

/**
 * FLIP for list rows: after each render, compare the row's layout position
 * with the one from its previous render and glide from old to new. Covers a
 * list re-sorting after a sync and items moving between days. While a
 * section is collapsing/expanding, rows already move with it, so the glide
 * steps aside.
 */
export function useFlipOnMove(ref: RefObject<HTMLElement | null>, id?: string) {
  const prev = useRef<{ x: number; y: number } | null>(null);
  const anim = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.collapsed) return;
    // A preview copy can share the same domain ID with a row elsewhere on the
    // page. Undefined opts that copy out of FLIP completely, including its
    // per-instance position history, so it cannot inherit another row's path.
    if (!id) {
      prev.current = null;
      return;
    }
    const pos = layoutPos(el);
    // Positions only mean something on the page they were taken on.
    const path = window.location.pathname;
    if (path !== lastPath) {
      lastPos.clear();
      lastPath = path;
    }
    const stayed = prev.current !== null;
    // Freshly mounted (e.g. moved to another day): start from where this
    // item was last seen on this page.
    const before = prev.current ?? (lastPos.get(id) ?? null);
    prev.current = pos;
    lastPos.set(id, pos);
    if (!before) return;
    const dx = before.x - pos.x;
    const dy = before.y - pos.y;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A row that stayed put while a section above slid open or shut is
    // already moving with it; don't fight that.
    if (stayed && sectionsSliding(el)) return;
    // Start from wherever a running glide has it right now.
    let ox = 0;
    let oy = 0;
    if (anim.current && anim.current.playState === "running") {
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform);
      ox = m.m41;
      oy = m.m42;
      anim.current.cancel();
    }
    anim.current = el.animate([{ transform: `translate(${dx + ox}px, ${dy + oy}px)` }, { transform: "translate(0, 0)" }], {
      duration: Math.min(900, MOTION.layout + Math.hypot(dx, dy) * 0.3),
      easing: CALM_EASE_CSS,
    });
  });
  // On the way out, note where it was (it may reappear in another day).
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (id && el && el.isConnected && window.location.pathname === lastPath) lastPos.set(id, layoutPos(el));
    };
  }, [ref, id]);
}
