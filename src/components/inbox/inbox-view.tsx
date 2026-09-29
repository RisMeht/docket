"use client";

import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, Inbox, Paperclip, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInbox, useMe, type InboxThread } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const URL_RE = /(https?:\/\/[^\s<>"')]+)/g;

/** Plain-text Canvas message with clickable links. */
function MessageBody({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground">
      {text.split(URL_RE).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
            {part}
          </a>
        ) : (
          part
        )
      )}
    </p>
  );
}

function sender(t: InboxThread) {
  return t.messages[0]?.author ?? t.participants[0] ?? "Canvas";
}

function ThreadRow({ thread, tz, active, onOpen }: { thread: InboxThread; tz: string; active: boolean; onOpen: () => void }) {
  const unread = thread.workflowState === "unread";
  const when = thread.lastMessageAt ? DateTime.fromISO(thread.lastMessageAt).setZone(tz) : null;
  return (
    <button
      onClick={onOpen}
      className={cn(
        "flex w-full items-start gap-3 rounded-[var(--radius-md)] px-3 py-3 text-left transition-colors",
        active ? "bg-accent-soft" : "hover:bg-overlay-hover"
      )}
    >
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-accent" : "bg-transparent")} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cn("truncate text-[13.5px] text-foreground", unread ? "font-semibold" : "font-medium")}>{sender(thread)}</span>
          {when && <span className="ml-auto shrink-0 text-[11.5px] text-foreground-subtle">{when.hasSame(DateTime.now(), "day") ? when.toFormat("h:mm a") : when.toFormat("MMM d")}</span>}
        </span>
        <span className={cn("block truncate text-[13px]", unread ? "font-semibold text-foreground" : "text-foreground")}>{thread.subject}</span>
        {thread.preview && <span className="block truncate text-[12.5px] text-foreground-muted">{thread.preview}</span>}
        {thread.course && (
          <span className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-foreground-muted">
            <span className="size-1.5 rounded-full" style={{ background: thread.course.color }} />
            {thread.course.courseCode ?? thread.course.name}
          </span>
        )}
      </span>
    </button>
  );
}

function ThreadView({ thread, tz, canReply, canvasUrl, onBack, onSent }: { thread: InboxThread; tz: string; canReply: boolean; canvasUrl: string | null; onBack: () => void; onSent: () => void }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/inbox/${thread.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send");
      setDraft("");
      toast.success("Reply sent through Canvas");
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <Button size="icon" variant="ghost" className="-ml-2 shrink-0 lg:hidden" onClick={onBack} aria-label="Back to inbox">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">{thread.subject}</h2>
          <p className="mt-0.5 truncate text-[12.5px] text-foreground-muted">
            {thread.course?.name ?? thread.contextName ?? "Canvas"} · {thread.participants.join(", ")}
          </p>
        </div>
        {canvasUrl && (
          <Button size="sm" variant="ghost" asChild className="shrink-0">
            <a href={`${canvasUrl}/conversations`} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Canvas
            </a>
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {thread.messages.length === 0 && thread.preview && (
          <div className="glass rounded-[var(--radius-lg)] p-4">
            <MessageBody text={thread.preview} />
          </div>
        )}
        {thread.messages.map((m) => (
          <div key={m.id} className="glass rounded-[var(--radius-lg)] p-4">
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-foreground">{m.author}</span>
              <span className="ml-auto text-[11.5px] text-foreground-subtle">{DateTime.fromISO(m.createdAt).setZone(tz).toFormat("MMM d, h:mm a")}</span>
            </div>
            <MessageBody text={m.body} />
            {m.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {m.attachments.map((a) => (
                  <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="glass-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-foreground">
                    <Paperclip className="size-3.5" /> {a.name}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-border p-3">
        {canReply ? (
          <div className="glass-field flex items-end gap-2 rounded-[var(--radius-lg)] p-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
              }}
              rows={2}
              placeholder="Write a reply…"
              className="max-h-40 min-h-[44px] flex-1 resize-y bg-transparent px-2 py-1.5 text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
            />
            <Button size="sm" onClick={send} disabled={sending || !draft.trim()}>
              <Send /> {sending ? "Sending…" : "Send"}
            </Button>
          </div>
        ) : (
          <p className="text-center text-[12.5px] text-foreground-muted">To reply, open this message in Canvas.</p>
        )}
      </div>
    </div>
  );
}

/** Canvas Inbox: thread list + reading pane (stacked on phones). */
export function InboxView({ courseId, className }: { courseId?: string; className?: string }) {
  const { threads, isLoading, mutate } = useInbox(courseId);
  const { data: me } = useMe();
  const tz = me?.user?.timezone ?? "America/New_York";
  const connection = me?.canvasConnection;
  const canReply = Boolean(connection && connection.connectionSource !== "extension");
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = threads.find((t) => t.id === activeId) ?? null;

  useEffect(() => {
    if (!active || active.workflowState !== "unread") return;
    fetch(`/api/inbox/${active.id}`, { method: "PATCH" })
      .then(() => mutate())
      .catch(() => {});
  }, [active, mutate]);

  if (isLoading) return <div className={cn("h-80 animate-pulse rounded-[var(--radius-lg)] bg-surface", className)} />;

  if (threads.length === 0) {
    return (
      <div className={cn("glass flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center", className)}>
        <Inbox className="size-7 text-foreground-subtle" />
        <p className="text-[14px] font-semibold text-foreground">No messages yet</p>
        <p className="max-w-sm text-[13px] text-foreground-muted">Messages teachers send you through Canvas Inbox show up here after the next sync.</p>
      </div>
    );
  }

  return (
    <div className={cn("glass relative flex min-h-[520px] overflow-hidden rounded-[var(--radius-lg)] lg:h-[calc(100dvh-10rem)]", className)}>
      <div className={cn("w-full shrink-0 overflow-y-auto p-1.5 lg:w-[340px] lg:border-r lg:border-border", active && "hidden lg:block")}>
        {threads.map((t) => (
          <ThreadRow key={t.id} thread={t} tz={tz} active={t.id === activeId} onOpen={() => setActiveId(t.id)} />
        ))}
      </div>
      <div className={cn("min-w-0 flex-1", !active && "hidden lg:flex lg:items-center lg:justify-center")}>
        <AnimatePresence mode="wait">
          {active ? (
            <motion.div key={active.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="h-full">
              <ThreadView thread={active} tz={tz} canReply={canReply} canvasUrl={connection?.baseUrl ?? null} onBack={() => setActiveId(null)} onSent={() => mutate()} />
            </motion.div>
          ) : (
            <p className="text-[13px] text-foreground-subtle">Pick a message to read it</p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
