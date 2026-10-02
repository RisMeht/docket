"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { DateTime } from "luxon";
import { ArrowUp, ChevronDown, ExternalLink, FileText, Link2, MessageSquare, Paperclip } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { fetcher } from "@/lib/types";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { primarySubmissionType } from "@/lib/submission-types";
import { formatBytes } from "@/components/assignment/submit-panel";
import { cn } from "@/lib/utils";
import { AutoHeight } from "@/components/motion/auto-height";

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

const SOFT = [0.22, 1, 0.36, 1] as const;

/** Rise-in for one block inside a card, cascading by index. */
const rise = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, delay: Math.min(i, 6) * 0.05, ease: SOFT },
});

function ago(iso: string, timezone: string) {
  const t = DateTime.fromISO(iso).setZone(timezone);
  return DateTime.now().diff(t, "seconds").seconds < 60 ? "just now" : t.toRelative();
}

/** What the student actually turned in on Canvas, every attempt, newest first. */
export function SubmissionHistory({ assignmentId, timezone }: { assignmentId: string; timezone: string }) {
  const { data, error, isLoading } = useSubmissions(assignmentId);
  const [showEarlier, setShowEarlier] = useState(false);

  if (error) {
    return (
      <motion.p {...rise(0)} className="px-1 text-center text-[12.5px] text-foreground-subtle">
        Couldn&apos;t load your submission from Canvas.
      </motion.p>
    );
  }
  if (!isLoading && (!data || data.attempts.length === 0)) return null;

  const [latest, ...earlier] = data?.attempts ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: SOFT }}
      className="glass-control shrink-0 rounded-[var(--radius-xl)]"
    >
      <AutoHeight>
        <div className="flex flex-col gap-4 p-5">
          <AnimatePresence mode="popLayout" initial={false}>
            {isLoading ? (
              <motion.div key="skeleton" exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-col gap-2.5">
                <div className="h-3.5 w-32 animate-pulse rounded-full bg-overlay-hover" />
                <div className="h-10 animate-pulse rounded-[var(--radius-md)] bg-overlay-hover" />
              </motion.div>
            ) : (
              latest && (
                <section key="latest" className="flex flex-col gap-2.5">
                  <motion.h3 {...rise(0)} className="text-[15px] font-semibold tracking-tight text-foreground">
                    Your submission
                  </motion.h3>
                  <AttemptView attempt={latest} timezone={timezone} />
                </section>
              )
            )}
          </AnimatePresence>

          {earlier.length > 0 && (
            <section className="flex flex-col gap-2.5">
              <motion.button
                {...rise(3)}
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowEarlier((v) => !v)}
                className="flex items-center gap-1 self-start text-[12.5px] font-semibold text-accent hover:underline"
              >
                {showEarlier ? "Hide" : "Show"} {earlier.length === 1 ? "1 earlier attempt" : `${earlier.length} earlier attempts`}
                <ChevronDown className={cn("size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", showEarlier && "rotate-180")} />
              </motion.button>
              <AnimatePresence initial={false}>
                {showEarlier && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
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
      </AutoHeight>
    </motion.div>
  );
}

function AttemptView({ attempt, timezone }: { attempt: Attempt; timezone: string }) {
  const when = attempt.submittedAt ? DateTime.fromISO(attempt.submittedAt).setZone(timezone) : null;
  const kind = attempt.type ? primarySubmissionType([attempt.type]) : null;

  return (
    <div className="flex flex-col gap-2">
      <motion.p {...rise(1)} className="text-[12px] text-foreground-subtle">
        {attempt.attempt ? `Attempt ${attempt.attempt}` : "Submitted"}
        {when && ` · ${when.toFormat("MMM d, h:mm a")}`}
        {attempt.late && <span className="font-medium text-warning"> · late</span>}
      </motion.p>

      {attempt.files.map((f, i) => (
        <motion.a
          key={f.id}
          {...rise(2 + i)}
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.98 }}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group/file flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 transition-[background-color,box-shadow] duration-200 hover:bg-overlay-hover hover:shadow-[0_6px_18px_-12px_rgba(0,0,0,0.35)]"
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
          <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle transition-transform duration-200 group-hover/file:-translate-y-0.5 group-hover/file:translate-x-0.5 group-hover/file:text-accent" />
        </motion.a>
      ))}

      {attempt.type === "online_text_entry" && attempt.body && (
        <motion.div
          {...rise(2)}
          className="canvas-content max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2.5 text-[13.5px] leading-relaxed text-foreground"
          dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(attempt.body) }}
        />
      )}

      {attempt.type === "online_url" && attempt.url && (
        <motion.a
          {...rise(2)}
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.98 }}
          href={attempt.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 text-[13.5px] font-medium text-accent transition-colors hover:bg-overlay-hover"
        >
          <Link2 className="size-4 shrink-0" />
          <span className="truncate">{attempt.url}</span>
        </motion.a>
      )}

      {attempt.files.length === 0 && !(attempt.type === "online_text_entry" && attempt.body) && !(attempt.type === "online_url" && attempt.url) && (
        <motion.p {...rise(2)} className="flex items-center gap-2 text-[13px] text-foreground-muted">
          <FileText className="size-4 shrink-0 text-foreground-subtle" />
          {kind ? `Turned in as a ${kind.label.toLowerCase()} on Canvas` : "Turned in on Canvas"}
        </motion.p>
      )}
    </div>
  );
}

