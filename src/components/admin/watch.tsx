"use client";

import { useState } from "react";
import useSWR from "swr";
import { AlertTriangle, ArrowUp, Bug, CheckCircle2, Eye, ListChecks, Mail, Send, Smartphone, StickyNote, UserPlus, X } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Initials, Segmented, minutes, timeAgo } from "@/components/admin/ui";

/*
 * The Watch room: who's in Docket this minute (by name), a feed of what's
 * been happening, and one student's day in numbers. Privacy line (Nov 11):
 * no grades, no assignment or class names, no task or note titles, and no
 * page-by-page trail. See the comment in /api/admin/watch.
 */

type FloorPerson = { userId: string; name: string; email: string; active: boolean; mobile: boolean; tabs: number; since: string };
type FeedKind = "signup" | "login" | "done" | "submitted" | "task" | "task-done" | "note" | "bug" | "reply" | "sync-error";
type FeedItem = { at: string; kind: FeedKind; userId: string; name: string; text: string };
type WatchData = { people: FloorPerson[]; feed: FeedItem[]; at: string };
type Today = {
  user: { id: string; name: string; email: string; lastActiveAt: string | null; createdAt: string; totalActiveMinutes: number };
  online: boolean;
  active: boolean;
  mobile: boolean;
  tabs: number;
  today: { minutes: number; opens: number; ai: number; done: number; submitted: number; tasksDone: number; tasksAdded: number };
};

