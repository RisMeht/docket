"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, FileText, Loader2, Send, Users } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { openDocketTarget } from "@/components/docket-viewer";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import type { AssignmentDTO } from "@/lib/types";

type Review = { id?: number; assessor_id: number; user_id: number; asset_id?: number; workflow_state: string; user?: { display_name?: string; name?: string } | null };
type Sub = {
  body?: string | null;
  url?: string | null;
  submission_type?: string | null;
  attachments?: { id: number; display_name: string }[];
  submission_comments?: { id: number; author_name?: string; comment: string }[];
};

function ReviewDialog({ assignment, review, onClose, onDone }: { assignment: AssignmentDTO; review: Review | null; onClose: () => void; onDone: () => void }) {
  const base = `/courses/${assignment.course.canvasId}/assignments/${assignment.canvasId}`;
  const { data, loading } = useCanvas<Sub>(review ? `${base}/submissions/${review.user_id}` : null, { "include[]": ["submission_comments"] });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!review || !text.trim() || busy) return;
    setBusy(true);
    try {
      await canvasWrite("PUT", `${base}/submissions/${review.user_id}`, { comment: { text_comment: text.trim() } });
      toast.success("Review sent");
      setText("");
      onDone();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!review} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[88dvh] max-w-xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="mb-0 shrink-0 border-b border-border px-5 pb-4 pt-5">
          <DialogTitle className="pr-8 text-[19px]">Peer review</DialogTitle>
          <p className="text-[12.5px] text-foreground-muted">{assignment.name}</p>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <Loader2 className="mx-auto size-5 animate-spin text-foreground-subtle" />
          ) : (
            <div className="flex flex-col gap-3">
              {data?.body && <div className="canvas-content break-words rounded-[14px] bg-overlay-hover px-4 py-3 text-[14px] leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(data.body) }} />}
              {data?.url && (
                <a href={data.url} target="_blank" rel="noopener noreferrer" className="break-all text-[14px] font-medium text-accent underline">
                  {data.url}
                </a>
              )}
              {(data?.attachments ?? []).map((f) => (
                <button key={f.id} onClick={() => openDocketTarget({ kind: "file", fileId: String(f.id), name: f.display_name })} className="glass-control flex items-center gap-3 rounded-[14px] px-3.5 py-3 text-left">
                  <FileText className="size-4 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{f.display_name}</span>
                </button>
              ))}
              {!data?.body && !data?.url && !(data?.attachments ?? []).length && <p className="text-[13.5px] text-foreground-muted">Nothing to read here yet.</p>}
            </div>
          )}
          {!!data?.submission_comments?.length && (
            <div className="mt-5">
              <p className="pb-2 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">Comments so far</p>
              <ul className="flex flex-col gap-2">
                {data.submission_comments.map((c) => (
                  <li key={c.id} className="rounded-[12px] bg-overlay-hover px-3 py-2 text-[13.5px]">
                    <span className="font-semibold text-foreground">{c.author_name ?? "Someone"}: </span>
                    <span className="text-foreground-muted">{c.comment}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="shrink-0 border-t border-border p-3">
          <div className="glass-field flex items-end gap-2 rounded-[var(--radius-lg)] p-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Write your review. Be specific and kind." className="min-h-16 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
            <button onClick={() => void send()} disabled={!text.trim() || busy} className="glass-tint flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send
            </button>
          </div>
          <p className="mt-1.5 px-1 text-[11.5px] text-foreground-subtle">Sending a comment marks this review as done.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The peer reviews a student owes on an assignment, with the work to read
 * and a box to review it. Shown only when the assignment has them. */
export function PeerReviews({ assignment, enabled }: { assignment: AssignmentDTO; enabled: boolean }) {
  const base = `/courses/${assignment.course.canvasId}/assignments/${assignment.canvasId}`;
  const { data: me } = useCanvas<{ id: number }>(enabled ? "/users/self/profile" : null);
  const { data, mutate } = useCanvas<Review[]>(enabled ? `${base}/peer_reviews` : null, { "include[]": ["user"] });
  const [open, setOpen] = useState<Review | null>(null);
  const mine = (data ?? []).filter((r) => me && r.assessor_id === me.id);
  if (!enabled || mine.length === 0) return null;
  const todo = mine.filter((r) => r.workflow_state !== "completed").length;

  return (
    <section className="glass-control rounded-[var(--radius-xl)] p-4">
      <div className="flex items-center gap-2">
        <Users className="size-4 text-accent" />
        <p className="text-[14px] font-semibold tracking-tight text-foreground">Peer reviews</p>
        <span className="ml-auto text-[12px] font-semibold text-foreground-muted">{todo ? `${todo} to do` : "All done"}</span>
      </div>
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {mine.map((r, i) => {
          const done = r.workflow_state === "completed";
          return (
            <li key={r.id ?? i}>
              <button onClick={() => setOpen(r)} className="flex w-full items-center gap-3 rounded-[12px] bg-overlay-hover px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover-strong">
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">{r.user?.display_name ?? r.user?.name ?? `Classmate ${i + 1}`}</span>
                {done ? <Check className="size-4 text-success" weight="bold" /> : <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">Review</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <ReviewDialog assignment={assignment} review={open} onClose={() => setOpen(null)} onDone={() => void mutate()} />
    </section>
  );
}