/** The assignment's Canvas comment thread: teacher feedback, plus a box to
 * reply. Shown on every assignment, turned in or not. */
export function AssignmentComments({ assignmentId, timezone }: { assignmentId: string; timezone: string }) {
  const { data, mutate } = useSubmissions(assignmentId);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string[]>([]);
  // Comments already there on open cascade in; ones that arrive later
  // (yours, or a fresh teacher reply) just pop in right away.
  const [openedAt] = useState(() => Date.now());

  if (!data?.connected) return null;

  // Your own comments are keyed by their text, so the optimistic bubble
  // and the real one from Canvas are the same element — no flicker on swap.
  const seen = new Map<string, number>();
  const keyFor = (mine: boolean, body: string, id: number | string) => {
    if (!mine) return `t:${id}`;
    const n = seen.get(body) ?? 0;
    seen.set(body, n + 1);
    return `m:${body}:${n}`;
  };
  const items = [
    ...data.comments.map((c) => ({ ...c, key: keyFor(c.mine, c.body, c.id), sending: false })),
    ...pending.map((body, i) => ({
      id: -1 - i,
      author: "You",
      mine: true,
      body,
      createdAt: new Date().toISOString(),
      key: keyFor(true, body, -1 - i),
      sending: true,
    })),
  ];

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText("");
    setPending((p) => [...p, body]);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't send that comment");
      await mutate();
    } catch (err) {
      setText((t) => t || body);
      toast.error(err instanceof Error ? err.message : "Couldn't send that comment");
    } finally {
      setPending((p) => {
        const i = p.indexOf(body);
        return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)];
      });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08, ease: SOFT }}
      className="glass-control mt-4 rounded-[var(--radius-xl)]"
    >
      <AutoHeight>
        <div className="flex flex-col gap-3 px-5 py-4">
          {items.length > 0 && (
            <>
              <motion.h3 {...rise(0)} className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
                <MessageSquare className="size-4 text-foreground-subtle" /> Comments
              </motion.h3>
              <ul className="flex flex-col gap-2">
                <AnimatePresence initial={true}>
                  {items.map((c, i) => {
                    const first = !c.sending && Date.parse(c.createdAt) < openedAt;
                    return (
                      <motion.li
                        key={c.key}
                        layout="position"
                        initial={{ opacity: 0, y: 10, scale: 0.92 }}
                        animate={{ opacity: c.sending ? 0.6 : 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 420, damping: 30, delay: first ? Math.min(i, 6) * 0.05 + 0.1 : 0 }}
                        style={{ transformOrigin: c.mine ? "bottom right" : "bottom left" }}
                        className={cn("max-w-[85%] rounded-[16px] px-3.5 py-2", c.mine ? "self-end bg-accent-soft" : "self-start bg-overlay-hover")}
                      >
                        <p className="text-[11.5px] text-foreground-subtle">
                          <span className="font-semibold text-foreground-muted">{c.mine ? "You" : c.author}</span> ·{" "}
                          {c.sending ? "Sending…" : ago(c.createdAt, timezone)}
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground">{c.body}</p>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </>
          )}
          <div className="flex items-end gap-2">
            {items.length === 0 && <MessageSquare className="mb-[5px] size-4 shrink-0 text-foreground-subtle" />}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={items.length ? "Reply to your teacher…" : "Comment to your teacher on Canvas…"}
              rows={1}
              className="field-sizing-content min-h-6 w-full resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
            />
            <AnimatePresence initial={false}>
              {text.trim() && (
                <motion.button
                  initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.88 }}
                  transition={{ type: "spring", stiffness: 500, damping: 24 }}
                  onClick={() => void send()}
                  aria-label="Send comment"
                  className="glass-tint flex size-7 shrink-0 items-center justify-center rounded-full text-accent-foreground"
                >
                  <ArrowUp className="size-3.5" strokeWidth={2.6} />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </AutoHeight>
    </motion.div>
  );
}
