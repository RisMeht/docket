"use client";
import { friendlyCourseName } from "@/lib/course-name";
import { CALM_TRANSITION, CALM_EASE, MOTION } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ComposeDialog } from "@/components/inbox/compose-dialog";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { GraduationCap, Archive, ArrowLeft, ArrowUpRight, ExternalLink, Inbox, Search, SquarePen, Mail, Megaphone, MessageSquare, MessagesSquare, Paperclip, Send, Star, Trash2 } from "@/components/icons";
import { usePathname, useRouter } from "next/navigation";
import { AssignmentComments } from "@/components/assignment/submission-history";
import { Button } from "@/components/ui/button";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ActivityList, useGradedFeedback, type GradedRow } from "@/components/activity/activity-list";
import { LiveThread } from "@/components/discuss/live-thread";
import { AttachBar, useAttachments } from "@/components/inbox/attachments";
import { useCanvas } from "@/lib/use-canvas";
import { FolderList, LiveConversationView, type Folder } from "@/components/inbox/live-folders";
import { useMe, type InboxThread } from "@/lib/hooks";
import { useInboxFeed, markTopicRead, type FeedItem } from "@/lib/inbox-feed";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { AnnouncementTodos } from "@/components/inbox/announcement-todos";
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

const SPRING = { ...CALM_TRANSITION } as const;
const EASE_OUT = CALM_EASE;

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
          <span className={cn("truncate text-[14px] text-foreground", item.unread ? "font-semibold" : "font-medium")}>{item.from ?? item.course?.name ?? "Canvas"}</span>
          {when && <span className="ml-auto shrink-0 text-[12px] text-foreground-subtle">{when.hasSame(DateTime.now(), "day") ? when.toFormat("h:mm a") : when.toFormat("MMM d")}</span>}
        </span>
        <span className={cn("block truncate text-[13px]", item.unread ? "font-semibold text-foreground" : "text-foreground")}>{item.title}</span>
        {item.preview && <span className="block truncate text-[13px] text-foreground-muted">{item.preview}</span>}
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-foreground-muted">
          {item.course && (
            <>
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: item.course.color }} />
              <span className="min-w-0 truncate">{friendlyCourseName(item.course.courseCode, item.course.name)}</span>
              <span aria-hidden className="text-foreground-subtle">·</span>
            </>
          )}
          <span className="inline-flex shrink-0 items-center gap-1 text-foreground-subtle">
            <Icon className="size-3" /> {KIND_LABEL[item.kind]}
          </span>
        </span>
      </span>
    </button>
  );
}

/** A grade that was posted, in the Inbox's All list. */
function GradeFeedRow({ row, tz }: { row: GradedRow; tz: string }) {
  const when = DateTime.fromISO(row.at).setZone(tz);
  return (
    <button
      onClick={() => {
        if (row.assignmentId) openAssignmentWindow(row.assignmentId);
        else if (row.htmlUrl) window.open(row.htmlUrl, "_blank", "noopener,noreferrer");
      }}
      className="relative flex w-full items-start gap-3 rounded-[var(--radius-md)] px-3 py-3 text-left transition-[background-color,transform] duration-200 hover:bg-overlay-hover active:scale-[0.985]"
    >
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-transparent" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[14px] font-medium text-foreground">Grade posted</span>
          <span className="ml-auto shrink-0 text-[12px] text-foreground-subtle">{when.hasSame(DateTime.now(), "day") ? when.toFormat("h:mm a") : when.toFormat("MMM d")}</span>
        </span>
        <span className="block truncate text-[13px] text-foreground">{row.title}</span>
        <span className="block truncate text-[13px] text-foreground-muted">{row.detail}</span>
        <span className="mt-1 flex items-center gap-2 text-[12px] text-foreground-muted">
          <span className="inline-flex items-center gap-1">
            <GraduationCap className="size-3" /> Feedback
          </span>
          {row.course && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: row.course.color }} />
              <span className="truncate">{row.course.name}</span>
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
          <p className="mt-0.5 truncate text-[13px] text-foreground-muted">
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
          <p className="mt-0.5 truncate text-[13px] text-foreground-muted">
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
        {topic.isAnnouncement && <AnnouncementTodos html={topic.message} postedAt={topic.postedAt} courseId={topic.course.id ?? null} />}
        {topic.message ? (
          <div className="canvas-content text-[14px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(topic.message) }} />
        ) : (
          <p className="text-[13px] text-foreground-subtle">No content.</p>
        )}
        <LiveThread key={topic.id} className="mt-6" context={{ kind: "courses", canvasId: topic.course.canvasId }} topicId={topic.canvasId} tz={tz} isAnnouncement={topic.isAnnouncement} />
      </div>
    </div>
  );
}

