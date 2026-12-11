"use client";

import { Activity, startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CALM_EASE_CSS } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Switching between views of the same data (a segmented control or tabs)
 * without a blank frame.
 *
 * - Every view you've opened stays mounted behind React's <Activity>, so
 *   coming back is instant: no remount, no refetch, no loading state.
 * - The old view stays on screen for a moment, laid over the new one, and
 *   the two cross-fade with a short slide toward the side the tab moved.
 * - The container's height glides from the old view's height to the new
 *   one's instead of jumping, so nothing below it lurches.
 * - Fades go through --lg-fade (liquid-glass.css, section 12), so glass
 *   inside a view keeps its blur on every frame.
 * - Reduced motion: a short cross-fade only, no slide and no height glide.
 * - `instant`: no motion at all. For a list switched many times a day
 *   (Today's tabs), where the tab bar's thumb carries the motion and the
 *   list just appears, in the same frame, with nothing animating over it.
 */

const SWAP_MS = 200;
const LEAVE_MS = 150;
const HEIGHT_MS = 240;

/** Fading --lg-fade needs @property; without it the fade would flip at the
 * halfway point (a blank frame), so those browsers get the slide alone. */
const canFade = () => typeof CSS !== "undefined" && "registerProperty" in CSS;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SwapPanels<T extends string>({
  value,
  order,
  render,
  label,
  className,
  panelClassName,
  fill = false,
  instant = false,
}: {
  value: T;
  /** Every view in tab order (decides which way a switch slides). */
  order: readonly T[];
  render: (value: T) => ReactNode;
  /** An accessible name for each view's panel. */
  label?: (value: T) => string;
  className?: string;
  /** Classes for each view's own wrapper (for flex layouts that fill a height). */
  panelClassName?: string;
  /** The views fill a fixed height: the old view leaves at full size. */
  fill?: boolean;
  /** Swap with no animation (see above). */
  instant?: boolean;
}) {
  const [visited, setVisited] = useState<T[]>(() => [value]);
  const [shown, setShown] = useState(value);
  const [leaving, setLeaving] = useState<T | null>(null);
  const [dir, setDir] = useState(0);
  // A new value: the old view starts leaving, the new one joins the set.
  if (value !== shown) {
    setShown(value);
    setLeaving(instant ? null : shown);
    setDir(Math.sign(order.indexOf(value) - order.indexOf(shown)) || 1);
    if (!visited.includes(value)) setVisited([...visited, value]);
  }

  // Instant lists (Today) get every view ready once the page is idle: hidden
  // <Activity> renders at low priority, so the first switch to a tab is a
  // show, not a mount (it was ~120 ms on a throttled phone).
  useEffect(() => {
    if (!instant) return;
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const cic = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => startTransition(() => setVisited((v) => (order.every((o) => v.includes(o)) ? v : [...v, ...order.filter((o) => !v.includes(o))]))), { timeout: 3000 } as IdleRequestOptions);
    return () => cic(id);
  }, [instant, order]);

  const outer = useRef<HTMLDivElement>(null);
  const panels = useRef(new Map<T, HTMLDivElement>());
  const lastHeight = useRef<number | null>(null);
  const first = useRef(true);

  // Remember the settled height, so a switch knows where to glide from.
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (!el.getAnimations().some((a) => a.id === "swap-height")) lastHeight.current = el.offsetHeight;
    });
    ro.observe(el);
    lastHeight.current = el.offsetHeight;
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const box = outer.current;
    const next = panels.current.get(value);
    // Nothing to animate, and no reason to force a layout mid-commit.
    if (instant) return;
    const prev = leaving ? panels.current.get(leaving) : undefined;
    if (!box || !next) return;
    const reduce = reducedMotion();
    const fade = canFade();
    const options = (duration: number, id: string): KeyframeAnimationOptions => ({ duration, easing: CALM_EASE_CSS, id });

    for (const el of [next, prev]) el?.getAnimations().forEach((a) => a.id.startsWith("swap") && a.cancel());
    // Views that left earlier are hidden now; drop their finished fade-outs.
    panels.current.forEach((el) => {
      if (el !== prev && el !== next) el.getAnimations().forEach((a) => a.id === "swap-out" && a.cancel());
    });

    // The new view arrives: a short slide in from the side it came from.
    const enter: Keyframe = {};
    const settle: Keyframe = {};
    if (!reduce) {
      enter.transform = `translateX(${dir * 10}px)`;
      settle.transform = "none";
    }
    if (fade) {
      enter["--lg-fade"] = 0;
      settle["--lg-fade"] = 1;
    }
    if (Object.keys(enter).length) next.animate([enter, settle], options(reduce ? 120 : SWAP_MS, "swap-in"));

    // The old view drifts the other way and fades, then steps out.
    let leave: Animation | null = null;
    if (prev) {
      const outFrames: Keyframe[] = [
        { transform: "none", ...(fade ? { "--lg-fade": 1 } : { opacity: 1 }) },
        { transform: reduce ? "none" : `translateX(${dir * -8}px)`, ...(fade ? { "--lg-fade": 0 } : { opacity: 0 }) },
      ];
      leave = prev.animate(outFrames, { ...options(reduce ? 120 : LEAVE_MS, "swap-out"), fill: "forwards" });
      leave.onfinish = () => setLeaving((cur) => (cur === leaving ? null : cur));
    }

    // The container glides between the two heights.
    const from = lastHeight.current;
    const to = next.offsetHeight;
    box.getAnimations().forEach((a) => a.id === "swap-height" && a.cancel());
    if (!reduce && from != null && Math.abs(from - to) > 1) {
      // A big jump far past the fold isn't seen; cap the travel so the glide
      // stays quick and the end is what's on screen.
      const cap = window.innerHeight * 1.25;
      const start = Math.abs(from - to) > cap ? to + Math.sign(from - to) * cap : from;
      box.style.overflow = "clip";
      const grow = box.animate([{ height: `${start}px` }, { height: `${to}px` }], options(HEIGHT_MS, "swap-height"));
      const done = () => {
        box.style.overflow = "";
        lastHeight.current = box.offsetHeight;
      };
      grow.onfinish = done;
      grow.oncancel = done;
    } else {
      lastHeight.current = to;
    }
    if (!prev) return;
    return () => {
      if (leave) leave.onfinish = null;
    };
    // Only a switch runs this; data changes inside a view animate themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div ref={outer} className={cn("swap-panels relative", className)}>
      {order
        .filter((v) => visited.includes(v))
        .map((v) => {
          const active = v === value;
          const out = v === leaving && !active;
          return (
            <Activity key={v} mode={active || out ? "visible" : "hidden"}>
              <div
                ref={(el) => {
                  if (el) panels.current.set(v, el);
                  else panels.current.delete(v);
                }}
                role="tabpanel"
                aria-label={label?.(v)}
                aria-hidden={out || undefined}
                inert={out || undefined}
                data-swap={active ? "active" : out ? "leaving" : "hidden"}
                className={cn("lg-fade", panelClassName, out && (fill ? "pointer-events-none absolute inset-0" : "pointer-events-none absolute inset-x-0 top-0"))}
              >
                {render(v)}
              </div>
            </Activity>
          );
        })}
    </div>
  );
}
