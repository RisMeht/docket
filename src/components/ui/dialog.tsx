"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Drawer } from "vaul";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";

const PHONE = "(max-width: 767px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
export function usePhone(): boolean {
  return React.useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
}

type SheetSpec = { phone: PhonePresentation; panel: boolean; instant: boolean; detents: boolean; classic: boolean; found: boolean };
/** Reads how the window wants to show from its DialogContent (a direct
 * child, possibly inside a fragment), since the root has to be picked
 * before the content renders. */
function sheetSpec(children: React.ReactNode): SheetSpec {
  let spec: SheetSpec = { phone: "sheet", panel: false, instant: false, detents: false, classic: false, found: false };
  const walk = (node: React.ReactNode) => {
    React.Children.forEach(node, (c) => {
      if (spec.found || !React.isValidElement(c)) return;
      if (c.type === React.Fragment) return walk((c.props as { children?: React.ReactNode }).children);
      if (c.type === DialogContent) {
        const p = c.props as { phone?: PhonePresentation; variant?: string; instant?: boolean; detents?: boolean; classic?: boolean };
        spec = { phone: p.phone ?? "sheet", panel: p.variant === "panel", instant: !!p.instant, detents: !!p.detents, classic: !!p.classic, found: true };
      }
    });
  };
  walk(children);
  return spec;
}

/** True when this window is a vaul sheet (phone, "sheet" presentation). */
const VaulSheet = React.createContext(false);
/** Medium and large detents, as fractions of the screen height. */
const DETENTS: (number | string)[] = [0.62, 1];

/**
 * A window. On a phone, sheet windows are vaul drawers (MIT): they follow
 * the finger, rubber-band, dismiss on a fast or long swipe, only drag when
 * their content is scrolled to the top, and
 * (with `detents`) rest at medium or large. Everything else, and every
 * window on wider screens, is the Radix dialog it always was.
 */
export function Dialog({ children, ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const phone = usePhone();
  const spec = sheetSpec(children);
  const vaul = phone && spec.phone === "sheet" && !spec.panel && !spec.instant && !spec.classic;
  if (!vaul) return <DialogPrimitive.Root {...props}>{children}</DialogPrimitive.Root>;
  // The keyboard is handled by the app's own --kb (sheets sit on it). The
  // page behind isn't scaled: resizing the whole glass app every frame of a
  // drag was the main source of lag on phones.
  const common = { ...props, shouldScaleBackground: false, repositionInputs: false };
  return (
    <VaulSheet.Provider value>
      {spec.detents ? <Drawer.Root {...common} snapPoints={DETENTS} fadeFromIndex={0}>{children}</Drawer.Root> : <Drawer.Root {...common}>{children}</Drawer.Root>}
    </VaulSheet.Provider>
  );
}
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

/** The phone sheet's grabber, and its swipe-down-to-dismiss. Mounts with
 * the open content (the wrapper outlives it). */
function SheetGrabber({ drag }: { drag: boolean }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  useSheetDrag(ref, drag);
  return <span ref={ref} data-sheet-grabber="" aria-hidden="true" />;
}

/** How a window shows on a phone (under 768px wide):
 *  - "sheet" (default): rises from the bottom, can grow up to just under
 *    the status bar, sits on top of the keyboard, swipes down to close.
 *  - "full": covers the whole screen with its content kept inside the
 *    safe areas (editors, viewers).
 *  - "top": hangs from just under the status bar (search).
 * Wider screens always get the centered window. */
export type PhonePresentation = "sheet" | "full" | "top";

/** Layers that float above windows without belonging to them: the guided
 * tour and the homework scanner's full-screen camera. Tapping them mustn't
 * close the window underneath. */
const KEEP_OPEN = "[data-tour-ui],[data-scan-layer],[data-scan-ui]";
/** The scanner removes its layer on the tap that closes it, so that tap's
 * "outside" click arrives with a detached target; <html data-scanning> covers
 * the scan and a moment after it. */
function keepOpen(target: EventTarget | null): boolean {
  if (typeof document !== "undefined" && document.documentElement.hasAttribute("data-scanning")) return true;
  return !!(target as Element | null)?.closest?.(KEEP_OPEN);
}

export function DialogContent({
  className,
  children,
  showClose = true,
  instant = false,
  onInteractOutside,
  variant = "window",
  phone = "sheet",
  detents = false,
  classic = false,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  phone?: PhonePresentation;
  /** Phone sheets rest at medium and can be pulled to large (long content). */
  detents?: boolean;
  /** Keep the app's own phone sheet instead of a vaul drawer (New task). */
  classic?: boolean;
  showClose?: boolean;
  instant?: boolean;
  /** "panel": a side panel (a bottom sheet on phones) with no blur behind it,
   * so what you change shows on the real page as you change it. */
  variant?: "window" | "panel";
}) {
  const panel = variant === "panel";
  const vaul = React.useContext(VaulSheet) && phone === "sheet" && !panel && !instant && !classic;
  if (vaul) {
    return (
      <Drawer.Portal>
        <Drawer.Overlay className="dialog-overlay vaul-overlay fixed inset-0 z-50" />
        <Drawer.Content
          data-phone="sheet"
          data-detents={detents ? "" : undefined}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            const el = e.currentTarget as HTMLElement | null;
            if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
          }}
          className={cn("glass dialog-surface vaul-sheet fixed z-50 overflow-y-auto overscroll-contain p-6 outline-none", className)}
          onInteractOutside={(e) => {
            if (keepOpen(e.target)) e.preventDefault();
            onInteractOutside?.(e);
          }}
          {...(props as React.ComponentPropsWithoutRef<typeof Drawer.Content>)}
        >
          <DialogOpenMarker />
          <span data-sheet-grabber="" aria-hidden="true" />
          {children}
          {showClose && (
            <DialogPrimitive.Close style={{ position: "absolute" }} className="glass-control right-4 top-4 flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-[color,scale] duration-150 hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]">
              <X className="size-3.5" /><span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    );
  }
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-instant={instant ? "" : undefined} className={cn("fixed inset-0 z-50", panel ? "bg-transparent" : "dialog-overlay", !instant && "data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out")} />
      <DialogPrimitive.Content
        data-instant={instant ? "" : undefined}
        data-panel={panel ? "" : undefined}
        data-phone={phone}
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
            ? "glass dialog-surface fixed z-50 overflow-hidden outline-none max-md:inset-x-2 max-md:bottom-2 max-md:h-[min(78dvh,680px)] max-md:rounded-[var(--r-2xl)] md:bottom-3 md:right-3 md:top-3 md:w-[440px] md:rounded-[var(--r-2xl)]"
            : "glass dialog-surface fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[var(--r-2xl)] p-6 outline-none",
          !instant && !panel && "data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out",
          className
        )}
        // The guided tour floats above windows; tapping it mustn't close them.
        onInteractOutside={(e) => {
          if (keepOpen(e.target)) e.preventDefault();
          onInteractOutside?.(e);
        }}
        {...props}
      >
        <DialogOpenMarker />
        {phone === "sheet" && <SheetGrabber drag />}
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
  return <DialogPrimitive.Title className={cn("t-title2 [overflow-wrap:anywhere]", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("t-callout text-foreground-muted [overflow-wrap:anywhere]", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-6 flex flex-wrap items-center justify-end gap-2 [&>button]:max-w-full [&>button]:whitespace-normal", className)} {...props} />;
}
