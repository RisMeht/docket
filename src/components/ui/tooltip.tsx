"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";
import { popperPadding } from "@/lib/safe-area";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        collisionPadding={popperPadding()}
        sideOffset={sideOffset}
        className={cn(
          "tooltip-surface lg-overlay z-50 rounded-[10px] px-2.5 py-1.5 text-[12px] font-medium text-foreground origin-[var(--radix-tooltip-content-transform-origin)] data-[state=delayed-open]:animate-menu-in data-[state=instant-open]:animate-none",
          className
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
