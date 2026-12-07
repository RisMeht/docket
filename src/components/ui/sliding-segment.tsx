"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useDragSelect } from "@/lib/use-drag-select";
import { slidePill } from "@/lib/slide-pill";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Tint for the pill when this option is selected (any CSS color). */
  color?: string;
}

/**
 * A glass segmented control whose selected pill glides between options
 * (CSS transform, measured from the button itself — no layout thrash).
 */
export function SlidingSegment<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
  fill = false,
  itemClassName,
  label,
}: {
  options: SegmentOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  className?: string;
  size?: "sm" | "md";
  /** Stretch to the container, options sharing the width equally. */
  fill?: boolean;
  /** Extra classes for each option (e.g. tighter padding). */
  itemClassName?: string;
  /** Accessible name for the group. */
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  const selected = options.find((o) => o.value === value);
  const optionKey = options.map((o) => o.value).join("|");

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = options.findIndex((option) => option.value === value);
    const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : direction ? (current < 0 ? (direction > 0 ? 0 : options.length - 1) : (current + direction + options.length) % options.length) : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    requestAnimationFrame(() => box.current?.querySelector<HTMLButtonElement>(`[data-seg="${next.value}"]`)?.focus());
  }

  useLayoutEffect(() => {
    const b = box.current;
    const p = pill.current;
    if (!b || !p) return;
    const place = () => {
      const el = b.querySelector<HTMLElement>(`[data-seg="${value}"]`);
      if (!el) { p.style.opacity = "0"; return; }
      p.style.opacity = "1";
      // Position glides with transform only (slidePill); the tint of a
      // colored option still fades.
      p.style.transition = placed.current ? "background-color 300ms ease, scale var(--motion-feedback) ease" : "none";
      slidePill(p, el.offsetLeft, el.offsetWidth, placed.current);
      placed.current = true;
    };
    place();
    // Re-measure whenever the track or any option changes size (a label
    // getting bolder, an icon or font loading, a count changing), not only
    // the track: a stale measure left the pill sitting on the wrong option.
    let raf = 0;
    const again = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = 0;
        // Mid-drag the drag owns the pill.
        if (!p.classList.contains("is-dragging")) place();
      });
    };
    const ro = new ResizeObserver(again);
    ro.observe(b);
    for (const el of b.querySelectorAll<HTMLElement>("[data-seg]")) ro.observe(el);
    void document.fonts?.ready.then(again);
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [value, optionKey]);

  const drag = useDragSelect({ box, pill, itemSelector: "[data-seg]", onSelect: (el) => onChange(el.dataset.seg as T) });
  const tint = selected?.color;
  return (
    <div ref={box} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} {...drag} className={cn("glass-control relative touch-pan-y select-none items-center rounded-full p-1", fill ? "flex w-full" : "inline-flex", className)}>
      <span
        ref={pill}
        aria-hidden
        className="segment-pill pointer-events-none absolute bottom-1 left-0 top-1 rounded-full"
        style={
          tint
            ? { position: "absolute", background: `color-mix(in srgb, ${tint} 22%, var(--background))`, boxShadow: `0 0 0 1px color-mix(in srgb, ${tint} 35%, transparent), 0 4px 16px -4px color-mix(in srgb, ${tint} 60%, transparent)` }
            : { position: "absolute" }
        }
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (!selected && o === options[0]) ? 0 : -1}
            data-seg={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative z-[1] flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors duration-300",
              fill && "min-w-0 flex-1",
              size === "sm" ? "px-2.5 py-1 text-[13px]" : "px-3.5 py-1.5 text-[13px]",
              active ? "text-foreground" : "text-foreground-muted hover:text-foreground",
              itemClassName
            )}
            style={active && o.color ? { color: o.color } : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