const FILTERS = [
  { id: "all", label: "Everything" },
  { id: "work", label: "Work" },
  { id: "people", label: "Joins" },
  { id: "problems", label: "Problems" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];
const IN_FILTER: Record<Filter, FeedKind[] | null> = {
  all: null,
  work: ["done", "submitted", "task", "task-done", "note"],
  people: ["signup", "login"],
  problems: ["bug", "sync-error", "reply"],
};

const KIND: Record<FeedKind, { icon: typeof Eye; tone: string }> = {
  signup: { icon: UserPlus, tone: "text-accent" },
  login: { icon: ArrowUp, tone: "text-foreground-muted" },
  done: { icon: CheckCircle2, tone: "text-success" },
  submitted: { icon: Send, tone: "text-success" },
  task: { icon: ListChecks, tone: "text-foreground-muted" },
  "task-done": { icon: CheckCircle2, tone: "text-success" },
  note: { icon: StickyNote, tone: "text-foreground-muted" },
  bug: { icon: Bug, tone: "text-danger" },
  reply: { icon: Mail, tone: "text-accent" },
  "sync-error": { icon: AlertTriangle, tone: "text-warning" },
};

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export function WatchSection({ openUser }: { openUser: (id: string) => void }) {
  const [hours, setHours] = useState<"1" | "24" | "168">("24");
  const [filter, setFilter] = useState<Filter>("all");
  const [who, setWho] = useState<string | null>(null);
  const [spying, setSpying] = useState<string | null>(null);
  // 15 seconds while you're watching; the global idle pause stops it when you walk away.
  const { data } = useSWR<WatchData>(`/api/admin/watch?hours=${hours}`, fetcher, { refreshInterval: 120_000 });
  const feed = (data?.feed ?? []).filter((f) => (IN_FILTER[filter] ? IN_FILTER[filter]!.includes(f.kind) : true) && (!who || f.userId === who));
  const people = data?.people ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
        <span className="relative flex size-2.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
          <span className="relative size-2.5 rounded-full bg-success" />
        </span>
        Live · {people.filter((p) => p.active).length} active, {people.filter((p) => !p.active).length} idle · updates every 15 seconds
      </div>

      {/* The floor: who's here right now. Names and presence only, never which page. */}
      <Card title="On the floor">
        {!data ? (
          <div className="h-24 lg-skeleton rounded-[14px] bg-overlay-hover" />
        ) : people.length === 0 ? (
          <Empty>Nobody has Docket open right now. The feed below shows what happened recently.</Empty>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {people.map((p) => (
              <div key={p.userId} className="flex flex-col gap-2 rounded-[16px] border border-[var(--admin-line)] p-3">
                <div className="flex items-center gap-2.5">
                  <span className="relative">
                    <Initials name={p.name} className="size-9" />
                    <span className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface", p.active ? "bg-success" : "bg-warning")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-foreground">{p.name}</span>
                    <span className="block truncate text-[12px] text-foreground-muted">
                      {p.active ? "Active" : "Idle"} · here {timeAgo(p.since).replace(" ago", "")}
                    </span>
                  </span>
                  {p.mobile && <Smartphone className="size-3.5 text-foreground-subtle" />}
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => setSpying(p.userId)} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[12px] font-semibold text-accent-foreground">
                    <Eye className="size-3.5" /> Today
                  </button>
                  <button onClick={() => openUser(p.userId)} className="rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold text-foreground-muted hover:text-foreground">Profile</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Everything, as it happened. */}
      <Card
        title={who ? `Everything ${feed[0]?.name ?? data?.feed.find((f) => f.userId === who)?.name ?? ""} did` : "Everything happening"}
        action={<Segmented value={hours} onChange={setHours} options={[{ id: "1", label: "Hour" }, { id: "24", label: "Day" }, { id: "168", label: "Week" }]} />}
      >
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", filter === f.id ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
              {f.label}
            </button>
          ))}
          {who && (
            <button onClick={() => setWho(null)} className="ml-auto flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
              Everyone <X className="size-3" />
            </button>
          )}
        </div>
        {!data ? (
          <div className="h-40 lg-skeleton rounded-[14px] bg-overlay-hover" />
        ) : feed.length === 0 ? (
          <Empty>Nothing in this window yet.</Empty>
        ) : (
          <ol className="flex max-h-[640px] flex-col overflow-y-auto">
            {feed.slice(0, 200).map((f, i) => {
              const K = KIND[f.kind];
              const newDay = i > 0 && new Date(feed[i - 1].at).toDateString() !== new Date(f.at).toDateString();
              return (
                <li key={`${f.at}-${f.userId}-${i}`}>
                  {newDay && <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle">{new Date(f.at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</p>}
                  <div className="group flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 hover:bg-overlay-hover">
                    <span className="w-14 shrink-0 text-right text-[11px] tabular-nums text-foreground-subtle">{clock(f.at)}</span>
                    <K.icon className={cn("size-3.5 shrink-0", K.tone)} />
                    <button onClick={() => setWho(f.userId)} className="shrink-0 text-[13px] font-semibold text-foreground hover:underline">{f.name}</button>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-foreground-muted">
                      {f.text}
                    </span>
                    <button onClick={() => setSpying(f.userId)} aria-label={`${f.name}'s day`} className="opacity-0 transition-opacity group-hover:opacity-100">
                      <Eye className="size-3.5 text-foreground-subtle" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {spying && <TodayPanel userId={spying} onClose={() => setSpying(null)} openUser={openUser} />}
    </div>
  );
}

/** One student's day in numbers. No pages, assignments or grades. */
function TodayPanel({ userId, onClose, openUser }: { userId: string; onClose: () => void; openUser: (id: string) => void }) {
  const { data } = useSWR<Today>(`/api/admin/watch?u=${userId}`, fetcher, { refreshInterval: 120_000 });
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[2px]" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="admin-rail flex h-full w-full max-w-[480px] flex-col overflow-y-auto border-l border-[var(--admin-line)] bg-background p-5 shadow-2xl">
        <header className="mb-4 flex items-center gap-3">
          {data ? <Initials name={data.user.name} className="size-11 text-[14px]" /> : <span className="size-11 lg-skeleton rounded-full bg-overlay-hover" />}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[17px] font-semibold text-foreground">
              {data?.user.name ?? "Loading"}
              {data && <Chip tone={data.online ? "good" : "neutral"}>{data.online ? (data.active ? "Here now" : "Idle") : `Seen ${timeAgo(data.user.lastActiveAt)}`}</Chip>}
            </p>
            <p className="truncate text-[12px] text-foreground-muted">{data?.user.email}</p>
          </div>
          <button onClick={() => openUser(userId)} className="rounded-full bg-overlay-hover px-3 py-1.5 text-[12px] font-semibold text-foreground-muted hover:text-foreground">Profile</button>
          <button onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-full bg-overlay-hover"><X className="size-4" /></button>
        </header>
        {!data ? (
          <div className="h-48 lg-skeleton rounded-[18px] bg-overlay-hover" />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Today", value: minutes(data.today.minutes), sub: `${data.today.opens} visits${data.online ? (data.mobile ? " · on a phone" : " · on a computer") : ""}` },
                { label: "Got done", value: data.today.done + data.today.submitted + data.today.tasksDone, sub: `${data.today.submitted} turned in` },
                { label: "Assistant", value: data.today.ai, sub: "questions today" },
              ].map((s) => (
                <div key={s.label} className="rounded-[14px] border border-[var(--admin-line)] p-3">
                  <p className="text-[11px] font-semibold text-foreground-subtle">{s.label}</p>
                  <p className="text-[22px] font-semibold tabular-nums text-foreground">{s.value}</p>
                  <p className="text-[11px] text-foreground-muted">{s.sub}</p>
                </div>
              ))}
            </div>
            <Card title="Today">
              <ul className="flex flex-col gap-1.5 text-[13px] text-foreground-muted">
                <li className="flex items-center gap-2"><Send className="size-3.5 text-success" /> Turned in {data.today.submitted} assignment{data.today.submitted === 1 ? "" : "s"}</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-success" /> Marked {data.today.done} assignment{data.today.done === 1 ? "" : "s"} done</li>
                <li className="flex items-center gap-2"><ListChecks className="size-3.5 text-success" /> Checked off {data.today.tasksDone} task{data.today.tasksDone === 1 ? "" : "s"}, added {data.today.tasksAdded}</li>
              </ul>
              <p className="mt-3 text-[11px] text-foreground-subtle">Counts only. Grades, assignment names and which pages they open aren&apos;t shown, on purpose.</p>
            </Card>
          </div>
        )}
      </aside>
    </div>
  );
}
