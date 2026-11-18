"use client";

import { useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, EyeOff } from "@/components/icons";
import { AnimatedCheckToggle } from "@/components/motion/animated-icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** One missing thing, already shaped for Catch up. */
export type CatchUpItem = {
  kind: "assignment" | "task";
  id: string;
  title: string;
  /** Full class name (or null for your own tasks). */
  course: string | null;
  color: string | null;
  due: DateTime;
  /** Turned in on Canvas, so checking it off alone doesn't hand it in. */
  needsSubmission: boolean;
  /** "File upload", "Quiz"… */
  how: string | null;
};

/** "HIST101A - History 9 - World to 1500 A - 6" → "HIST101A";
 * "English 9 | Blocks 6, 7, 8" → "English 9". Long class names were
 * eating the row (and cutting off what's actually missing). */
export function shortCourse(name: string | null) {
  if (!name) return "Your task";
  const first = name.split(/\s+[-|–]\s+/)[0].trim();
  return first.length > 22 ? `${first.slice(0, 21)}…` : first;
}

export function lateLabel(due: DateTime, now: DateTime) {
  const days = Math.floor(now.startOf("day").diff(due.startOf("day"), "days").days);
  if (days <= 0) return "Due earlier today";
  if (days === 1) return "1 day late";
  if (days < 14) return `${days} days late`;
  const weeks = Math.floor(days / 7);
  return `${weeks} weeks late`;
}

/** A compact Catch up row: the check, the name (two lines if it needs
 * them), and which class and how late, in one quiet line. */
export function CatchUpRow({
  item,
  now,
  onOpen,
  onDone,
  onHide,
}: {
  item: CatchUpItem;
  now: DateTime;
  onOpen: () => void;
  onDone: () => void;
  onHide?: () => void;
}) {
  const [done, setDone] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="group relative flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 transition-colors hover:bg-overlay-hover"
    >
      <AnimatedCheckToggle
        done={done}
        onClick={(e) => {
          e.stopPropagation();
          if (item.needsSubmission) return onOpen();
          setDone(true);
          setTimeout(onDone, 260);
        }}
        className="relative z-10 mt-px"
      />
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-2 break-words text-[14px] font-medium leading-snug text-foreground", done && "text-foreground-subtle line-through")}>{item.title}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-foreground-muted">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: item.color ?? "var(--foreground-subtle)" }} />
          <span className="min-w-0 truncate">{shortCourse(item.course)}</span>
          <span aria-hidden className="text-foreground-subtle">·</span>
          <span className="shrink-0 font-semibold text-danger">{lateLabel(item.due, now)}</span>
        </span>
      </span>
      {onHide && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onHide();
          }}
          title="Hide, I won't do it"
          aria-label={`Hide ${item.title}`}
          className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-[color,background-color,opacity] hover:bg-overlay-hover hover:text-foreground focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <EyeOff className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * Catch up mode: missing work one thing at a time, with a clear choice for
 * each (open it to turn it in, mark it done, hide it if you won't do it, or
 * skip). Going through a pile one card at a time is far less daunting than
 * staring at the whole list.
 */
export function CatchUpFocus({
  open,
  onOpenChange,
  items,
  now,
  onOpenItem,
  onDone,
  onHide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Snapshot taken when it opens, so the deck doesn't shuffle as you go. */
  items: CatchUpItem[];
  now: DateTime;
  onOpenItem: (item: CatchUpItem) => void;
  onDone: (item: CatchUpItem) => void;
  onHide: (item: CatchUpItem) => void;
}) {
  const [index, setIndex] = useState(0);
  const [tally, setTally] = useState({ done: 0, hidden: 0, skipped: 0 });
  const item = items[index];
  const finished = index >= items.length;
  const next = (kind: keyof typeof tally) => {
    setTally((t) => ({ ...t, [kind]: t[kind] + 1 }));
    setIndex((i) => i + 1);
  };
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setIndex(0);
      setTally({ done: 0, hidden: 0, skipped: 0 });
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-[440px] overflow-hidden p-0">
        <div className="flex items-center gap-3 px-6 pr-16 pt-5">
          <DialogTitle className="text-[15px] font-semibold">Catch up</DialogTitle>
          {!finished && <span className="text-[13px] tabular-nums text-foreground-muted">{index + 1} of {items.length}</span>}
        </div>
        <div className="mx-6 mt-3 h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${(Math.min(index, items.length) / Math.max(1, items.length)) * 100}%` }} transition={{ duration: 0.3, ease: CALM_EASE }} />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {finished ? (
            <motion.div key="end" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: CALM_EASE }} className="px-6 pb-6 pt-8 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-6" strokeWidth={2.5} />
              </span>
              <p className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-foreground">You went through all of it</p>
              <DialogDescription className="mt-1.5 text-[14px] text-foreground-muted">
                {[tally.done && `${tally.done} done`, tally.hidden && `${tally.hidden} hidden`, tally.skipped && `${tally.skipped} skipped for later`].filter(Boolean).join(" · ") || "Nothing changed."}
              </DialogDescription>
              <button type="button" onClick={() => close(false)} className="glass-tint mt-6 h-10 rounded-full px-6 text-[14px] font-semibold text-accent-foreground">
                Done
              </button>
            </motion.div>
          ) : (
            <motion.div key={item.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12, transition: { duration: 0.09 } }} transition={{ duration: 0.2, ease: CALM_EASE }} className="px-6 pb-6 pt-6">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-foreground-muted">
                <span aria-hidden className="size-2 rounded-full" style={{ background: item.color ?? "var(--foreground-subtle)" }} />
                {item.course ?? "Your task"}
              </p>
              <p className="mt-2 text-balance text-[22px] font-semibold leading-snug tracking-[-0.02em] text-foreground [overflow-wrap:anywhere]">{item.title}</p>
              <DialogDescription className="mt-2 text-[14px] text-foreground-muted">
                Was due {item.due.toFormat("ccc, LLL d 'at' h:mm a")} · <span className="font-semibold text-danger">{lateLabel(item.due, now)}</span>
                {item.how && <> · {item.how}</>}
              </DialogDescription>

              <div className="mt-6 flex flex-col gap-2">
                <button type="button" onClick={() => onOpenItem(item)} className="glass-tint flex h-11 items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold text-accent-foreground">
                  {item.needsSubmission ? "Open it to turn it in" : "Open it"} <ArrowRight className="size-4" />
                </button>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDone(item);
                      next("done");
                    }}
                    className="glass-control flex h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold text-foreground"
                  >
                    <Check className="size-4 text-success" strokeWidth={2.5} /> {item.needsSubmission ? "Turned in" : "Done"}
                  </button>
                  {item.kind === "assignment" ? (
                    <button
                      type="button"
                      onClick={() => {
                        onHide(item);
                        next("hidden");
                      }}
                      className="glass-control flex h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold text-foreground"
                    >
                      <EyeOff className="size-4" /> Won&apos;t do
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" onClick={() => next("skipped")} className="flex h-11 items-center justify-center rounded-full text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
                    Skip
                  </button>
                </div>
              </div>
              {item.needsSubmission && <p className="mt-3 text-center text-[12px] text-foreground-subtle">Checking it off here doesn&apos;t turn it in on Canvas.</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
