"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

// Count open dialogs on <html> (a cheap attribute selector instead of a
// page-wide :has()), so CSS can pause the scene / hide floating buttons.
let openDialogs = 0;
function DialogOpenMarker() {
  // Lives inside the content, so it mounts on every open (DialogContent
  // itself stays mounted while closed). It lets go as soon as the window
  // starts closing (Radix sets data-state="closed"), not when the closing
  // animation ends: the assistant waits for windows to close, so holding on
  // through the fade showed the bare page between search and the assistant.
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const content = ref.current?.closest("[data-state]");
    let held = false;
    const hold = (on: boolean) => {
      if (on === held) return;
      held = on;
      openDialogs = Math.max(0, openDialogs + (on ? 1 : -1));
      if (openDialogs) document.documentElement.setAttribute("data-dialog-open", "");
      else document.documentElement.removeAttribute("data-dialog-open");
    };
    const sync = () => hold(content?.getAttribute("data-state") !== "closed");
    sync();
    const observer = content ? new MutationObserver(sync) : null;
    if (content) observer?.observe(content, { attributes: true, attributeFilter: ["data-state"] });
    return () => {
      observer?.disconnect();
      hold(false);
    };
  }, []);
  return <span ref={ref} hidden />;
}

export function DialogContent({
  className,
  children,
  showClose = true,
  instant = false,
  onInteractOutside,
  variant = "window",
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  showClose?: boolean;
  instant?: boolean;
  /** "panel": a side panel (a bottom sheet on phones) with no blur behind it,
   * so what you change shows on the real page as you change it. */
  variant?: "window" | "panel";
}) {
  const panel = variant === "panel";
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-instant={instant ? "" : undefined} className={cn("fixed inset-0 z-50", panel ? "bg-transparent" : "dialog-overlay backdrop-blur-md backdrop-saturate-150", !instant && "data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out")} />
      <DialogPrimitive.Content
        data-instant={instant ? "" : undefined}
        // Radix focuses the first button on open, which drew a focus ring on
        // it (the star, the close button) every time. Focus the window
        // itself instead — keyboard users are still inside it, nothing is
        // ringed — unless something inside asked for focus (autoFocus).
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const el = e.currentTarget as HTMLElement | null;
          if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
        }}
        className={cn(
          panel
            ? "glass dialog-surface fixed z-50 overflow-hidden outline-none max-md:inset-x-2 max-md:bottom-2 max-md:h-[min(78dvh,680px)] max-md:rounded-[28px] md:bottom-3 md:right-3 md:top-3 md:w-[440px] md:rounded-[28px] data-[state=open]:animate-[panel-in_var(--motion-window)_var(--motion-ease)] data-[state=closed]:animate-[panel-out_var(--motion-exit)_var(--motion-ease)]"
            : "glass dialog-surface fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[calc(var(--radius-xl)+6px)] p-6 outline-none",
          !instant && !panel && "data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out",
          className
        )}
        // The guided tour floats above windows; tapping it mustn't close them.
        onInteractOutside={(e) => {
          if ((e.target as Element | null)?.closest?.("[data-tour-ui]")) e.preventDefault();
          onInteractOutside?.(e);
        }}
        {...props}
      >
        <DialogOpenMarker />
        {children}
        {showClose && (
          <DialogPrimitive.Close style={{ position: "absolute" }} className="glass-control right-4 top-4 flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-[color,scale] duration-150 hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">
            <X className="size-3.5" /><span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-5 flex flex-col gap-1.5 pr-8", className)} {...props} />;
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("text-[20px] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("text-[14px] leading-relaxed text-foreground-muted [overflow-wrap:anywhere]", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-6 flex flex-wrap items-center justify-end gap-2 [&>button]:max-w-full [&>button]:whitespace-normal", className)} {...props} />;
}
