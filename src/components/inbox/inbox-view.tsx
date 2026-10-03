"use client";

import { useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowUpRight, ExternalLink, Inbox, Mail, Megaphone, MessageSquare, MessagesSquare, Paperclip, Send } from "@/components/icons";
import { usePathname, useRouter } from "next/navigation";
import { AssignmentComments } from "@/components/assignment/submission-history";
import { Button } from "@/components/ui/button";
import { useMe, type InboxThread } from "@/lib/hooks";
import { useInboxFeed, markTopicRead, type FeedItem } from "@/lib/inbox-feed";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import type { DiscussionTopicDTO } from "@/lib/types";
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

const KIND_LABEL = { announcement: "Announcement", discussion: "Discussion", message: "Message", comment: "Comment" } as const;

const SPRING = { type: "spring", stiffness: 520, damping: 42, mass: 0.9 } as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function FeedRow({ item, tz, active, onOpen }: { item: FeedItem; tz: string; active: boolean; onOpen: () => void }) {
  const when = item.at ? DateTime.fromISO(item.at).setZone(tz) : null;
  const Icon = item.kind === "message" ? Mail : item.kind === "announcement" ? Megaphone : item.kind === "comment" ? MessageSquare : MessagesSquare;
  return (
    <button
      onClick={onOpen}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-[var(--radius-md)] px-3 py-3 text-left transition-[background-color,transform] duration-200 active:scale-[0.985]",
        !active && "hover:bg-overlay-hover"
      )}
    >
      {/* The selection glides from row to row instead of jumping. */}
      {active && <motion.span layoutId="inbox-active-row" transition={SPRING} className="absolute inset-0 -z-10 rounded-[var(--radius-md)] bg-accent-soft" />}
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.unread ? "bg-accent" : "bg-transparent")} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cn("truncate text-[13.5px] text-foreground", item.unread ? "font-semibold" : "font-medium")}>{item.from ?? item.course?.name ?? "Canvas"}</span>
          {when && <span className="ml-auto shrink-0 text-[11.5px] text-foreground-subtle">{when.hasSame(DateTime.now(), "day") ? when.toFormat("h:mm a") : when.toFormat("MMM d")}</span>}
        </span>
        <span className={cn("block truncate text-[13px]", item.unread ? "font-semibold text-foreground" : "text-foreground")}>{item.title}</span>
        {item.preview && <span className="block truncate text-[12.5px] text-foreground-muted">{item.preview}</span>}
        <span className="mt-1 flex items-center gap-2 text-[11.5px] text-foreground-muted">
          <span className="inline-flex items-center gap-1">
            <Icon className="size-3" /> {KIND_LABEL[item.kind]}
          </span>
          {item.course && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: item.course.color }} />
              <span className="truncate">{item.course.courseCode ?? item.course.name}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/** A teacher's comments on one of your assignments, with the reply box —
 * the same thread as in the assignment window. */
function CommentView({ item, tz, onBack }: { item: Extract<FeedItem, { kind: "comment" }>; tz: string; onBack: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <Button size="icon" variant="ghost" className="-ml-2 shrink-0 lg:hidden" onClick={onBack} aria-label="Back to inbox">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">{item.title}</h2>
          <p className="mt-0.5 truncate text-[12.5px] text-foreground-muted">
            {item.course.name}
            {item.from && ` · ${item.from}`}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0"
          onClick={() => router.push(`${pathname}?assignment=${item.assignment.id}&comment=${item.latestId}`, { scroll: false })}
        >
          Open assignment <ArrowUpRight />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <AssignmentComments assignmentId={item.assignment.id} timezone={tz} className="mt-0" />
      </div>
    </div>
  );
}

