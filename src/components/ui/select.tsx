"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";
import { popperPadding } from "@/lib/safe-area";
import { MenuGrabber } from "./menu-grabber";

export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        "flex h-10 min-w-0 w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border-strong bg-surface-2 px-3.5 text-sm text-foreground outline-none transition-[color,background-color,border-color,box-shadow] duration-150 [&>span]:min-w-0 [&>span]:truncate",
        "focus:border-accent focus:ring-2 focus:ring-[var(--accent-ring)] data-[placeholder]:text-foreground-subtle",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="shrink-0">
        <ChevronDown className="size-4 text-foreground-subtle" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = "popper",
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        collisionPadding={popperPadding()}
        position={position}
        sideOffset={6}
        data-menu=""
        className={cn(
          "glass menu-surface z-50 flex max-h-[min(var(--radix-select-content-available-height),22rem)] min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[var(--radius-md)] origin-[var(--radix-select-content-transform-origin)] data-[state=open]:animate-menu-in data-[state=closed]:animate-menu-out",
          className
        )}
        {...props}
      >
        <MenuGrabber />
        <SelectPrimitive.Viewport className="min-h-0 flex-1 overflow-y-auto p-1.5">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        "relative flex min-w-0 cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] py-2 pl-8 pr-3 text-[13px] text-foreground outline-none transition-colors focus:bg-overlay-hover-strong [overflow-wrap:anywhere]",
        className
      )}
      {...props}
    >
      <span className="absolute left-2.5 flex size-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-3.5 text-accent" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}
