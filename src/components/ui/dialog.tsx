"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

// Where the last click/tap landed, so a window can grow out of it.
let lastPointer: { x: number; y: number; t: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
    },
    { capture: true, passive: true }
  );
}

/** Anchors the open/close scale on the spot that opened the window (a row,
 * a button), so it grows out of it and shrinks back into it. Keyboard
 * opens and stale clicks fall back to the center. */
function anchorToPointer(el: HTMLElement | null | undefined) {
  if (!el || !lastPointer || performance.now() - lastPointer.t > 1200) return;
  // Measure the untransformed box (the open animation is scaling it).
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const left = (window.innerWidth - w) / 2;
  const top = (window.innerHeight - h) / 2;
  const x = Math.min(Math.max(lastPointer.x - left, 0), w);
  const y = Math.min(Math.max(lastPointer.y - top, 0), h);
  el.style.transformOrigin = `${x}px ${y}px`;
}

// Count open dialogs on <html> (a cheap attribute selector instead of a
// page-wide :has()), so CSS can pause the scene / hide floating buttons.
let openDialogs = 0;
function DialogOpenMarker() {
  // Lives inside the content, so it mounts on every open (DialogContent
  // itself stays mounted while closed).
  const ref = React.useRef<HTMLSpanElement>(null);
  // Radix attaches its own ref late, so find the window from inside it.
  React.useLayoutEffect(() => anchorToPointer(ref.current?.parentElement), []);
  React.useEffect(() => {
    openDialogs++;
    document.documentElement.setAttribute("data-dialog-open", "");
    return () => {
      openDialogs = Math.max(0, openDialogs - 1);
      if (!openDialogs) document.documentElement.removeAttribute("data-dialog-open");
    };
  }, []);
  return <span ref={ref} hidden />;
}

export function DialogContent({
  className,
  children,
  showClose = true,
  onInteractOutside,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { showClose?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-50 backdrop-blur-md backdrop-saturate-150 data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
      <DialogPrimitive.Content
        onCloseAutoFocus={(e) => e.preventDefault()}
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
          "glass dialog-surface fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[calc(var(--radius-xl)+6px)] p-6 outline-none",
          "data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out",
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
          <DialogPrimitive.Close style={{ position: "absolute" }} className="glass-control right-4 top-4 flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-[color,transform] duration-200 hover:rotate-90 hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">
            <X className="size-3.5" />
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
  return <DialogPrimitive.Title className={cn("text-[22px] font-semibold leading-tight tracking-[-0.03em]", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("text-[14px] leading-relaxed text-foreground-muted", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-end gap-2 mt-6", className)} {...props} />;
}
