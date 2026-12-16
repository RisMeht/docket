"use client";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { DateTime } from "luxon";
import { CheckCircle2, ChevronDown, Circle, X } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Pieces shared by the assignment window and the task window, so the two
 * look and behave the same.
 */

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{children}</h3>;
}

export function PropChip({ children, tone }: { children: ReactNode; tone?: string }) {
  return (
    <span
      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 text-[13px] font-medium text-foreground-muted"
      style={tone ? { color: tone, background: `color-mix(in srgb, ${tone} 11%, transparent)` } : undefined}
    >
      {children}
    </span>
  );
}

export function IconButton({ label, onClick, href, className, children }: { label: string; onClick?: () => void; href?: string; className?: string; children: ReactNode }) {
  const cls = cn(
    "flex size-9 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,transform,scale] duration-200 hover:bg-overlay-hover hover:text-foreground active:scale-90",
    className
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={cls}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>
      {children}
    </button>
  );
}

// Radix's own Close, placed inline in the header (DialogContent's default
// close button is turned off with showClose={false}).
export function DialogClose() {
  return (
    <DialogPrimitive.Close
      aria-label="Close"
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,transform,scale] duration-200 hover:bg-overlay-hover hover:text-foreground active:scale-90"
    >
      <X className="size-[18px]" />
    </DialogPrimitive.Close>
  );
}

/** When it's due, as a little calendar tile. */
export function DueTile({ due, color, overdue, relative, empty = "No due date", children }: { due: DateTime | null; color: string; overdue?: boolean; relative?: string | null; empty?: string; children?: ReactNode }) {
  if (!due) {
    return <div className="flex flex-1 items-center rounded-[18px] bg-[var(--surface)]/70 p-3 text-[13px] text-foreground-muted shadow-[inset_0_0_0_1px_var(--border)]">{empty}{children}</div>;
  }
  return (
    <div className="flex flex-1 items-center gap-3.5 rounded-[18px] bg-[var(--surface)]/70 p-3 shadow-[inset_0_0_0_1px_var(--border)]">
      <div className="flex w-[52px] shrink-0 flex-col overflow-hidden rounded-[12px] bg-[var(--surface)] text-center shadow-[0_6px_16px_-10px_rgba(0,0,0,0.35),inset_0_0_0_1px_var(--border)]">
        <span className="py-0.5 text-[12px] font-semibold text-white" style={{ background: overdue ? "var(--danger)" : color }}>
          {due.toFormat("LLL")}
        </span>
        <span className="py-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-foreground">{due.toFormat("d")}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-foreground">{due.toFormat("cccc")}</p>
        <p className="text-[13px] text-foreground-muted">{due.toFormat("h:mm a")}</p>
        {relative && <p className={cn("mt-0.5 text-[12px] font-medium", overdue ? "text-danger" : "text-foreground-subtle")}>{relative}</p>}
      </div>
      {children}
    </div>
  );
}

/** The one primary action: Mark done. While `completing` it fills green,
 * draws a tick and says "Done" (the window then glides closed). */
/** `quiet` when something else is the main job (turning it in). */
export function CompleteButton({ done, completing, onClick, label = "Mark done", doneLabel = "Completed", quiet = false }: { done: boolean; completing: boolean; onClick: () => void; label?: string; doneLabel?: string; quiet?: boolean }) {
  return (
    <button
      onClick={onClick}
      data-complete-btn
      className={cn(
        "relative isolate flex h-10 items-center gap-2 overflow-hidden rounded-full px-4.5 text-[14px] font-semibold transition-[color,box-shadow,transform,scale] duration-300 active:scale-[0.97]",
        done && !completing ? "glass-control text-success" : quiet && !completing ? "glass-control text-foreground" : "glass-tint text-accent-foreground",
        completing && "text-white shadow-[0_8px_24px_rgba(34,197,94,0.35)]"
      )}
    >
      <span aria-hidden className={cn("done-fill absolute inset-0 -z-10 rounded-full bg-[#22c55e]", completing && "is-on")} />
      {completing ? (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" className="done-ring" />
          <path d="M4.8 8.2 L7 10.3 L11.2 5.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="done-tick" />
        </svg>
      ) : done ? (
        <CheckCircle2 className="size-4" />
      ) : (
        <Circle className="size-4" />
      )}
      <span className="relative grid overflow-hidden">
        <span className={cn("done-label col-start-1 row-start-1", completing && "is-out")}>{done ? doneLabel : label}</span>
        <span className={cn("done-label col-start-1 row-start-1", completing ? "is-in" : "is-hidden")}>Done</span>
      </span>
    </button>
  );
}

/** Glides its height as its content changes (shimmer → text) instead of snapping. */
export function SmoothHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | "auto">("auto");
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div initial={false} animate={{ height: h }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }} className="overflow-hidden">
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

const DETAILS_KEY = "docket-more-details";

/** "More details" in the assignment and task windows: folded away until you
 * use it, then remembered open (one setting for both windows). */
export function useMoreDetails(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(DETAILS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(DETAILS_KEY, next ? "1" : "0");
    } catch {}
  };
  return [open, toggle];
}

export function MoreDetailsButton({ open, onClick, className }: { open: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={cn("flex min-h-10 w-full items-center justify-between gap-3 py-1 text-left text-[14px] text-foreground-subtle transition-colors hover:text-foreground", className)}
    >
      {open ? "Fewer details" : "More details"}
      <ChevronDown className={cn("size-4 transition-transform duration-200", open && "rotate-180")} />
    </button>
  );
}
