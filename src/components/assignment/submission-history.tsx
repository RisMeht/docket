"use client";
import { CALM_EASE, MOTION, CALM_TRANSITION } from "@/lib/motion";

import { openDocketTarget } from "@/components/docket-viewer";

import { ConnectCanvasButton } from "@/components/canvas/canvas-connect-dialog";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR, { mutate as globalMutate } from "swr";
import { DateTime } from "luxon";
import { ArrowUp, ChevronDown, ExternalLink, FileText, Link2, MessageSquare, Paperclip, Trash2 } from "@/components/icons";
import { AnimatePresence, motion } from "framer-motion";
import { fetcher } from "@/lib/types";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { submissionPhrase } from "@/lib/submission-types";
import { useAllSubmissions, useMe } from "@/lib/hooks";
import type { SubmissionAttemptView, SubmissionView } from "@/lib/canvas/submissions";
import { formatBytes } from "@/components/assignment/submit-panel";
import { cn } from "@/lib/utils";
import { canUseCanvasApi } from "@/lib/canvas/source";

type Attempt = SubmissionAttemptView;

const EASE = CALM_EASE;

/**
 * This assignment's submission + comments. Normally already in the
 * app-wide preload (useAllSubmissions), so the window opens with them in
 * place; asks Canvas for just this one only if the preload failed.
 */
export function useSubmission(assignmentId: string): SubmissionView | undefined {
  const all = useAllSubmissions();
  const single = useSWR<SubmissionView>(all.error ? `/api/assignments/${assignmentId}/submissions` : null, fetcher);
  if (all.data) return all.data.byAssignment[assignmentId] ?? { attempts: [], comments: [] };
  return single.data;
}

/** Re-reads one assignment from Canvas and writes it into the preload. */
async function refreshSubmission(assignmentId: string) {
  const res = await fetch(`/api/assignments/${assignmentId}/submissions`);
  if (!res.ok) return;
  const fresh: SubmissionView = await res.json();
  await globalMutate(
    "/api/submissions",
    (cur: { connected: boolean; byAssignment: Record<string, SubmissionView> } | undefined) =>
      cur && { ...cur, byAssignment: { ...cur.byAssignment, [assignmentId]: fresh } },
    { revalidate: false }
  );
  await globalMutate(`/api/assignments/${assignmentId}/submissions`, fresh, { revalidate: false });
}

function ago(iso: string, timezone: string) {
  const t = DateTime.fromISO(iso).setZone(timezone);
  return DateTime.now().diff(t, "seconds").seconds < 60 ? "just now" : t.toRelative();
}

/** What the student actually turned in on Canvas, every attempt, newest first. */
export function SubmissionHistory({ assignmentId, timezone }: { assignmentId: string; timezone: string }) {
  const data = useSubmission(assignmentId);
  const [showEarlier, setShowEarlier] = useState(false);
  // Opens with the window when preloaded; only fades in if it had to load.
  const [hadData] = useState(() => data !== undefined);

  if (!data || data.attempts.length === 0) return null;
  const [latest, ...earlier] = data.attempts;

  return (
    <motion.div
      initial={hadData ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION.content / 1000, ease: EASE }}
      className="glass-control flex shrink-0 flex-col gap-4 rounded-[var(--radius-xl)] p-5"
    >
      <section className="flex flex-col gap-2.5">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Your submission</h3>
        <AttemptView attempt={latest} timezone={timezone} />
      </section>

      {earlier.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <button
            onClick={() => setShowEarlier((v) => !v)}
            className="flex items-center gap-1 self-start text-[13px] font-semibold text-accent transition-opacity hover:opacity-80"
          >
            {showEarlier ? "Hide" : "Show"} {earlier.length === 1 ? "1 earlier attempt" : `${earlier.length} earlier attempts`}
            <ChevronDown className={cn("size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", showEarlier && "rotate-180")} />
          </button>
          <AnimatePresence initial={false}>
            {showEarlier && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: MOTION.content / 1000, ease: EASE }}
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
    </motion.div>
  );
}

