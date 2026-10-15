"use client";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import type { DiscussionEntryDTO } from "@/app/api/discussions/[id]/route";
import { ComposeDialog } from "@/components/inbox/compose-dialog";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowUpRight, ExternalLink, Inbox, SquarePen, Mail, Megaphone, MessageSquare, MessagesSquare, Paperclip, Send } from "@/components/icons";
import { usePathname, useRouter } from "next/navigation";
import { AssignmentComments } from "@/components/assignment/submission-history";
import { Button } from "@/components/ui/button";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ActivityList } from "@/components/activity/activity-list";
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
          onClick={() => openAssignmentWindow(item.assignment.id, item.latestId)}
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
        <DiscussionThread key={topic.id} topicId={topic.id} tz={tz} isAnnouncement={topic.isAnnouncement} />
      </div>
    </div>
  );
}

type ThreadData = { entries: DiscussionEntryDTO[]; canReply: boolean; mustPostFirst: boolean; needsToken?: boolean };

/** Replies on a discussion or announcement, with reply boxes, posted
 * straight to Canvas. */
function DiscussionThread({ topicId, tz, isAnnouncement }: { topicId: string; tz: string; isAnnouncement: boolean }) {
  const { data, mutate, isLoading } = useSWR<ThreadData>(`/api/discussions/${topicId}`, (u: string) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(r))), { revalidateOnFocus: false });
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const count = (list: DiscussionEntryDTO[]): number => list.reduce((n, e) => n + 1 + count(e.replies), 0);

  async function post(message: string, parentId?: string) {
    const res = await fetch(`/api/discussions/${topicId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, parentId }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(out.error ?? "Couldn't post that reply");
      return false;
    }
    toast.success("Reply posted");
    setReplyTo(null);
    await mutate();
    return true;
  }

  const entries = data?.entries ?? [];
  return (
    <section className="mt-6 border-t border-border pt-5">
      <h3 className="mb-3 text-[14px] font-semibold text-foreground">
        {isAnnouncement ? "Comments" : "Replies"}
        {entries.length > 0 && <span className="ml-1.5 font-normal text-foreground-subtle">{count(entries)}</span>}
      </h3>
      {isLoading ? (
        <div className="flex flex-col gap-2">
          <span className="ai-shimmer h-3 w-[70%] rounded-full" />
          <span className="ai-shimmer h-3 w-[50%] rounded-full" />
        </div>
      ) : data?.needsToken ? (
        <p className="text-[13px] text-foreground-subtle">Connect Canvas with a token in Settings to see and post replies here.</p>
      ) : (
        <>
          {data?.mustPostFirst && <p className="mb-3 rounded-[var(--radius-md)] bg-accent-soft px-3 py-2.5 text-[13px] text-accent">Your teacher asks you to post first. Everyone else&apos;s replies show up after you do.</p>}
          {!entries.length && !data?.mustPostFirst && <p className="mb-3 text-[13px] text-foreground-subtle">No replies yet.</p>}
          <div className="flex flex-col gap-3">
            {entries.map((e) => (
              <EntryView key={e.id} entry={e} tz={tz} depth={0} replyTo={replyTo} setReplyTo={setReplyTo} onPost={post} />
            ))}
          </div>
          {data?.canReply && (
            <div className="mt-4">
              <ReplyBox placeholder={isAnnouncement ? "Write a comment…" : "Write a reply…"} onSend={(m) => post(m)} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

function EntryView({ entry, tz, depth, replyTo, setReplyTo, onPost }: { entry: DiscussionEntryDTO; tz: string; depth: number; replyTo: string | null; setReplyTo: (id: string | null) => void; onPost: (m: string, parentId?: string) => Promise<boolean> }) {
  return (
    <div className={cn(depth > 0 && "border-l-2 border-border pl-3")}>
      <div className="glass-lite rounded-[var(--radius-lg)] p-3.5">
        <div className="mb-1.5 flex items-center gap-2">
          {entry.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.avatar} alt="" className="size-6 rounded-full object-cover" />
          ) : (
            <span className="flex size-6 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">{entry.author.slice(0, 1)}</span>
          )}
          <span className="text-[13px] font-semibold text-foreground">{entry.mine ? "You" : entry.author}</span>
          <span className="ml-auto text-[11.5px] text-foreground-subtle">{DateTime.fromISO(entry.createdAt).setZone(tz).toFormat("MMM d, h:mm a")}</span>
        </div>
        <div className="canvas-content text-[14px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(entry.message) }} />
        {depth < 3 && (
          <button onClick={() => setReplyTo(replyTo === entry.id ? null : entry.id)} className="mt-1.5 text-[12.5px] font-semibold text-accent hover:underline">
            {replyTo === entry.id ? "Cancel" : "Reply"}
          </button>
        )}
      </div>
      {replyTo === entry.id && (
        <div className="mt-2">
          <ReplyBox autoFocus placeholder={`Reply to ${entry.mine ? "yourself" : entry.author}…`} onSend={(m) => onPost(m, entry.id)} />
        </div>
      )}
      {entry.replies.length > 0 && (
        <div className="mt-2 flex flex-col gap-2 pl-2">
          {entry.replies.map((r) => (
            <EntryView key={r.id} entry={r} tz={tz} depth={depth + 1} replyTo={replyTo} setReplyTo={setReplyTo} onPost={onPost} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReplyBox({ placeholder, onSend, autoFocus }: { placeholder: string; onSend: (m: string) => Promise<boolean>; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  async function send() {
    if (!text.trim() || sending) return;
    setSending(true);
    if (await onSend(text.trim())) setText("");
    setSending(false);
  }
  return (
    <div className="glass-field flex items-end gap-2 rounded-[var(--radius-lg)] p-2">
      <textarea
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send();
        }}
        rows={2}
        placeholder={placeholder}
        className="field-sizing-content max-h-48 min-h-10 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] outline-none placeholder:text-foreground-subtle"
      />
      <Button size="sm" onClick={send} disabled={!text.trim() || sending}>
        <Send /> {sending ? "Posting…" : "Post"}
      </Button>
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

type Filter = "all" | "announcement" | "message" | "discussion" | "comment" | "feedback";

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
  // The filter lane scrolls sideways when it's too narrow; keep the chosen
  // filter in view so it's never half hidden at the edge.
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = lane.current;
    const el = box?.querySelector<HTMLElement>(`[data-seg="${filter}"]`);
    if (!box || !el) return;
    const left = el.offsetLeft - 16;
    const right = el.offsetLeft + el.offsetWidth + 16 - box.clientWidth;
    if (left < box.scrollLeft) box.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
    else if (right > box.scrollLeft) box.scrollTo({ left: right, behavior: "smooth" });
  }, [filter]);
  const [activeId, setActiveId] = useState<string | null>(initialId ?? null);
  const active = items.find((i) => i.id === activeId) ?? null;
  const shown = filter === "all" ? items : filter === "feedback" ? [] : items.filter((i) => i.kind === filter);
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
  const [composing, setComposing] = useState(false);
  // One dialog, opened from the full button (empty state) or the pencil in
  // the list header, where the label would squeeze the filters.
  const composeDialog = canReply ? <ComposeDialog open={composing} onOpenChange={setComposing} onSent={refreshThreads} defaultCourseId={courseId} /> : null;
  const composeButton = canReply ? (
    <Button size="sm" onClick={() => setComposing(true)} className="shrink-0">
      <SquarePen /> New message
    </Button>
  ) : null;
  const composeIcon = canReply ? (
    <button
      type="button"
      onClick={() => setComposing(true)}
      aria-label="New message"
      title="New message"
      className="glass-tint flex size-9 shrink-0 items-center justify-center rounded-full text-accent-foreground transition-transform duration-200 active:scale-90"
    >
      <SquarePen className="size-4" />
    </button>
  ) : null;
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
        {composeButton && <div className="mt-2">{composeButton}</div>}
        {composeDialog}
      </div>
    );
  }

  const chips: [Filter, string][] = [
    ["all", "All"],
    ["announcement", "Announcements"],
    ...(has("comment") ? ([["comment", "Comments"]] as [Filter, string][]) : []),
    ...(has("message") ? ([["message", "Messages"]] as [Filter, string][]) : []),
    ...(has("discussion") ? ([["discussion", "Discussions"]] as [Filter, string][]) : []),
    ...(canReply ? ([["feedback", "Feedback"]] as [Filter, string][]) : []),
  ];

  return (
    <div className={cn("glass relative flex min-h-[520px] overflow-hidden rounded-[var(--radius-lg)] lg:h-[calc(100dvh-10rem)]", className)}>
      {composeDialog}
      <div className={cn("flex w-full shrink-0 flex-col lg:w-[360px] lg:border-r lg:border-border", active && "hidden lg:flex")}>
        {(chips.length > 1 || composeIcon) && (
          // The same draggable liquid-glass slider used across Docket. It
          // scrolls sideways inside its own lane (faded at the edges) and
          // the compose button sits outside that lane, so nothing overlaps.
          <div className="flex items-center gap-2 border-b border-border p-2.5">
            <div ref={lane} className="scroll-fade-x min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
              {chips.length > 1 && <SlidingSegment size="sm" value={filter} onChange={setFilter} options={chips.map(([v, label]) => ({ value: v, label }))} />}
            </div>
            {composeIcon}
          </div>
        )}
        {/* Switching filters: rows that stay glide to their new spot, the
            rest fade and shrink away, new ones rise in one after another. */}
        <div className="isolate min-h-0 flex-1 overflow-y-auto p-1.5">
          {filter === "feedback" && <ActivityList filter="feedback" timezone={tz} />}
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
