"use client";

import { AlertCircle, ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  htmlUrl: string | null;
  onMarkDoneAnyway: () => void;
}

/** Gate shown before actually checking off an assignment that still needs a
 * real Canvas submission — instead of letting the checkbox silently imply
 * it's finished, this makes the student choose. */
export function SubmissionRequiredDialog({ open, onOpenChange, htmlUrl, onMarkDoneAnyway }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex size-9 items-center justify-center rounded-full bg-warning-soft">
            <AlertCircle className="size-4 text-warning" />
          </div>
          <DialogTitle className="pt-2">This needs a submission on Canvas</DialogTitle>
          <DialogDescription>
            Checking it off here only tracks it in Docket — it won&apos;t actually turn anything in. Submit the real
            thing on Canvas, or mark it done here anyway if you&apos;re tracking it for your own reasons.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {htmlUrl && (
            <Button asChild>
              <a href={htmlUrl} target="_blank" rel="noopener noreferrer" onClick={() => onOpenChange(false)}>
                Open in Canvas <ExternalLink />
              </a>
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              onMarkDoneAnyway();
              onOpenChange(false);
            }}
          >
            Mark done anyway
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