function AttemptView({ attempt, timezone }: { attempt: Attempt; timezone: string }) {
  const when = attempt.submittedAt ? DateTime.fromISO(attempt.submittedAt).setZone(timezone) : null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[12px] text-foreground-subtle">
        {attempt.attempt ? `Attempt ${attempt.attempt}` : "Submitted"}
        {when && ` · ${when.toFormat("MMM d, h:mm a")}`}
        {attempt.late && <span className="font-medium text-warning"> · late</span>}
      </p>

      {attempt.media && <div className="flex min-w-0 flex-col gap-2">
        <p className="break-words text-[13px] font-medium">{attempt.media.name}</p>
        {attempt.media.kind === "audio" ? <audio controls preload="none" src={attempt.media.url} aria-label="Play your submitted recording" className="w-full" /> : <video controls playsInline preload="none" src={attempt.media.url} aria-label="Play your submitted recording" className="max-h-64 w-full rounded-[var(--radius-md)] bg-black" />}
      </div>}

      {attempt.files.map((f) => (
        <motion.a
          key={f.id}
          whileTap={{ scale: 0.98 }}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            // Open it in Docket's viewer (it works on phones; Canvas links don't).
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            openDocketTarget({ kind: "file", fileId: String(f.id), name: f.name });
          }}
          className="group/file flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 transition-[background-color,box-shadow] duration-200 hover:bg-overlay-hover hover:shadow-[0_6px_18px_-12px_rgba(0,0,0,0.35)]"
        >
          {f.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.thumbnailUrl} alt="" className="size-9 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md text-accent">
              <Paperclip className="size-4" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-foreground">{f.name}</span>
            {f.size != null && <span className="block text-[12px] tabular-nums text-foreground-subtle">{formatBytes(f.size)}</span>}
          </span>
          <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle transition-transform duration-200 group-hover/file:-translate-y-0.5 group-hover/file:translate-x-0.5 group-hover/file:text-accent" />
        </motion.a>
      ))}

      {attempt.type === "online_text_entry" && attempt.body && (
        <div
          className="canvas-content max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2.5 text-[14px] leading-relaxed text-foreground"
          dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(attempt.body) }}
        />
      )}

      {attempt.type === "online_url" && attempt.url && (
        <motion.a
          whileTap={{ scale: 0.98 }}
          href={attempt.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface/60 px-3 py-2 text-[14px] font-medium text-accent transition-colors hover:bg-overlay-hover"
        >
          <Link2 className="size-4 shrink-0" />
          <span className="truncate">{attempt.url}</span>
        </motion.a>
      )}

      {!attempt.media && attempt.files.length === 0 && !(attempt.type === "online_text_entry" && attempt.body) && !(attempt.type === "online_url" && attempt.url) && (
        <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
          <FileText className="size-4 shrink-0 text-foreground-subtle" />
          {attempt.type ? `Turned in as ${submissionPhrase(attempt.type)} on Canvas` : "Turned in on Canvas"}
        </p>
      )}
    </div>
  );
}

/** The assignment's Canvas comment thread: teacher feedback, plus a box to
 * reply. Shown on every assignment, turned in or not. */