function TopicView({ topic, tz, onBack }: { topic: DiscussionTopicDTO; tz: string; onBack: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <Button size="icon" variant="ghost" className="-ml-2 shrink-0 lg:hidden" onClick={onBack} aria-label="Back to inbox">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">{topic.title}</h2>
          <p className="mt-0.5 truncate text-[12.5px] text-foreground-muted">
            {topic.course.name}
            {topic.authorName && ` · ${topic.authorName}`}
            {topic.postedAt && ` · ${DateTime.fromISO(topic.postedAt).setZone(tz).toFormat("MMM d, h:mm a")}`}
          </p>
        </div>
        {topic.htmlUrl && (
          <Button size="sm" variant="ghost" asChild className="shrink-0">
            <a href={topic.htmlUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Canvas
            </a>
          </Button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {topic.message ? (
          <div className="canvas-content text-[14px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(topic.message) }} />
        ) : (
          <p className="text-[13px] text-foreground-subtle">No content.</p>
        )}
      </div>
    </div>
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
          <div className="glass-lite rounded-[var(--radius-lg)] p-4">
            <MessageBody text={thread.preview} />
          </div>
        )}
        {thread.messages.map((m) => (
          <div key={m.id} className="glass-lite rounded-[var(--radius-lg)] p-4">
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

type Filter = "all" | "announcement" | "message" | "discussion" | "comment";

/** Everything teachers send — announcements, discussions and Canvas Inbox
 * messages — in one list with a reading pane (stacked on phones). */
export function InboxView({ courseId, className, initialId }: { courseId?: string; className?: string; initialId?: string | null }) {
  const { items, isLoading, refreshThreads } = useInboxFeed(courseId);
  // Phones show the list and the reading pane one at a time, so the pane
  // slides in from the side like an iOS push; on wide screens it settles.
  const isPhone = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 1023px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false
  );
  const { data: me } = useMe();
  const tz = me?.user?.timezone ?? "America/New_York";
  const connection = me?.canvasConnection;
  const canReply = Boolean(connection && connection.connectionSource !== "extension");
  const [filter, setFilter] = useState<Filter>("all");
  const [activeId, setActiveId] = useState<string | null>(initialId ?? null);
  const active = items.find((i) => i.id === activeId) ?? null;
  const shown = filter === "all" ? items : items.filter((i) => i.kind === filter);
  const has = (k: Filter) => items.some((i) => i.kind === k);

  function open(item: FeedItem) {
    setActiveId(item.id);
    if (!item.unread) return;
    if (item.kind === "comment") {
      markTopicRead(`${item.id}:${item.latestId}`);
    } else if (item.kind === "message") {
      fetch(`/api/inbox/${item.id}`, { method: "PATCH" })
        .then(() => refreshThreads())
        .catch(() => {});
    } else {
      markTopicRead(item.id);
    }
  }
  // Arriving from a notification: mark that item read once it's loaded.
  const [markedInitial, setMarkedInitial] = useState(false);
  const initialItem = !markedInitial && initialId ? items.find((i) => i.id === initialId) : undefined;
  if (initialItem) {
    setMarkedInitial(true);
    if (initialItem.unread) queueMicrotask(() => open(initialItem));
  }


  if (isLoading) return <div className={cn("h-80 animate-pulse rounded-[var(--radius-lg)] bg-surface", className)} />;

  if (items.length === 0) {
    return (
      <div className={cn("glass flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center", className)}>
        <Inbox className="size-7 text-foreground-subtle" />
        <p className="text-[14px] font-semibold text-foreground">Nothing from your teachers yet</p>
        <p className="max-w-sm text-[13px] text-foreground-muted">Announcements, messages and comments on your work will show up here.</p>
      </div>
    );
  }

  const chips: [Filter, string][] = [
    ["all", "All"],
    ["announcement", "Announcements"],
    ...(has("comment") ? ([["comment", "Comments"]] as [Filter, string][]) : []),
    ...(has("message") ? ([["message", "Messages"]] as [Filter, string][]) : []),
    ...(has("discussion") ? ([["discussion", "Discussions"]] as [Filter, string][]) : []),
  ];

  return (
    <div className={cn("glass relative flex min-h-[520px] overflow-hidden rounded-[var(--radius-lg)] lg:h-[calc(100dvh-10rem)]", className)}>
      <div className={cn("flex w-full shrink-0 flex-col lg:w-[360px] lg:border-r lg:border-border", active && "hidden lg:flex")}>
        {chips.length > 2 && (
          <div className="flex flex-wrap gap-1.5 border-b border-border p-2.5">
            {chips.map(([v, label]) => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={cn(
                  "relative isolate rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors duration-300",
                  filter === v ? "text-background" : "glass-control text-foreground-muted hover:text-foreground"
                )}
              >
                {filter === v && <motion.span layoutId="inbox-filter-pill" transition={SPRING} className="absolute inset-0 -z-10 rounded-full bg-foreground" />}
                {label}
              </button>
            ))}
          </div>
        )}
        {/* Switching filters: rows that stay glide to their new spot, the
            rest fade and shrink away, new ones rise in one after another. */}
        <div className="isolate min-h-0 flex-1 overflow-y-auto p-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((i, idx) => (
              <motion.div
                key={i.id}
                layout="position"
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE_OUT, delay: Math.min(idx, 8) * 0.025 } }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.16 } }}
                transition={SPRING}
              >
                <FeedRow item={i} tz={tz} active={i.id === activeId} onOpen={() => open(i)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <div className={cn("min-w-0 flex-1", !active && "hidden lg:flex lg:items-center lg:justify-center")}>
        <AnimatePresence mode="popLayout" initial={false}>
          {active ? (
            <motion.div
              key={active.id}
              initial={{ opacity: 0, x: isPhone ? 40 : 14, scale: isPhone ? 1 : 0.995 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: isPhone ? 40 : -10, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
              transition={{ duration: 0.36, ease: EASE_OUT }}
              className="h-full"
            >
              {active.kind === "comment" ? (
                <CommentView item={active} tz={tz} onBack={() => setActiveId(null)} />
              ) : active.kind === "message" ? (
                <ThreadView thread={active.thread} tz={tz} canReply={canReply} canvasUrl={connection?.baseUrl ?? null} onBack={() => setActiveId(null)} onSent={refreshThreads} />
              ) : (
                <TopicView topic={active.topic} tz={tz} onBack={() => setActiveId(null)} />
              )}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
              className="flex flex-col items-center gap-2 text-center"
            >
              <Inbox className="size-7 text-foreground-subtle/70" weight="duotone" />
              <p className="text-[13px] text-foreground-subtle">Pick something to read</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
