"use client";

import { Upload } from "@/components/icons";
import { playEquippedFx } from "@/lib/rewards/fx";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Kept so callers don't change; Docket no longer sends people to Canvas from here. */
  htmlUrl?: string | null;
  onMarkDoneAnyway: () => void;
  /** Takes them to the turn-in panel (opens the assignment, or scrolls to
   * the panel when this is already shown inside it). */
  onOpenAssignment?: () => void;
}

/**
 * Shown before checking off work that still needs a submission. One clear
 * way forward (submit it here) and a quiet way out (mark it done anyway).
 */
export function SubmissionRequiredDialog({ open, onOpenChange, onMarkDoneAnyway, onOpenAssignment }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[360px] p-7 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-[20px] bg-accent-soft text-accent">
          <Upload className="size-7" weight="duotone" />
        </div>
        <DialogTitle className="mt-4 text-[22px]">This needs a submission</DialogTitle>
        <DialogDescription className="mt-1.5">Checking it off won&apos;t turn anything in. Hand it in first.</DialogDescription>
        <button
          autoFocus
          onClick={() => {
            onOpenChange(false);
            onOpenAssignment?.();
          }}
          className="glass-tint mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground transition-transform active:scale-[0.98]"
        >
          <Upload className="size-[18px]" /> Submit
        </button>
        <button
          onClick={(e) => {
            playEquippedFx(e.currentTarget);
            onMarkDoneAnyway();
            onOpenChange(false);
          }}
          className="mt-2 h-10 w-full rounded-full text-[13.5px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground"
        >
          Mark done anyway
        </button>
      </DialogContent>
    </Dialog>
  );
}
