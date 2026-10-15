"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { AlertTriangle, Bell, CalendarClock, CheckCheck, CheckCircle2, GraduationCap, Inbox, Mail, Megaphone, MessageSquare, MessagesSquare, Plus, Settings, ShieldCheck, Sparkles } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { openAssignment } from "@/lib/open-item";
import { openUi } from "@/lib/ui-bus";
import { isMissingLike } from "@/lib/counts";
import { formatDueDate } from "@/lib/format";
import { feedItemHref, markFeedItemOpened, markTopicRead, useInboxFeed } from "@/lib/inbox-feed";
import { useAssignments, useMyNotifications } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type Kind = "grade" | "comment" | "new" | "due" | "missing" | "excused" | "announcement" | "message" | "discussion" | "docket";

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
  docket: { label: "Docket", icon: Sparkles, tone: "var(--accent)" },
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
  open: () => void;
};

function ago(ms: number, now: number): string {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return DateTime.fromMillis(ms).toFormat("LLL d");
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
  const { items: feed, refreshThreads } = useInboxFeed();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"updates" | "attention">("updates");
  const openedAt = useRef(0);
  // "Now" is taken when the menu opens, so times are stable while you read.
  const [now, setNow] = useState(() => Date.now());

  const byId = useMemo(() => new Map(assignments.map((a) => [a.id, a])), [assignments]);
  const courseOf = (id?: string) => {
    const c = id ? byId.get(id)?.course : null;
    return c ? { name: c.courseCode ?? c.name, color: c.color } : null;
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
      const [tag, a, b] = n.batchId?.split(":") ?? [];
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
      } else if (tag === "dm") kind = "docket";
      out.push({
        key: `n:${n.id}`,
        kind,
        title: stripEmoji(n.title),
        body: n.body,
        at: new Date(n.createdAt).getTime(),
        unread: !n.readAt,
        course: courseOf(assignmentId),
        storedId: n.id,
        open: () => {
          if (assignmentId) openAssignment(assignmentId, commentId);
          else if (tag === "dm") openUi("messages");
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
        course: i.course ? { name: i.course.courseCode ?? i.course.name, color: i.course.color } : null,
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

  const unread = rows.filter((r) => r.unread);
  const earlier = rows.filter((r) => !r.unread).slice(0, 10);
  const missing = assignments.filter((a) => isMissingLike(a) && !a.hidden);
  const dueToday = assignments.filter((a) => a.status === "due_today");
  const soon = assignments.filter((a) => {
    if (a.status !== "upcoming" || !a.dueAt) return false;
    const h = (new Date(a.dueAt).getTime() - now) / 3_600_000;
    return h > 0 && h <= 48;
  });
  const attention = missing.length + dueToday.length;

  function onOpenChange(v: boolean) {
    if (v) {
      openedAt.current = Date.now();
      setNow(Date.now());
      setTab("updates");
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
      if (r.storedId) continue;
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
    setOpen(false);
    r.open();
  }

  const badge = unread.length;
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button aria-label={badge ? `${badge} unread notifications` : "Notifications"} className="relative flex size-9 items-center justify-center rounded-[var(--radius-md)] text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground data-[state=open]:bg-overlay-hover data-[state=open]:text-foreground">
          <Bell className="size-4" weight={badge ? "bold" : undefined} />
          {badge > 0 ? (
            <span className="absolute right-0.5 top-0.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9.5px] font-bold leading-none text-white shadow-[0_0_0_2px_var(--surface)]">
              <AnimatedNumber value={badge > 9 ? "9+" : badge} />
            </span>
          ) : attention > 0 ? (
            <span className="absolute right-2 top-2 size-2 rounded-full bg-warning shadow-[0_0_0_2px_var(--surface)]" />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} className="notification-popover flex max-h-[min(72dvh,680px)] w-[min(26rem,calc(100vw-1rem))] flex-col overflow-hidden p-0">
        <div className="shrink-0 px-4 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">Notifications</h2>
            {unread.length > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold tabular-nums text-accent-foreground">{unread.length} new</span>}
            <span className="flex-1" />
            {unread.length > 0 && (
              <button onClick={markAllRead} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft">
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
            <Link href="/settings?tab=notifications" onClick={() => setOpen(false)} aria-label="Notification settings" title="Notification settings" className="flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground">
              <Settings className="size-4" />
            </Link>
          </div>
          <SlidingSegment
            fill
            size="sm"
            className="mt-3"
            value={tab}
            onChange={setTab}
            options={[
              {
                value: "updates",
                label: (
                  <span className="flex items-center gap-1.5">
                    Updates
                    {unread.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10.5px] font-bold tabular-nums text-accent-foreground">{unread.length}</span>}
                  </span>
                ),
              },
              {
                value: "attention",
                label: (
                  <span className="flex items-center gap-1.5">
                    Needs you
                    {attention > 0 && <span className="rounded-full bg-danger px-1.5 text-[10.5px] font-bold tabular-nums text-white">{attention}</span>}
                  </span>
                ),
              },
            ]}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-2 pb-2 pt-1">
          {tab === "updates" ? (
            rows.length === 0 ? (
              <Empty title="You're all caught up" text="Grades, teacher comments and new work will show up here." />
            ) : (
              <>
                {unread.length > 0 && (
                  <Group label="New" count={unread.length} accent>
                    {unread.map((r) => (
                      <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                    ))}
                  </Group>
                )}
                {unread.length === 0 && <p className="mx-2 mt-3 flex items-center gap-2 rounded-2xl bg-success-soft px-3 py-2.5 text-[13px] font-medium text-success"><CheckCircle2 className="size-4" /> Nothing new. You&apos;re all caught up.</p>}
                {earlier.length > 0 && (
                  <Group label="Earlier">
                    {earlier.map((r) => (
                      <NotifRow key={r.key} row={r} now={now} onPick={pick} />
                    ))}
                  </Group>
                )}
              </>
            )
          ) : attention === 0 && soon.length === 0 ? (
            <Empty title="Nothing needs you" text="No missing work and nothing due today." />
          ) : (
            <>
              {missing.length > 0 && (
                <Group label="Missing" count={missing.length} tone="var(--danger)">
                  {missing.slice(0, 6).map((a) => (
                    <WorkRow key={a.id} name={a.name} course={a.course.courseCode ?? a.course.name} color={a.course.color} meta={a.dueAt ? `Was due ${formatDueDate(a.dueAt, timezone)}` : "Missing"} danger onClick={() => { setOpen(false); openAssignment(a.id); }} />
                  ))}
                  {missing.length > 6 && (
                    <Link href="/missing" onClick={() => setOpen(false)} className="mx-2 block rounded-xl px-3 py-2 text-[12.5px] font-semibold text-accent hover:bg-accent-soft">
                      See all {missing.length} missing
                    </Link>
                  )}
                </Group>
              )}
              {dueToday.length > 0 && (
                <Group label="Due today" count={dueToday.length} tone="var(--accent)">
                  {dueToday.slice(0, 6).map((a) => (
                    <WorkRow key={a.id} name={a.name} course={a.course.courseCode ?? a.course.name} color={a.course.color} meta={a.dueAt ? formatDueDate(a.dueAt, timezone) : "Today"} onClick={() => { setOpen(false); openAssignment(a.id); }} />
                  ))}
                </Group>
              )}
              {soon.length > 0 && (
                <Group label="Next 48 hours" count={soon.length}>
                  {soon.slice(0, 6).map((a) => (
                    <WorkRow key={a.id} name={a.name} course={a.course.courseCode ?? a.course.name} color={a.course.color} meta={formatDueDate(a.dueAt, timezone)} onClick={() => { setOpen(false); openAssignment(a.id); }} />
                  ))}
                </Group>
              )}
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2.5">
          <span className="text-[12px] text-foreground-subtle">{tab === "updates" ? "Messages and posts live in your Inbox" : "Open any row to see it"}</span>
          <Link href="/inbox" onClick={() => setOpen(false)} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft">
            <Inbox className="size-3.5" /> Open Inbox
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Group({ label, count, accent, tone, children }: { label: string; count?: number; accent?: boolean; tone?: string; children: React.ReactNode }) {
  return (
    <section className="mt-2">
      <h3 className="flex items-center gap-2 px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: tone ?? (accent ? "var(--accent)" : "var(--foreground-subtle)") }}>
        {accent && <span className="size-1.5 rounded-full bg-accent" />}
        {label}
        {count != null && <span className="rounded-full bg-overlay-hover px-1.5 text-[10.5px] tabular-nums text-foreground-muted">{count}</span>}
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
        "group relative flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors",
        row.unread ? "bg-accent-soft/70 hover:bg-accent-soft" : "hover:bg-overlay-hover"
      )}
    >
      <span
        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-[13px]"
        style={row.unread ? { background: k.tone, color: "#fff" } : { background: `color-mix(in srgb, ${k.tone} 14%, transparent)`, color: k.tone }}
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cn("min-w-0 flex-1 truncate text-[13.5px] leading-snug", row.unread ? "font-semibold text-foreground" : "font-medium text-foreground-muted")}>{row.title}</span>
          <span className="shrink-0 text-[11.5px] tabular-nums text-foreground-subtle">{ago(row.at, now)}</span>
        </span>
        {row.body && <span className={cn("mt-0.5 line-clamp-2 block break-words text-[12.5px] leading-snug", row.unread ? "text-foreground-muted" : "text-foreground-subtle")}>{row.body}</span>}
        <span className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: k.tone }}>
          {k.label}
          {row.course && (
            <span className="flex min-w-0 items-center gap-1 font-medium text-foreground-subtle">
              <span aria-hidden>·</span>
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: row.course.color }} />
              <span className="truncate">{row.course.name}</span>
            </span>
          )}
          {row.unread && (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-accent">
              New
              <span aria-label="Unread" className="size-2.5 rounded-full bg-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_22%,transparent)]" />
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

function WorkRow({ name, course, color, meta, danger, onClick }: { name: string; course: string; color: string; meta: string; danger?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover">
      <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-foreground">{name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[12px]">
          <span className="shrink-0 text-foreground-subtle">{course}</span>
          <span aria-hidden className="text-foreground-subtle">·</span>
          <span className={cn("truncate font-semibold tabular-nums", danger ? "text-danger" : "text-foreground-muted")}>{meta}</span>
        </span>
      </span>
    </button>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
        <CheckCircle2 className="size-6" />
      </span>
      <p className="text-[15px] font-semibold text-foreground">{title}</p>
      <p className="max-w-[16rem] text-[13px] leading-snug text-foreground-muted">{text}</p>
    </div>
  );
}
