"use client";

import { useAssignmentDescription } from "@/lib/hooks";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, BookOpen, Check, ChevronLeft, Loader2, Upload } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { wordCount } from "@/lib/drafts";
import { cn } from "@/lib/utils";
import type { AssignmentDTO } from "@/lib/types";

/** Full-screen, distraction-free writing for text submissions, with the
 * instructions alongside so the prompt is always one glance away. The
 * text itself lives in (and autosaves from) the SubmitPanel. */
export function Writer({
  open,
  onOpenChange,
  assignment,
  text,
  onTextChange,
  saved,
  submitting,
  submitted = false,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  assignment: AssignmentDTO;
  text: string;
  onTextChange: (v: string) => void;
  saved: boolean;
  submitting: boolean;
  submitted?: boolean;
  error?: string | null;
  onSubmit: () => void;
}) {
  const [everOpened, setEverOpened] = useState(open);
  if (open && !everOpened) setEverOpened(true);
  const { description } = useAssignmentDescription(everOpened ? assignment.id : null);
  const [showPrompt, setShowPrompt] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const words = wordCount(text);

  // Nothing floats over the page while writing (the assistant button).
  useEffect(() => {
    document.body.toggleAttribute("data-writing", open);
    return () => document.body.removeAttribute("data-writing");
  }, [open]);

  // Land the cursor at the end of the draft, ready to keep going.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const el = areaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }, 60);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        phone="full"
        className="left-0 top-0 flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0"
        // A solid page, not frosted glass — nothing should show through while writing.
        style={{ background: "var(--background)", backdropFilter: "none", WebkitBackdropFilter: "none" }}
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="shrink-0">
            <ChevronLeft /> Done
          </Button>
          <div className="min-w-0 flex-1 text-center">
            <DialogTitle className="truncate text-[14px] font-semibold">{assignment.name}</DialogTitle>
            <p className="truncate text-[12px] text-foreground-subtle">{assignment.course.name}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPrompt((v) => !v)}
            className={cn("shrink-0", showPrompt && "text-accent")}
            aria-pressed={showPrompt}
          >
            <BookOpen /> <span className="hidden sm:inline">Instructions</span>
          </Button>
          <Button size="sm" onClick={onSubmit} disabled={submitted || submitting || !text.trim()} className="shrink-0" style={submitted ? { opacity: 1 } : undefined}>
            {submitted ? <Check /> : submitting ? <Loader2 className="animate-spin" /> : <Upload />}
            <span className="hidden sm:inline">{submitted ? "Turned in" : submitting ? "Turning in…" : "Turn in"}</span>
            <span className="sm:hidden">{submitted ? "Turned in" : submitting ? "…" : "Turn in"}</span>
          </Button>
        </header>

        <div className="writer-body min-h-0 flex-1" data-prompt={showPrompt ? "open" : "closed"}>
            <div className="writer-prompt min-h-0 min-w-0 overflow-hidden" inert={!showPrompt} aria-hidden={!showPrompt}>
            <div className="min-h-0 overflow-hidden"><aside className="h-full max-h-[38vh] overflow-y-auto border-b border-border bg-overlay-hover/40 px-5 py-4 lg:max-h-none lg:w-[400px] lg:border-b-0 lg:border-r lg:px-6 lg:py-6">
              <p className="mb-2 text-[12px] font-semibold text-foreground-subtle">Instructions</p>
              {description ? (
                <div className="canvas-content text-[14px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(description) }} />
              ) : (
                <p className="text-[14px] text-foreground-muted">No instructions were added for this one.</p>
              )}
            </aside></div>
            </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 justify-center overflow-y-auto">
              <textarea
                readOnly={submitting || submitted}
                ref={areaRef}
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim() && !submitting && !submitted) {
                    e.preventDefault();
                    onSubmit();
                  }
                }}
                placeholder="Start writing…"
                spellCheck
                className="h-full w-full max-w-[72ch] resize-none bg-transparent px-6 py-8 text-[18px] leading-[1.8] text-foreground outline-none placeholder:text-foreground-subtle sm:px-10 sm:py-12"
              />
            </div>
            {error && (
              <div className="flex shrink-0 items-center gap-2 border-t border-danger/25 bg-danger-soft px-4 py-2.5 text-[13px] text-foreground">
                <AlertCircle className="size-4 shrink-0 text-danger" />
                {error}
              </div>
            )}
            <footer className="flex h-10 shrink-0 items-center justify-between border-t border-border px-4 text-[12px] text-foreground-subtle">
              <span role={submitted ? "status" : undefined}>
                {submitted ? "Canvas received your answer." : <>
                {words} {words === 1 ? "word" : "words"} · {text.length.toLocaleString()} characters
                <span className="hidden md:inline"> · ⌘↵ to turn in</span>
                </>}
              </span>
              <span className="flex items-center gap-1">
                {saved ? (
                  <>
                    <Check className="size-3.5 text-success" /> Saved on this device
                  </>
                ) : (
                  "Saving…"
                )}
              </span>
            </footer>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
