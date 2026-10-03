"use client";

import { AlertCircle, ExternalLink, Upload } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  htmlUrl: string | null;
  onMarkDoneAnyway: () => void;
  /** Opens the full assignment view, which has a real submit panel
   * (file/text/URL) right in it — omit this prop when the dialog is
   * already shown from within that view. */
  onOpenAssignment?: () => void;
}

/** Gate shown before actually checking off an assignment that still needs a
 * real Canvas submission — instead of letting the checkbox silently imply
 * it's finished, this makes the student choose. */
export function SubmissionRequiredDialog({ open, onOpenChange, htmlUrl, onMarkDoneAnyway, onOpenAssignment }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex size-9 items-center justify-center rounded-full bg-warning-soft">
            <AlertCircle className="size-4 text-warning" />
          </div>
          <DialogTitle className="pt-2">This needs a submission on Canvas</DialogTitle>
          <DialogDescription>
            Checking it off here only marks it done in Docket. It doesn&apos;t turn anything in.
            {onOpenAssignment
              ? " Submit it right from here, on Canvas, or mark it done anyway if you're tracking it for your own reasons."
              : " Submit the real thing on Canvas, or mark it done here anyway if you're tracking it for your own reasons."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {onOpenAssignment && (
            <Button
              onClick={() => {
                onOpenAssignment();
                onOpenChange(false);
              }}
            >
              <Upload /> Submit in Docket
            </Button>
          )}
          {htmlUrl && (
            <Button variant={onOpenAssignment ? "secondary" : "primary"} asChild>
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
