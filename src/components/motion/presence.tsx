"use client";

import { AnimatePresence, PresenceContext, usePresence } from "framer-motion";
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

export const EASE = [0.32, 0.72, 0, 1] as const;

/** Collapse timing, shared by every row, card and section. A symmetric
 * ease-in-out: a decelerating curve crawls through the last few pixels,
 * which reads as "stopped early, then snapped shut". */
export const COLLAPSE_MS = 400;
const COLLAPSE_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

/**
 * Smoothly closes an element down to *zero* space — its height, padding,
 * border and margins, plus the flex/grid gap it shares with a neighbour.
 * Leaving the gap behind is what used to make lists jump right at the end,
 * when the element was finally removed. Resolves once it takes up no room,
 * so removing it afterwards is invisible.
 */
export function collapseElement(el: HTMLElement, { slide = false }: { slide?: boolean } = {}): Promise<void> {
  if (el.dataset.collapsed) return Promise.resolve();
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
  el.style.overflow = "hidden";
  el.style.pointerEvents = "none";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const anim = el.animate(
    [
      {
        height: `${el.offsetHeight}px`,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        borderTopWidth: cs.borderTopWidth,
        borderBottomWidth: cs.borderBottomWidth,
        marginTop: cs.marginTop,
        marginBottom: cs.marginBottom,
        opacity: 1,
        transform: "none",
      },
      { opacity: 0, offset: 0.7 },
      {
        height: "0px",
        paddingTop: "0px",
        paddingBottom: "0px",
        borderTopWidth: "0px",
        borderBottomWidth: "0px",
        marginTop: `${mt}px`,
        marginBottom: `${mb}px`,
        opacity: 0,
        transform: slide ? "translateX(16px) scale(0.985)" : "scale(0.985)",
      },
    ],
    { duration: reduce ? 1 : COLLAPSE_MS, easing: COLLAPSE_EASE, fill: "forwards" }
  );
  return anim.finished.then(
    () => {
      el.dataset.collapsed = "1";
      // Safety net: if nothing removes it (the list changed its mind),
      // open it back up rather than leaving an invisible block.
      setTimeout(() => {
        if (!el.isConnected) return;
        anim.cancel();
        el.style.overflow = "";
        el.style.pointerEvents = "";
        delete el.dataset.collapsed;
      }, 2500);
    },
    () => {}
  );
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
  const h = el.offsetHeight;
  if (!h) return;
  const cs = getComputedStyle(el);
  const parent = el.parentElement;
  const pcs = parent ? getComputedStyle(parent) : null;
  const gap = pcs && /flex|grid/.test(pcs.display) && pcs.flexDirection !== "row" ? parseFloat(pcs.rowGap) || 0 : 0;
  const hasPrev = !!el.previousElementSibling;
  const hasNext = !!el.nextElementSibling;
  el.style.overflow = "hidden";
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
  const done = () => {
    el.style.overflow = "";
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
export function useCollapseOnExit(ref: RefObject<HTMLElement | null>, slide = false) {
  const [isPresent, safeToRemove] = usePresence();
  useEffect(() => {
    if (isPresent) return;
    const el = ref.current;
    if (!el) {
      safeToRemove?.();
      return;
    }
    void collapseElement(el, { slide }).then(() => safeToRemove?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent]);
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
      el.animate([{ opacity: 0, transform: "translateY(-6px) scale(0.985)" }, { opacity: 1, transform: "none" }], {
        duration: 420,
        delay: 60,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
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

export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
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

export function FadeSwap({ id, children }: { id: string; children: ReactNode }) {
  return <RevealSwap key={id}>{children}</RevealSwap>;
}

// Each list/empty state rises in on its own (no wrapper fade, which would
// strip the glass of its blur until the fade finished).
function RevealSwap({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) revealBlocks(ref.current, { distance: 12, stagger: 36, maxSteps: 5, duration: 440 });
  }, []);
  return <div ref={ref}>{children}</div>;
}
