"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

type Props = React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>;

/**
 * A switch that feels like iOS: the knob moves the instant you tap (on a
 * soft spring), the track color fades in on the same clock, and the knob
 * stretches while you hold it. Pages often disable a switch while it saves;
 * that never fades it or shows a "not allowed" cursor here: the switch
 * shows the new position right away and just ignores taps until the save
 * lands. If the save fails the page puts `checked` back, and so does this.
 */
export function Switch({ className, checked, onCheckedChange, disabled, ...props }: Props) {
  // What the student just tapped, and what `checked` was when they did.
  // While `checked` hasn't moved yet, show their choice.
  const [pending, setPending] = React.useState<{ value: boolean; base: boolean | undefined } | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const waiting = pending !== null && checked === pending.base;
  const shown = waiting ? pending.value : checked;
  // Disabled because it's saving the tap: look normal. Disabled for real
  // (an option that doesn't apply right now): look dimmed.
  const locked = !!disabled && !waiting;

  return (
    <SwitchPrimitive.Root
      checked={shown}
      onCheckedChange={(v) => {
        if (checked !== undefined) {
          setPending({ value: v, base: checked });
          if (timer.current) clearTimeout(timer.current);
          // A page that never answers doesn't keep a stale position forever.
          timer.current = setTimeout(() => setPending(null), 4000);
        }
        // The knob moves first; the page's change (which can be heavy:
        // Christmas mode swaps the whole background) starts once the glide
        // is already running on the GPU, so it can't hold the knob back.
        let fired = false;
        const fire = () => {
          if (fired) return;
          fired = true;
          onCheckedChange?.(v);
        };
        requestAnimationFrame(() => setTimeout(fire, 16));
        setTimeout(fire, 150);
      }}
      disabled={!!disabled || waiting}
      data-busy={waiting ? "" : undefined}
      data-locked={locked ? "" : undefined}
      className={cn("dk-switch group peer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]", className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="dk-thumb pointer-events-none block" />
    </SwitchPrimitive.Root>
  );
}
