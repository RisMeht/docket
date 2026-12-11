"use client";

import { useMemo, useRef, useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { usePathname, useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { AlertTriangle, ArrowRight, Bell, Users, CalendarClock, CheckCheck, CheckCircle2, GraduationCap, Inbox, Mail, Megaphone, MessageSquare, MessagesSquare, Plus, Settings, ShieldCheck } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTitle, usePhone } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { openAssignment } from "@/lib/open-item";
import { openUi } from "@/lib/ui-bus";
import { isMissingLike } from "@/lib/counts";
import { feedItemHref, markFeedItemOpened, markTopicRead, useInboxFeed } from "@/lib/inbox-feed";
import { useAssignments, useMyNotifications, useTasks } from "@/lib/hooks";
import { friendlyCourseName } from "@/lib/course-name";
import { cn } from "@/lib/utils";
import { runCta } from "@/lib/cta";
import { plainText } from "@/lib/rich-text";

type Kind = "grade" | "comment" | "new" | "due" | "missing" | "excused" | "announcement" | "message" | "discussion" | "docket" | "chat" | "friend";

const KIND: Record<Kind, { label: string; icon: typeof Bell; tone: string }> = {
  grade: { label: "Grade", icon: GraduationCap, tone: "var(--success)" },
  comment: { label: "Comment", icon: MessageSquare, tone: "var(--accent)" },
  new: { label: "New assignment", icon: Plus, tone: "var(--accent)" },
  due: { label: "Due date changed", icon: CalendarClock, tone: "var(--warning)" },
  missing: { label: "Missing", icon: AlertTriangle, tone: "var(--danger)" },
  excused: { label: "Excused", icon: ShieldCheck, tone: "var(--success)" },
  announcement: { label: "Announcement", icon: Megaphone, tone: "#8b5cf6" },
  message: { label: "Message", icon: Mail, tone: "var(--accent)" },
  discussion: { label: "Discussion", icon: MessagesSquare, tone: "#0ea5b7" },
  docket: { label: "Docket", icon: Megaphone, tone: "var(--accent)" },
  chat: { label: "Message", icon: MessageSquare, tone: "var(--accent)" },
  friend: { label: "Friends", icon: Users, tone: "#10b981" },
};

type Row = {
  key: string;
  kind: Kind;
  title: string;
  body: string;
  at: number;
  unread: boolean;
  course: { name: string; color: string } | null;
  storedId?: string;
  /** A folded row stands for several stored notifications. */
  storedIds?: string[];
  open: () => void;
};

/** Grades come back in bursts. Two or more in one list fold into a single
 * row that opens Inbox Updates, so one sync can't bury a teacher's message. */
function foldGrades(rows: Row[], open: () => void): Row[] {
  const grades = rows.filter((r) => r.kind === "grade" && r.storedId);
  if (grades.length < 2) return rows;
  const names = [...new Set(grades.map((g) => g.course?.name).filter(Boolean))] as string[];
  const folded: Row = {
    key: `fold:${grades[0].key}`,
    kind: "grade",
    title: `${grades.length} grades back`,
    body: names.length ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""}` : "See them in Inbox Updates",
    at: grades[0].at,
    unread: grades.some((g) => g.unread),
    course: null,
    storedIds: grades.map((g) => g.storedId!),
    open,
  };
  const out: Row[] = [];
  let placed = false;
  for (const r of rows) {
    if (r.kind === "grade" && r.storedId) {
      if (!placed) out.push(folded);
      placed = true;
    } else out.push(r);
  }
  return out;
}

function ago(ms: number, now: number): string {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return DateTime.fromMillis(ms).toFormat("LLL d");
}

/** A notification the admin sent: count the tap, then run its button. */
function openBroadcastNote(id: string, push: (path: string) => void) {
  void fetch("/api/broadcasts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, event: "clicked" }) })
    .then((r) => r.json())
    .then((d: { ctaUrl?: string | null }) => d.ctaUrl && runCta(d.ctaUrl, push))
    .catch(() => {});
}

const stripEmoji = (t: string) => t.replace(/^[\p{Extended_Pictographic}️\s]+/u, "");

/**
 * The bell. One list of everything that happened, unread first with a dot
 * and a tinted row, then earlier things; and a second tab for what needs
 * you (missing, due today, coming up). Nothing is marked read just because
 * the menu opened: items clear when you open them, tap Mark all read, or
 * close the menu after looking.
 */
export function NotificationCenter({ timezone }: { timezone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { notifications, mutate } = useMyNotifications();
  const { assignments } = useAssignments();
  const { tasks } = useTasks();
  const { items: feed, refreshThreads } = useInboxFeed();
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const openedAt = useRef(0);
  // "Now" is taken when the menu opens, so times are stable while you read.
  const [now, setNow] = useState(() => Date.now());

  const byId = useMemo(() => new Map(assignments.map((a) => [a.id, a])), [assignments]);
  const courseOf = (id?: string) => {
    const c = id ? byId.get(id)?.course : null;
    return c ? { name: friendlyCourseName(c.courseCode, c.name), color: c.color } : null;
  };

  function readStored(ids?: string[]) {
    const now = new Date().toISOString();
    void mutate((cur) => cur && { notifications: cur.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, readAt: n.readAt ?? now } : n)) }, { revalidate: false });
    void fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ids ? { ids } : {}) }).catch(() => {});
  }

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const notifiedComments = new Set<string>();
    for (const n of notifications) {
      const parts = n.batchId?.split(":") ?? [];
      const [tag, a, b] = parts;
      // Friend chats: `fdm:<from>:<id>` (and the first week's `dm:friend:<a>:<b>:<id>`,
      // which isn't a message from Docket even though it starts with dm).
      const chatWith = tag === "fdm" ? a : tag === "dm" && a === "friend" ? `${parts[2]},${parts[3]}` : null;
      let kind: Kind = "docket";
      let assignmentId: string | undefined;
      let commentId: string | undefined;
      if (tag === "comment") {
        kind = "comment";
        assignmentId = a;
        commentId = b;
        notifiedComments.add(a);
      } else if (tag === "chg") {
        assignmentId = b;
        kind = a === "grade" || a === "regrade" ? "grade" : a === "new" ? "new" : a === "due" ? "due" : a === "excused" ? "excused" : a === "missing" ? "missing" : "docket";
      } else if (chatWith) kind = "chat";
      else if (tag === "friend") kind = "friend";
      else if (tag === "dm" || tag === "bc") kind = "docket";
      out.push({
        key: `n:${n.id}`,
        kind,
        title: stripEmoji(n.title),
        body: tag === "bc" ? plainText(n.body) : n.body,
        at: new Date(n.createdAt).getTime(),
        unread: !n.readAt,
        course: courseOf(assignmentId),
        storedId: n.id,
        open: () => {
          if (assignmentId) openAssignment(assignmentId, commentId);
          else if (chatWith) router.push(`/rewards?tab=invite&chat=${encodeURIComponent(chatWith)}`);
          else if (tag === "friend") router.push("/rewards?tab=invite");
          else if (tag === "dm") openUi("messages");
          else if (tag === "bc") openBroadcastNote(a, (path) => router.push(path));
        },
      });
    }
    const fourteenDays = now - 14 * 86400_000;
    for (const i of feed) {
      if (i.kind === "comment" && notifiedComments.has(i.assignment.id)) continue;
      const at = i.at ? new Date(i.at).getTime() : 0;
      if (!i.unread && at < fourteenDays) continue;
      out.push({
        key: `f:${i.kind}:${i.id}`,
        kind: i.kind === "announcement" ? "announcement" : i.kind === "discussion" ? "discussion" : i.kind === "comment" ? "comment" : "message",
        title: i.kind === "comment" ? `${i.from ?? "Your teacher"} commented` : i.title,
        body: i.kind === "comment" ? `${i.title}: ${i.preview}` : i.from ? `${i.from}${i.preview ? `: ${i.preview}` : ""}` : i.preview,
        at,
        unread: i.unread,
        course: i.course ? { name: friendlyCourseName(i.course.courseCode, i.course.name), color: i.course.color } : null,
        open: () => {
          markFeedItemOpened(i);
          router.push(feedItemHref(i, pathname), { scroll: false });
        },
      });
    }
    // Unread first, then newest.
    return out.sort((x, y) => Number(y.unread) - Number(x.unread) || y.at - x.at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, feed, byId, pathname, router, now]);

  const toUpdates = () => router.push("/inbox?view=updates");
  const unread = foldGrades(rows.filter((r) => r.unread), toUpdates);
  const earlier = foldGrades(rows.filter((r) => !r.unread), toUpdates).slice(0, 10);
  // Same count as Today: missing assignments plus your own tasks that
  // slipped past their day. The bell only sums it up; Today has the list.
  const startOfToday = DateTime.fromMillis(now).setZone(timezone).startOf("day");
  const missing = assignments.filter((a) => isMissingLike(a) && !a.hidden).length + tasks.filter((t) => !t.completed && !!t.dueAt && DateTime.fromISO(t.dueAt).setZone(timezone) < startOfToday).length;
  const dueToday = assignments.filter((a) => a.status === "due_today").length;
  const attention = missing + dueToday;

  function onOpenChange(v: boolean) {
    if (v) {
      openedAt.current = Date.now();
      setNow(Date.now());
    } else if (open && Date.now() - openedAt.current > 1200) {
      // Looked at them: clear the stored ones. Teacher posts clear when opened.
      const ids = notifications.filter((n) => !n.readAt).map((n) => n.id);
      if (ids.length) readStored(ids);
    }
    setOpen(v);
  }

  function markAllRead() {
    readStored();
    for (const r of unread) {
      if (r.storedId || r.storedIds) continue;
      const [, kind, id] = r.key.split(":");
      const item = feed.find((i) => i.kind === kind && i.id === id);
      if (!item) continue;
      if (item.kind === "comment") markTopicRead(`${item.id}:${item.latestId}`);
      else if (item.kind === "message") void fetch(`/api/inbox/${item.id}`, { method: "PATCH" }).then(() => refreshThreads());
      else markTopicRead(item.id);
    }
  }

  function pick(r: Row) {
    if (r.storedId) readStored([r.storedId]);
    if (r.storedIds) readStored(r.storedIds);
    setOpen(false);
    r.open();
  }

  const badge = unread.length;
  const bell = (
    <button onClick={phone ? () => onOpenChange(true) : undefined} aria-label={badge ? `${badge} unread notifications` : "Notifications"} className="grid size-8 place-items-center rounded-full text-foreground-muted max-lg:size-11 max-lg:text-foreground max-lg:[&_svg]:size-[21px] transition-colors hover:bg-overlay-hover hover:text-foreground data-[state=open]:bg-overlay-hover data-[state=open]:text-foreground">
          {/* The badge hangs off the bell's corner, so the bell always shows. */}
          <span className="relative grid place-items-center">
            <Bell className="size-[17px]" weight={badge ? "bold" : undefined} />
            {badge > 0 ? (
              <span className="pointer-events-none absolute -top-[8px] left-[11px] flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-danger px-[4px] text-[10px] font-semibold leading-none text-white t-num shadow-[0_1px_2px_rgba(0,0,0,.18)]">
                <AnimatedNumber value={badge > 9 ? "9+" : badge} />
              </span>
            ) : attention > 0 ? (
              <span className="pointer-events-none absolute -right-[2px] -top-[1px] size-[7px] rounded-full bg-warning shadow-[0_1px_2px_rgba(0,0,0,.18)]" />
            ) : null}
          </span>
        </button>
  );
  const body = (
    <>
        <div className="flex shrink-0 items-center gap-2 px-4 pb-3 pt-4">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">Notifications</h2>
          <span className="flex-1" />
          {unread.length > 0 && (
            <button onClick={markAllRead} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          )}
          <Link href="/settings?tab=notifications" onClick={() => setOpen(false)} aria-label="Notification settings" title="Notification settings" className="flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
            <Settings className="size-4" />
          </Link>
        </div>

        {/* What needs you, in one line. The list itself lives on Today. */}
        {attention > 0 && (
          <Link
            href={missing > 0 ? "/today?tab=missing" : "/today"}
            onClick={() => setOpen(false)}
            className={cn("mx-3 mb-2 flex shrink-0 items-center gap-3 rounded-[14px] px-3.5 py-2.5 transition-[filter] hover:brightness-[0.98]", missing > 0 ? "bg-danger/10" : "bg-accent-soft")}
          >
            <span className={cn("text-[22px] font-semibold leading-none tabular-nums", missing > 0 ? "text-danger" : "text-accent")}>{missing > 0 ? missing : dueToday}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-foreground">{missing > 0 ? "missing" : "due today"}</span>
              {missing > 0 && dueToday > 0 && <span className="block text-[12px] text-foreground-muted">and {dueToday} due today</span>}
            </span>
            <span className={cn("flex items-center gap-1 text-[13px] font-semibold", missing > 0 ? "text-danger" : "text-accent")}>
              {missing > 0 ? "Catch up" : "Open Today"} <ArrowRight className="size-3.5" />
            </span>
          </Link>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[var(--hairline)] px-2 pb-2">
          {rows.length === 0 ? (
            <Empty title="You're all caught up" text="Grades, teacher comments and new work show up here." />
          ) : (
            <>
              {unread.length > 0 ? (
                <Group label="New" count={unread.length} accent>
                  {unread.map((r) => (
                    <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                  ))}
                </Group>
              ) : (
                <p className="mx-2 mt-3 flex items-center gap-2 px-1 text-[13px] font-medium text-foreground-muted">
                  <CheckCircle2 className="size-4 text-success" /> Nothing new since you last looked.
                </p>
              )}
              {earlier.length > 0 && (
                <Group label="Earlier">
                  {earlier.map((r) => (
                    <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                  ))}
                </Group>
              )}
            </>
          )}
        </div>

        <Link href="/inbox" onClick={() => setOpen(false)} className="flex h-11 shrink-0 items-center justify-center gap-1.5 border-t border-[var(--hairline)] text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
          <Inbox className="size-3.5" /> All messages and posts in Inbox
        </Link>
      </>
  );
  // On a phone the list is a bottom sheet: it rises to half the screen,
  // swipe up for the whole list, swipe down to put it away.
  if (phone) {
    return (
      <>
        {bell}
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent showClose={false} detents className="notification-popover flex flex-col overflow-hidden p-0 pt-2">
            <DialogTitle className="sr-only">Notifications</DialogTitle>
            {body}
          </DialogContent>
        </Dialog>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{bell}</PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} className="notification-popover flex max-h-[min(72dvh,640px)] w-[min(24rem,calc(100vw-1rem))] flex-col overflow-hidden p-0">
        {body}
      </PopoverContent>
    </Popover>
  );
}

function Group({ label, count, accent, tone, children }: { label: string; count?: number; accent?: boolean; tone?: string; children: React.ReactNode }) {
  return (
    <section className="mt-2">
      <h3 className="flex items-center gap-2 px-3 pb-1 pt-2 text-[12px] font-semibold" style={{ color: tone ?? (accent ? "var(--accent)" : "var(--foreground-subtle)") }}>
        {accent && <span className="size-1.5 rounded-full bg-accent" />}
        {label}
        {count != null && <span className="text-[12px] font-medium tabular-nums text-foreground-subtle">{count}</span>}
      </h3>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
}

function NotifRow({ row, now, onPick }: { row: Row; now: number; onPick: (r: Row) => void }) {
  const k = KIND[row.kind];
  const Icon = k.icon;
  return (
    <button
      onClick={() => onPick(row)}
      className={cn(
        "group relative flex w-full items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover"
      )}
    >
      <span aria-label={row.unread ? "Unread" : undefined} className={cn("mt-[7px] size-2 shrink-0 rounded-full", row.unread ? "bg-accent" : "bg-transparent")} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cn("min-w-0 flex-1 truncate text-[14px] leading-snug", row.unread ? "font-semibold text-foreground" : "font-medium text-foreground-muted")}>{row.title}</span>
          <span className="shrink-0 text-[12px] tabular-nums text-foreground-subtle">{ago(row.at, now)}</span>
        </span>
        {row.body && <span className={cn("mt-0.5 line-clamp-2 block break-words text-[13px] leading-snug", row.unread ? "text-foreground-muted" : "text-foreground-subtle")}>{row.body}</span>}
        <span className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground-subtle">
          <Icon className="size-3.5 shrink-0" style={{ color: k.tone }} />
          {k.label}
          {row.course && (
            <span className="flex min-w-0 items-center gap-1 font-medium text-foreground-subtle">
              <span aria-hidden>·</span>
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: row.course.color }} />
              <span className="truncate">{row.course.name}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center text-success">
        <CheckCircle2 className="size-6" />
      </span>
      <p className="text-[15px] font-semibold text-foreground">{title}</p>
      <p className="max-w-[16rem] text-[13px] leading-snug text-foreground-muted">{text}</p>
    </div>
  );
}
