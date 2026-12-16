"use client";

import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight, Circle } from "@/components/icons";
import { cn } from "@/lib/utils";
import { popperPadding } from "@/lib/safe-area";
import { MenuGrabber } from "./menu-grabber";

type OpenState = { open: boolean; setOpen: (open: boolean) => void };
const OpenContext = React.createContext<OpenState | null>(null);

/** Radix's menu root, with its open state held here so the trigger below
 * can open it on a tap instead of on touch-down. Controlled and
 * uncontrolled use both still work. */
export function DropdownMenu({ open: openProp, defaultOpen, onOpenChange, ...props }: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Root>) {
  const [inner, setInner] = React.useState(defaultOpen ?? false);
  const open = openProp ?? inner;
  const changeRef = React.useRef(onOpenChange);
  React.useEffect(() => { changeRef.current = onOpenChange; });
  const controlled = openProp !== undefined;
  const setOpen = React.useCallback((next: boolean) => {
    if (!controlled) setInner(next);
    changeRef.current?.(next);
  }, [controlled]);
  const value = React.useMemo(() => ({ open, setOpen }), [open, setOpen]);
  return (
    <OpenContext.Provider value={value}>
      <DropdownMenuPrimitive.Root open={open} onOpenChange={setOpen} {...props} />
    </OpenContext.Provider>
  );
}

/** Radix opens a menu the moment a finger lands on its button. On a phone
 * that meant a scroll that happened to start on a "..." button opened the
 * menu mid-swipe. Touch and pen open on the tap (click) instead, after the
 * finger lifts without scrolling, like every native control. A mouse still
 * opens on press, so press-drag-release keeps working on desktop. */
export const DropdownMenuTrigger = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Trigger>
>(({ onPointerDown, onClick, ...props }, ref) => {
  const state = React.useContext(OpenContext);
  const touch = React.useRef(false);
  return (
    <DropdownMenuPrimitive.Trigger
      ref={ref}
      {...props}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        touch.current = event.pointerType !== "mouse";
        // Skips Radix's open-on-press. It doesn't stop the page scrolling.
        if (touch.current && state && !event.defaultPrevented) event.preventDefault();
      }}
      onClick={(event) => {
        onClick?.(event);
        if (!touch.current || !state || event.defaultPrevented || props.disabled) return;
        touch.current = false;
        state.setOpen(!state.open);
      }}
    />
  );
});
DropdownMenuTrigger.displayName = "DropdownMenuTrigger";
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;
export const DropdownMenuSub = DropdownMenuPrimitive.Sub;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

const menuContentClass =
  "glass menu-surface z-50 min-w-[180px] max-w-[calc(100vw-1rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain rounded-[var(--radius-md)] p-1.5 [overflow-wrap:anywhere] origin-[var(--radix-dropdown-menu-content-transform-origin)] data-[state=open]:animate-menu-in data-[state=closed]:animate-menu-out";

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        collisionPadding={popperPadding()}
        sideOffset={sideOffset}
        data-menu=""
        className={cn(menuContentClass, className)}
        {...props}
      >
        <MenuGrabber />
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
}

export function DropdownMenuItem({
  className,
  inset,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.Item
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] text-foreground outline-none transition-colors",
        "focus:bg-overlay-hover-strong data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
        inset && "pl-8",
        className
      )}
      {...props}
    />
  );
}

export function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      checked={checked}
      className={cn(
        "relative flex cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] py-2 pl-8 pr-2.5 text-[13px] text-foreground outline-none transition-colors focus:bg-overlay-hover-strong",
        className
      )}
      {...props}
    >
      <span className="absolute left-2.5 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Check className="size-3.5 text-accent" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

export function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      className={cn(
        "relative flex cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] py-2 pl-8 pr-2.5 text-[13px] text-foreground outline-none transition-colors focus:bg-overlay-hover-strong",
        className
      )}
      {...props}
    >
      <span className="absolute left-2.5 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Circle className="size-2 fill-accent text-accent" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  );
}

export function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.Label
      className={cn("min-w-0 px-2.5 py-1.5 text-[12px] font-medium text-foreground-subtle [overflow-wrap:anywhere]", inset && "pl-8", className)}
      {...props}
    />
  );
}

export function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>) {
  return <DropdownMenuPrimitive.Separator className={cn("my-1.5 h-px bg-border", className)} {...props} />;
}

export function DropdownMenuShortcut({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("ml-auto text-[11px] tracking-widest text-foreground-subtle", className)} {...props} />;
}

export function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-[13px] outline-none focus:bg-overlay-hover-strong data-[state=open]:bg-overlay-hover-strong",
        inset && "pl-8",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRight className="ml-auto size-3.5" />
    </DropdownMenuPrimitive.SubTrigger>
  );
}

export function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent>) {
  // In a portal like the main menu: drawn inside it, the menu's own scroll
  // box clipped the submenu away.
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.SubContent data-menu="" collisionPadding={popperPadding()} className={cn(menuContentClass, className)} {...props} />
    </DropdownMenuPrimitive.Portal>
  );
}