const URL_SPLIT = /(https?:\/\/[^\s<>"')]+)/g;
/** Text with its links made tappable; long ones are shown shortened. */
function linkify(text: string) {
  return text.split(URL_SPLIT).map((part, i) => {
    if (i % 2 === 0) return part;
    let label = part;
    try {
      const u = new URL(part);
      label = u.host.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname.slice(0, 18) + (u.pathname.length > 18 ? "…" : "") : "");
    } catch {}
    return (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" title={part} className="font-medium text-accent underline underline-offset-2">
        {label}
      </a>
    );
  });
}

export function AssignmentComments({ assignmentId, timezone, className }: { assignmentId: string; timezone: string; className?: string }) {
  const { data: me } = useMe();
  const all = useAllSubmissions();
  const data = useSubmission(assignmentId);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string[]>([]);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [hadData] = useState(() => data !== undefined);
  // Opened from a comment notification (?comment=<id>): bring that comment
  // into view and mark it for a moment, once it has loaded.
  const [focusId, setFocusId] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const ready = Boolean(data?.comments.length);
  useEffect(() => {
    if (!ready) return;
    const id = Number(new URLSearchParams(window.location.search).get("comment"));
    if (!id) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-comment-id="${id}"]`);
    if (!el) return;
    const t1 = setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setFocusId(id);
    }, 350);
    const t2 = setTimeout(() => setFocusId(null), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [ready]);

  // The preload's own answer counts too: it can turn a connection back into
  // a key connection (see restoreKeyConnection) before useMe hears of it.
  const keyed = canUseCanvasApi(me?.canvasConnection?.connectionSource) || all.data?.connected === true;
  if (!me?.canvasConnection) return null;
  if (!keyed) {
    // Only once the preload has answered, so it never flashes while loading.
    if (all.data?.connected !== false) return null;
    return (
      <div className={cn("glass-control rounded-[var(--radius-xl)] p-5", className)}>
        <p className="text-[15px] font-semibold tracking-tight text-foreground">Comments need a Canvas key</p>
        <p className="mt-1 text-[13px] leading-relaxed text-foreground-muted">
          Docket is reading Canvas through the extension, which can&apos;t see comments or what you turned in. Connect with one click and they&apos;ll show up here.
        </p>
        <ConnectCanvasButton why="upgrade" className="mt-3 inline-flex h-9 items-center rounded-full bg-accent-soft px-4 text-[13px] font-semibold text-accent transition-[filter] hover:brightness-95">
          Connect with one click
        </ConnectCanvasButton>
      </div>
    );
  }

  // Your own comments are keyed by their text, so the "Sending…" bubble and
  // the real one from Canvas are the same element — no flicker on swap.
  const seen = new Map<string, number>();
  const keyFor = (mine: boolean, body: string, id: number) => {
    if (!mine) return `t:${id}`;
    const n = seen.get(body) ?? 0;
    seen.set(body, n + 1);
    return `m:${body}:${n}`;
  };
  const items = [
    ...(data?.comments ?? []).filter((c) => !removed.has(c.id)).map((c) => ({ ...c, key: keyFor(c.mine, c.body, c.id), sending: false })),
    ...pending.map((body, i) => ({ id: -1 - i, author: "You", mine: true, body, createdAt: "", key: keyFor(true, body, -1 - i), sending: true })),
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
      await refreshSubmission(assignmentId);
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

  // Posted on the wrong assignment, or by mistake: Canvas lets you take
  // your own comment back.
  async function remove(id: number) {
    if (!window.confirm("Delete your comment? Your teacher won't see it on Canvas anymore.")) return;
    setRemoved((r) => new Set(r).add(id));
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submissions?commentId=${id}`, { method: "DELETE" });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't delete that comment");
      toast.success("Comment deleted");
      await refreshSubmission(assignmentId);
    } catch (err) {
      setRemoved((r) => {
        const n = new Set(r);
        n.delete(id);
        return n;
      });
      toast.error(err instanceof Error ? err.message : "Couldn't delete that comment");
    }
  }

  return (
    <section className={cn("mt-9 flex flex-col gap-3", className)}>
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
        Comments{items.length > 0 && <span className="ml-1.5 font-normal tracking-normal text-foreground-subtle">· {items.length}</span>}
      </h3>
      {items.length > 0 && (
        <motion.div
          initial={hadData ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: MOTION.content / 1000, ease: EASE }}
          className="flex flex-col gap-3"
        >
          <ul ref={listRef} className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {items.map((c) => (
                <motion.li
                  key={c.key}
                  data-comment-id={c.id}
                  layout="position"
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: c.sending ? 0.6 : 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.985 }}
                  transition={{ ...CALM_TRANSITION }}
                  style={{ transformOrigin: c.mine ? "bottom right" : "bottom left" }}
                  className={cn(
                    "min-w-0 max-w-[85%] overflow-hidden rounded-[16px] px-3.5 py-2 transition-shadow duration-500",
                    c.mine ? "self-end bg-accent-soft" : "self-start bg-overlay-hover",
                    focusId === c.id && ""
                  )}
                >
                  <p className="text-[12px] text-foreground-subtle">
                    <span className="font-semibold text-foreground-muted">{c.mine ? "You" : c.author}</span> ·{" "}
                    {c.sending ? "Sending…" : ago(c.createdAt, timezone)}
                    {c.mine && !c.sending && (
                      <button onClick={() => void remove(c.id)} aria-label="Delete your comment" className="ml-1.5 inline-flex translate-y-[2px] items-center rounded-full p-0.5 text-foreground-subtle transition-colors hover:text-danger">
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground [overflow-wrap:anywhere]">{linkify(c.body)}</p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </motion.div>
      )}
      <div className="glass-field flex items-end gap-2 rounded-[14px] px-3.5 py-2.5">
        <MessageSquare className="mb-[5px] size-4 shrink-0 text-foreground-subtle" />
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
              initial={{ scale: 0.985, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.985, opacity: 0 }}
              whileTap={{ scale: 0.985 }}
              transition={{ ...CALM_TRANSITION }}
              onClick={() => void send()}
              aria-label="Send comment"
              className="glass-tint flex size-7 shrink-0 items-center justify-center rounded-full text-accent-foreground"
            >
              <ArrowUp className="size-3.5" strokeWidth={2.6} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