function ThreadView({ thread, tz, canReply, canvasUrl, onBack, onSent }: { thread: InboxThread; tz: string; canReply: boolean; canvasUrl: string | null; onBack: () => void; onSent: () => void }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const att = useAttachments();
  const live = useCanvas<{ starred?: boolean }>(`/conversations/${thread.canvasId}`, { auto_mark_as_read: "false" });
  const [starOverride, setStarOverride] = useState<boolean | null>(null);
  const starred = starOverride ?? !!live.data?.starred;

  async function act(action: "archive" | "delete" | "star" | "unstar") {
    if (action === "delete" && !window.confirm("Delete this conversation? It's removed from Canvas too.")) return;
    try {
      const res = await fetch(`/api/inbox/${thread.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't do that");
      if (action === "star" || action === "unstar") {
        setStarOverride(action === "star");
        return;
      }
      toast.success(action === "archive" ? "Archived" : "Deleted");
      onBack();
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't do that");
    }
  }

  async function send() {
    if (!draft.trim() && !att.ids.length) return;
    setSending(true);
    try {
      const res = await fetch(`/api/inbox/${thread.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft, attachmentIds: att.ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send");
      setDraft("");
      att.clear();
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
          <p className="mt-0.5 truncate text-[13px] text-foreground-muted">
            {thread.course?.name ?? thread.contextName ?? "Canvas"} · {thread.participants.join(", ")}
          </p>
        </div>
        {canReply && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button onClick={() => void act(starred ? "unstar" : "star")} aria-pressed={starred} aria-label={starred ? "Remove star" : "Star"} title={starred ? "Remove star" : "Star"} className={cn("flex size-9 items-center justify-center rounded-full transition-colors hover:bg-overlay-hover", starred ? "text-warning" : "text-foreground-subtle")}>
              <Star className="size-4" weight={starred ? "bold" : undefined} />
            </button>
            <button onClick={() => void act("archive")} aria-label="Archive" title="Archive" className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
              <Archive className="size-4" />
            </button>
            <button onClick={() => void act("delete")} aria-label="Delete" title="Delete" className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-danger-soft hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </div>
        )}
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
              <span className="ml-auto text-[12px] text-foreground-subtle">{DateTime.fromISO(m.createdAt).setZone(tz).toFormat("MMM d, h:mm a")}</span>
            </div>
            <MessageBody text={m.body} />
            {m.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {m.attachments.map((a) => (
                  <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className="glass-control inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-foreground">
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
          <>
          <AttachBar att={att} className="mb-2 px-1" />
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
            <Button size="sm" onClick={send} disabled={sending || att.busy || (!draft.trim() && !att.ids.length)}>
              <Send /> {sending ? "Sending…" : "Send"}
            </Button>
          </div>
          </>
        ) : (
          <p className="text-center text-[13px] text-foreground-muted">To reply, open this message in Canvas.</p>
        )}
      </div>
    </div>
  );
}

type Filter = "all" | "announcement" | "message" | "discussion" | "comment" | "feedback" | Folder;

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
  const graded = useGradedFeedback(canReply);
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
  const [panelExiting, setPanelExiting] = useState(false);
  function back(close: () => void) { setPanelExiting(true); close(); }
  const [activeId, setActiveId] = useState<string | null>(initialId ?? null);
  const [query, setQuery] = useState("");
  const [liveConv, setLiveConv] = useState<Parameters<typeof LiveConversationView>[0]["conv"] | null>(null);
  const isFolder = filter === "starred" || filter === "sent" || filter === "archived";
  const needle = query.trim().toLowerCase();
  const matches = (i: FeedItem) =>
    !needle ||
    `${i.title} ${i.from ?? ""} ${i.preview} ${i.kind === "message" ? i.thread.participants.join(" ") + " " + i.thread.messages.map((m) => m.body).join(" ") : ""}`.toLowerCase().includes(needle);
  const shown = filter === "all" ? items.filter(matches) : filter === "feedback" || isFolder ? [] : items.filter((i) => i.kind === filter).filter(matches);
  // Wide screens never show an empty reading pane: with nothing picked, the
  // newest message is open (like Mail). It's marked read once you click it.
  const active = items.find((i) => i.id === activeId) ?? (!isPhone && !isFolder && filter !== "feedback" ? (shown[0] ?? null) : null);
  const has = (k: Filter) => items.some((i) => i.kind === k);
  // All shows everything, newest first: posts and messages, plus grades.
  type Entry = { type: "item"; item: FeedItem; at: number } | { type: "grade"; row: GradedRow; at: number };
  const entries: Entry[] =
    filter === "all"
      ? [
          ...shown.map((item): Entry => ({ type: "item", item, at: item.at ? new Date(item.at).getTime() : 0 })),
          ...graded
            .filter((g) => !courseId || g.courseId === courseId)
            .filter((g) => !needle || `${g.title} ${g.detail}`.toLowerCase().includes(needle))
            .map((row): Entry => ({ type: "grade", row, at: new Date(row.at).getTime() })),
        ].sort((a, b) => b.at - a.at)
      : shown.map((item): Entry => ({ type: "item", item, at: 0 }));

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


  if (isLoading) return <div className={cn("h-80 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover", className)} />;

  if (items.length === 0 && graded.length === 0) {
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
    ...(canReply
      ? ([
          ["feedback", "Feedback"],
          ["starred", "Starred"],
          ["sent", "Sent"],
          ["archived", "Archived"],
        ] as [Filter, string][])
      : []),
  ];

  return (
    <div className={cn("glass relative grid grid-cols-1 lg:flex min-h-[520px] overflow-hidden rounded-[var(--radius-lg)] lg:h-[calc(100dvh-15.5rem)]", className)}>
      {composeDialog}
      <div className={cn("col-start-1 row-start-1 flex w-full shrink-0 flex-col lg:w-[360px] lg:border-r lg:border-border", (isFolder ? liveConv : active) && "hidden lg:flex")}>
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
        {!isFolder && filter !== "feedback" && (
          <label className="mx-2.5 mt-2.5 flex h-9 items-center gap-2 rounded-full bg-overlay-hover px-3">
            <Search className="size-3.5 shrink-0 text-foreground-subtle" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search messages and posts" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle" />
          </label>
        )}
        <div className="isolate min-h-0 flex-1 overflow-y-auto p-1.5">
          {filter === "feedback" && <ActivityList filter="feedback" timezone={tz} />}
          {isFolder && <FolderList folder={filter as Folder} tz={tz} activeId={liveConv?.id ?? null} onOpen={setLiveConv} />}
          {entries.length === 0 && needle && filter !== "feedback" && !isFolder && <p className="px-3 py-8 text-center text-[13px] text-foreground-subtle">Nothing matches &ldquo;{query.trim()}&rdquo;.</p>}
          <AnimatePresence initial={false} mode="popLayout">
            {entries.map((e) => (
              <motion.div
                key={e.type === "item" ? e.item.id : e.row.key}
                layout="position"
                // Switching filters happens a lot: rows just fade, no rise or stagger.
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={SPRING}
              >
                {e.type === "item" ? <FeedRow item={e.item} tz={tz} active={e.item.id === active?.id} onOpen={() => open(e.item)} /> : <GradeFeedRow row={e.row} tz={tz} />}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <div className={cn("col-start-1 row-start-1 min-w-0 flex-1", !(panelExiting || (isFolder ? liveConv : active)) && "hidden lg:flex lg:items-center lg:justify-center")}>
        <AnimatePresence mode="popLayout" initial={false} onExitComplete={() => setPanelExiting(false)}>
          {isFolder && liveConv ? (
            <motion.div key={`live-${liveConv.id}`} initial={{ opacity: 0, x: isPhone ? 10 : 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: MOTION.content / 1000, ease: EASE_OUT }} className="h-full">
              <LiveConversationView conv={liveConv} tz={tz} onBack={() => back(() => setLiveConv(null))} onChanged={refreshThreads} />
            </motion.div>
          ) : active && !isFolder ? (
            <motion.div
              key={active.id}
              initial={{ opacity: 0, x: isPhone ? 10 : 6, scale: isPhone ? 1 : 0.995 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: isPhone ? 10 : -6, transition: { duration: MOTION.exit / 1000, ease: CALM_EASE } }}
              transition={{ duration: MOTION.content / 1000, ease: EASE_OUT }}
              className="h-full"
            >
              {active.kind === "comment" ? (
                <CommentView item={active} tz={tz} onBack={() => back(() => setActiveId(null))} />
              ) : active.kind === "message" ? (
                <ThreadView thread={active.thread} tz={tz} canReply={canReply} canvasUrl={connection?.baseUrl ?? null} onBack={() => back(() => setActiveId(null))} onSent={refreshThreads} />
              ) : (
                <TopicView topic={active.topic} tz={tz} onBack={() => back(() => setActiveId(null))} />
              )}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: MOTION.content / 1000, ease: EASE_OUT }}
              className="hidden lg:flex flex-col items-center gap-2 text-center"
            >
              <Inbox className="size-7 text-foreground-subtle/70" />
              {(() => {
                // A useful empty pane: what's waiting, and one click to start.
                const newest = shown.find(i => i.unread) ?? shown[0];
                const unread = shown.filter(i => i.unread).length;
                if (!newest) return <p className="text-[13px] text-foreground-subtle">Nothing here yet</p>;
                return <>
                  <p className="text-[15px] font-semibold text-foreground">{unread ? `${unread} unread` : "You're all caught up"}</p>
                  <p className="max-w-[30ch] text-[13px] text-foreground-muted">{unread ? "Choose a message on the left, or start with the newest." : "Choose any message on the left to read it again."}</p>
                  {unread > 0 && <button type="button" onClick={() => open(newest)} className="glass-tint mt-2 min-h-10 rounded-full px-5 text-[14px] font-semibold text-accent-foreground">Read the newest</button>}
                </>;
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
