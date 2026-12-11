"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * One glass lens that slides to whichever sibling has `aria-current`.
 * Render it as the first child of a `relative` list; the items stay above
 * it, so it always passes under their labels.
 *
 * What made the old sidebar pill glitch, and what's different here:
 * - it had a backdrop blur that re-sampled while moving (the lens has none);
 * - the clicked row lost its hover fill before the pill arrived (rows now
 *   keep their own hover layer, independent of selection);
 * - it slid slowly across long distances (240ms, quick start, soft stop).
 * The first placement and any resize jump straight into place.
 */
export function SlidingPill({ watch, className }: { watch: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const pill = ref.current;
    const host = pill?.parentElement;
    if (!pill || !host) return;
    const place = (animate: boolean) => {
      const el = host.querySelector<HTMLElement>("[aria-current]:not([aria-current='false'])");
      if (!el) { pill.style.opacity = "0"; placed.current = false; host.removeAttribute("data-pill"); return; }
      // Offsets relative to the host, which is the items' offset parent.
      let x = 0, y = 0;
      for (let node: HTMLElement | null = el; node && node !== host; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
      pill.style.transition = animate && placed.current ? "transform 240ms cubic-bezier(0.32,0.72,0,1), width 240ms cubic-bezier(0.32,0.72,0,1), height 240ms cubic-bezier(0.32,0.72,0,1), opacity 120ms ease-out" : "none";
      pill.style.transform = `translate(${x}px, ${y}px)`;
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.height = `${el.offsetHeight}px`;
      pill.style.opacity = "1";
      placed.current = true;
      // Until now the current row showed its own (identical) fill, so the
      // selection is there from the first paint, not when the app loads.
      host.setAttribute("data-pill", "");
    };
    place(true);
    // Only real size changes re-place instantly. ResizeObserver also reports
    // once as soon as it's attached, which used to cancel the slide mid-way.
    let size = `${host.offsetWidth}x${host.offsetHeight}`;
    const ro = new ResizeObserver(() => {
      const next = `${host.offsetWidth}x${host.offsetHeight}`;
      if (next === size) return;
      size = next;
      place(false);
    });
    ro.observe(host);
    return () => ro.disconnect();
  }, [watch]);

  return <span ref={ref} aria-hidden className={cn("segment-pill sliding-pill pointer-events-none left-0 top-0 opacity-0", className)} style={{ position: "absolute" }} />;
}
