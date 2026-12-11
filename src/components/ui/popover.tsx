"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
import { popperPadding } from "@/lib/safe-area";
import { MenuGrabber } from "./menu-grabber";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;

/** On phones a popover rises as a bottom sheet (styles/mobile.css), the
 * same as menus, so it is never cut off or hidden under the notch.
 * `phone="anchored"` keeps it beside its trigger for small helpers that
 * only make sense next to what they describe. */
export function PopoverContent({
  className,
  align = "center",
  sideOffset = 8,
  phone = "sheet",
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> & { phone?: "sheet" | "anchored" }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        collisionPadding={popperPadding()}
        align={align}
        sideOffset={sideOffset}
        data-anchored={phone === "anchored" ? "" : undefined}
        className={cn(
          "glass menu-surface z-50 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain rounded-[var(--radius-lg)] p-4 outline-none [overflow-wrap:anywhere] origin-[var(--radix-popover-content-transform-origin)] data-[state=open]:animate-menu-in data-[state=closed]:animate-menu-out",
          className
        )}
        {...props}
      >
        {phone === "sheet" && <MenuGrabber />}
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
