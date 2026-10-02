"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { DateTime } from "luxon";
import { ArrowUp, ChevronDown, ExternalLink, FileText, Link2, Loader2, MessageSquare, Paperclip } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { fetcher } from "@/lib/types";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { primarySubmissionType } from "@/lib/submission-types";
import { formatBytes } from "@/components/assignment/submit-panel";
import { cn } from "@/lib/utils";

interface SubmissionFile {
  id: number;
  name: string;
  url: string;
  thumbnailUrl: string | null;
  size: number | null;
}

interface Attempt {
  attempt: number | null;
  submittedAt: string | null;
  type: string | null;
  late: boolean;
  body: string | null;
  url: string | null;
  files: SubmissionFile[];
}

interface SubmissionsResponse {
  attempts: Attempt[];
  comments: { id: number; author: string; mine: boolean; body: string; createdAt: string }[];
  connected: boolean;
  canvasUrl: string | null;
}

/** Shared by the submission card and the comments card — SWR dedupes it to one request. */
function useSubmissions(assignmentId: string) {
  return useSWR<SubmissionsResponse>(`/api/assignments/${assignmentId}/submissions`, fetcher);
}

const EASE = [0.32, 0.72, 0, 1] as const;

function ago(iso: string, timezone: string) {
  const t = DateTime.fromISO(iso).setZone(timezone);
  return DateTime.now().diff(t, "seconds").seconds < 60 ? "just now" : t.toRelative();
}

/** What the student actually turned in on Canvas, every attempt, newest first. */
export function SubmissionHistory({ assignmentId, timezone }: { assignmentId: string; timezone: string }) {
  const { data, error, isLoading } = useSubmissions(assignmentId);
  const [showEarlier, setShowEarlier] = useState(false);

  if (isLoading) {
    return (
      <div className="glass-control flex shrink-0 flex-col gap-2.5 rounded-[var(--radius-xl)] p-5">
        <div className="h-3.5 w-32 animate-pulse rounded-full bg-overlay-hover" />
        <div className="h-10 animate-pulse rounded-[var(--radius-md)] bg-overlay-hover" />
      </div>
    );
  }
  if (error) {
    return <p className="px-1 text-center text-[12.5px] text-foreground-subtle">Couldn&apos;t load your submission from Canvas.</p>;
  }
  if (!data || data.attempts.length === 0) return null;

  const [latest, ...earlier] = data.attempts;

  return (
    <div className="glass-control flex shrink-0 flex-col gap-4 rounded-[var(--radius-xl)] p-5">
      {latest && (
        <section className="flex flex-col gap-2.5">
          <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Your submission</h3>
          <AttemptView attempt={latest} timezone={timezone} />
        </section>
      )}

      {earlier.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <button
            onClick={() => setShowEarlier((v) => !v)}
            className="flex items-center gap-1 self-start text-[12.5px] font-semibold text-accent hover:underline"
          >
            {showEarlier ? "Hide" : "Show"} {earlier.length === 1 ? "1 earlier attempt" : `${earlier.length} earlier attempts`}
            <ChevronDown className={cn("size-3.5 transition-transform duration-300", showEarlier && "rotate-180")} />
          </button>
          <AnimatePresence initial={false}>
            {showEarlier && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="flex flex-col gap-4 overflow-hidden"
              >
                {earlier.map((a, i) => (
                  <AttemptView key={`${a.attempt}-${i}`} attempt={a} timezone={timezone} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

    </div>
  );
}

function AttemptView({ attempt, timezone }: { attempt: Attempt; timezone: string }) {
  const when = attempt.submittedAt ? DateTime.fromISO(attempt.submittedAt).setZone(timezone) : null;
  const kind = attempt.type ? primarySubmissionType([attempt.type]) : null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[12px] text-foreground-subtle">
        {attempt.attempt ? `Attempt ${attempt.attempt}` : "Submitted"}
        {when && ` · ${when.toFormat("MMM d, h:mm a")}`}
        {attempt.late && <span className="font-medium text-warning"> · late</span>}
      </p>

      {attempt.files.map((f) => (
        <a
          key={f.id}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 transition-colors hover:bg-overlay-hover"
        >
          {f.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.thumbnailUrl} alt="" className="size-9 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
              <Paperclip className="size-4" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium text-foreground">{f.name}</span>
            {f.size != null && <span className="block text-[11.5px] tabular-nums text-foreground-subtle">{formatBytes(f.size)}</span>}
          </span>
          <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle" />
        </a>
      ))}

      {attempt.type === "online_text_entry" && attempt.body && (
        <div
          className="canvas-content max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2.5 text-[13.5px] leading-relaxed text-foreground"
          dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(attempt.body) }}
        />
      )}

      {attempt.type === "online_url" && attempt.url && (
        <a
          href={attempt.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 text-[13.5px] font-medium text-accent transition-colors hover:bg-overlay-hover"
        >
          <Link2 className="size-4 shrink-0" />
          <span className="truncate">{attempt.url}</span>
        </a>
      )}

      {attempt.files.length === 0 && !(attempt.type === "online_text_entry" && attempt.body) && !(attempt.type === "online_url" && attempt.url) && (
        <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
          <FileText className="size-4 shrink-0 text-foreground-subtle" />
          {kind ? `Turned in as a ${kind.label.toLowerCase()} on Canvas` : "Turned in on Canvas"}
        </p>
      )}
    </div>
  );
}

/** The assignment's Canvas comment thread: teacher feedback, plus a box to
 * reply. Shown on every assignment, turned in or not. */
export function AssignmentComments({ assignmentId, timezone }: { assignmentId: string; timezone: string }) {
  const { data, mutate } = useSubmissions(assignmentId);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  if (!data?.connected) return null;

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't send that comment");
      setText("");
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that comment");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="glass-control mt-4 flex flex-col gap-3 rounded-[var(--radius-xl)] px-5 py-4">
      {data.comments.length > 0 && (
        <>
          <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
            <MessageSquare className="size-4 text-foreground-subtle" /> Comments
          </h3>
          <ul className="flex flex-col gap-2">
            {data.comments.map((c) => (
              <li key={c.id} className={cn("max-w-[85%] rounded-[16px] px-3.5 py-2", c.mine ? "self-end bg-accent-soft" : "self-start bg-overlay-hover")}>
                <p className="text-[11.5px] text-foreground-subtle">
                  <span className="font-semibold text-foreground-muted">{c.mine ? "You" : c.author}</span> · {ago(c.createdAt, timezone)}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground">{c.body}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="flex items-end gap-2">
        {data.comments.length === 0 && <MessageSquare className="mb-[5px] size-4 shrink-0 text-foreground-subtle" />}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={data.comments.length ? "Reply to your teacher…" : "Comment to your teacher on Canvas…"}
          rows={1}
          className="field-sizing-content min-h-6 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
        />
        <AnimatePresence initial={false}>
          {text.trim() && (
            <motion.button
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE }}
              onClick={() => void send()}
              disabled={sending}
              aria-label="Send comment"
              className="glass-tint flex size-7 shrink-0 items-center justify-center rounded-full text-accent-foreground"
            >
              {sending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowUp className="size-3.5" strokeWidth={2.6} />}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
