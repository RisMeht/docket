"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
import { useDragSelect } from "@/lib/use-drag-select";
import { revealBlocks } from "@/components/motion/reveal";

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<{ x: number; w: number } | null>(null);
  const pill = React.useRef<HTMLSpanElement>(null);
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

  React.useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      if (active) setBox({ x: active.offsetLeft, w: active.offsetWidth });
    };
    measure();
    const mo = new MutationObserver(measure);
    mo.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-state"] });
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => {
      mo.disconnect();
      ro.disconnect();
    };
  }, []);

  const first = React.useRef(true);
  React.useEffect(() => {
    const p = pill.current;
    if (!box || !p) return;
    if (first.current) {
      first.current = false;
      return;
    }
    p.classList.remove("is-sliding");
    void p.offsetWidth;
    p.classList.add("is-sliding");
  }, [box?.x, box?.w, box]);

  return (
    <TabsPrimitive.List
      ref={ref}
      className={cn("glass-field relative inline-flex touch-pan-y select-none items-center gap-1 rounded-full p-1", className)}
      {...drag}
      {...props}
    >
      {box && (
        <span
          ref={pill}
          aria-hidden="true"
          className="tab-indicator pointer-events-none absolute bottom-1 left-0 top-1 rounded-full"
          style={{ width: box.w, transform: `translateX(${box.x}px)` }}
        />
      )}
      {children}
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative z-10 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-foreground-muted transition-colors duration-300",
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
    // Visible but quick: each card rises out of a light fade, one after
    // another.
    if (ref.current) revealBlocks(ref.current, { distance: 14, stagger: 45, maxSteps: 5, duration: 380, fromOpacity: 0.12, fromScale: 0.985 });
  }, []);
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
