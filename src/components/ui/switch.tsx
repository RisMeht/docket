"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "group peer inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-[background] duration-200",
        "glass-switch",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="glass-thumb pointer-events-none block h-5 w-5 rounded-full transition-[transform,width] duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-active:w-6 data-[state=checked]:translate-x-5 group-active:data-[state=checked]:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}
