"use client";

import { MOTION } from "@/lib/motion";
import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
import { useDragSelect } from "@/lib/use-drag-select";
import { revealBlocks } from "@/components/motion/reveal";
import { slidePill } from "@/lib/slide-pill";

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const viewport = React.useRef<HTMLDivElement>(null);
  const pill = React.useRef<HTMLSpanElement>(null);
  const settle = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const measureRef = React.useRef<(() => void) | null>(null);
  // Arrow keys move the selection many times in a row: the pill jumps
  // straight there instead of gliding (a keyboard action doesn't animate).
  const keyed = React.useRef(false);
  // Drag the glass pill across tabs; release selects the nearest one
  // (Radix tabs activate on mousedown).
  const drag = useDragSelect({
    box: ref,
    pill,
    itemSelector: '[role="tab"]',
    onSelect: (el) => {
      el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
      el.focus({ preventScroll: true });
    },
  });

  // The pill is placed straight on the DOM (slidePill), never through React
  // state: it moves the moment the selected tab changes, and its glide is a
  // compositor animation that keeps going while the new panel renders.
  React.useLayoutEffect(() => {
    const list = ref.current;
    const p = pill.current;
    if (!list || !p) return;
    let placed = false;
    const measure = () => {
      // Mid-drag the drag owns the pill.
      if (p.classList.contains("is-dragging")) return;
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      if (active) {
        slidePill(p, active.offsetLeft, active.offsetWidth, placed && !keyed.current);
        p.style.visibility = "";
        const scroller = viewport.current;
        if (scroller) {
          const left = active.offsetLeft;
          const right = left + active.offsetWidth;
          // Glide an overflowing bar to the picked tab (it used to jump
          // there in one frame, so the whole bar lurched sideways).
          const behavior: ScrollBehavior = placed && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto";
          if (left < scroller.scrollLeft) scroller.scrollTo({ left: Math.max(0, left - 4), behavior });
          else if (right > scroller.scrollLeft + scroller.clientWidth) scroller.scrollTo({ left: right - scroller.clientWidth + 4, behavior });
        }
      } else {
        p.style.visibility = "hidden";
      }
      placed = true;
    };
    measureRef.current = measure;
    measure();
    const mo = new MutationObserver(measure);
    mo.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-state"] });
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    if (viewport.current) ro.observe(viewport.current);
    return () => {
      mo.disconnect();
      ro.disconnect();
      measureRef.current = null;
      if (settle.current) clearTimeout(settle.current);
    };
  }, []);

  return (
    <div ref={viewport} className="inline-grid max-w-full overflow-x-auto overscroll-x-contain align-middle [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <TabsPrimitive.List
      ref={ref}
      className={cn("glass-field relative inline-flex min-w-max select-none items-center gap-1 rounded-full p-1", className)}
      {...drag}
      onPointerDown={(event) => {
        // A horizontal swipe scrolls an overflowing tab bar on touch.
        // Mouse users can still drag the selected glass pill.
        keyed.current = false;
        const scroller = viewport.current;
        if (event.pointerType === "touch" && scroller && scroller.scrollWidth > scroller.clientWidth) return;
        // A click on another tab: start the glide now, in the same frame as
        // the press, rather than after React has rendered the new tab.
        const tab = (event.target as Element).closest<HTMLElement>('[role="tab"]');
        const p = pill.current;
        if (event.pointerType === "mouse" && event.button === 0 && !event.ctrlKey && !event.metaKey && tab && p && tab.dataset.state !== "active" && !tab.hasAttribute("data-disabled")) {
          slidePill(p, tab.offsetLeft, tab.offsetWidth);
          // If the tab doesn't actually change, settle back on the real one.
          if (settle.current) clearTimeout(settle.current);
          settle.current = setTimeout(() => measureRef.current?.(), 1000);
        }
        drag.onPointerDown(event);
      }}
      onKeyDownCapture={() => {
        keyed.current = true;
      }}
      {...props}
    >
      <span ref={pill} aria-hidden="true" className="tab-indicator pointer-events-none absolute bottom-1 left-0 top-1 rounded-full" style={{ visibility: "hidden" }} />
      {children}
    </TabsPrimitive.List>
    </div>
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative z-10 shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-foreground-muted transition-colors duration-160",
        "data-[state=active]:text-foreground",
        "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-ring)]",
        className
      )}
      {...props}
    />
  );
}

/** Switching tabs: the new panel's cards rise in (glass stays glass —
 * see reveal.ts). Radix keeps this component mounted but only renders its
 * children while the tab is active, so the reveal lives in a child that
 * mounts every time the tab opens (an effect here would only run once). */
export function TabsContent({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  const noReveal = (props as Record<string, unknown>)["data-no-reveal"] !== undefined;
  return (
    <TabsPrimitive.Content className={cn("outline-none", className)} {...props}>
      {noReveal ? children : <RevealOnOpen>{children}</RevealOnOpen>}
    </TabsPrimitive.Content>
  );
}

function RevealOnOpen({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    // One gentle entrance per arriving surface; never fade a glass ancestor.
    if (ref.current) revealBlocks(ref.current, { steadyGlass: true, distance: 3, stagger: 0, maxSteps: 0, duration: MOTION.content, fromOpacity: 0.96, fromScale: 1 });
  }, []);
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
