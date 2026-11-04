"use client";

import { useState } from "react";
import useSWR from "swr";
import { AlertTriangle, ArrowUp, Bug, CheckCircle2, Clock, Eye, LayoutDashboard, ListChecks, Mail, Send, Smartphone, Sparkles, StickyNote, UserPlus, X } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Initials, Segmented, minutes, pageName, timeAgo } from "@/components/admin/ui";

/*
 * The Watch room: everyone in Docket this minute, everything they've been
 * doing as one feed, and Spectate, which follows one student live (the
 * page they're on, today's trail with time on each page, what they got
 * done and what their Docket looks like). Built only from what Docket
 * already records; task and note titles stay private.
 */

type FloorPerson = { userId: string; name: string; email: string; active: boolean; since: string; trail: string[]; tabs: { path: string; idle: boolean; device: string | null; since: string; lastSeenAt: string }[] };
type FeedKind = "page" | "signup" | "login" | "done" | "submitted" | "task" | "task-done" | "note" | "bug" | "reply" | "sync-error" | "ai";
type FeedItem = { at: string; kind: FeedKind; userId: string; name: string; text: string; path?: string };
type WatchData = { people: FloorPerson[]; feed: FeedItem[]; at: string };
type Spectate = {
  user: { id: string; name: string; email: string; timezone: string; lastActiveAt: string | null; lastPath: string | null; createdAt: string; totalActiveMinutes: number };
  online: boolean;
  tabs: { path: string; idle: boolean; device: string | null; startedAt: string; lastSeenAt: string }[];
  today: { minutes: number; opens: number; ai: number; tasksDone: number; tasksAdded: number; done: { name: string; course: string | null; at: string }[]; submitted: { name: string; course: string | null; at: string }[] };
  trail: { path: string; at: string; device: string | null; seconds: number | null; current: boolean }[];
  docket: { due: { name: string; dueAt: string; status: string | null; course: string | null; color: string | null }[]; missing: number; courses: { name: string; color: string; currentGrade: string | null; currentScore: number | null }[] };
};

const FILTERS = [
  { id: "all", label: "Everything" },
  { id: "work", label: "Work" },
  { id: "pages", label: "Pages" },
  { id: "people", label: "Joins" },
  { id: "problems", label: "Problems" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];
const IN_FILTER: Record<Filter, FeedKind[] | null> = {
  all: null,
  work: ["done", "submitted", "task", "task-done", "note"],
  pages: ["page"],
  people: ["signup", "login"],
  problems: ["bug", "sync-error", "reply"],
};

const KIND: Record<FeedKind, { icon: typeof Eye; tone: string }> = {
  page: { icon: LayoutDashboard, tone: "text-foreground-subtle" },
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
  ai: { icon: Sparkles, tone: "text-accent" },
};

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const dur = (s: number | null) => (s == null ? "" : s < 60 ? `${s}s` : `${Math.round(s / 60)}m`);

export function WatchSection({ openUser }: { openUser: (id: string) => void }) {
  const [hours, setHours] = useState<"1" | "24" | "168">("24");
  const [filter, setFilter] = useState<Filter>("all");
  const [who, setWho] = useState<string | null>(null);
  const [spying, setSpying] = useState<string | null>(null);
  // 15 seconds while you're watching; the global idle pause stops it when you walk away.
  const { data } = useSWR<WatchData>(`/api/admin/watch?hours=${hours}`, fetcher, { refreshInterval: 15_000 });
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

      {/* The floor: everyone here right now, and where they've been this visit. */}
      <Card title="On the floor">
        {!data ? (
          <div className="h-24 animate-pulse rounded-[14px] bg-overlay-hover" />
        ) : people.length === 0 ? (
          <Empty>Nobody has Docket open right now. The feed below shows what happened recently.</Empty>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {people.map((p) => (
              <div key={p.userId} className="flex flex-col gap-2 rounded-[16px] border border-border/70 p-3">
                <div className="flex items-center gap-2.5">
                  <span className="relative">
                    <Initials name={p.name} className="size-9" />
                    <span className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface", p.active ? "bg-success" : "bg-warning")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-foreground">{p.name}</span>
                    <span className="block truncate text-[12px] text-foreground-muted">
                      {p.active ? "On" : "Idle on"} <b className="font-semibold text-foreground">{pageName(p.tabs[0]?.path)}</b> · {timeAgo(p.since).replace(" ago", "")} visit
                    </span>
                  </span>
                  {p.tabs.some((t) => t.device === "mobile") && <Smartphone className="size-3.5 text-foreground-subtle" />}
                </div>
                {p.trail.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-foreground-subtle">
                    {p.trail.slice(-6).map((path, i, a) => (
                      <span key={i} className="flex items-center gap-1">
                        <span className={cn("rounded-full px-1.5 py-0.5", i === a.length - 1 ? "bg-accent-soft font-semibold text-accent" : "bg-overlay-hover")}>{pageName(path)}</span>
                        {i < a.length - 1 && "→"}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-1.5">
                  <button onClick={() => setSpying(p.userId)} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[12px] font-semibold text-accent-foreground">
                    <Eye className="size-3.5" /> Spectate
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
          <div className="h-40 animate-pulse rounded-[14px] bg-overlay-hover" />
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
                      {f.text} {f.path && <b className="font-medium text-foreground">{pageName(f.path)}</b>}
                    </span>
                    <button onClick={() => setSpying(f.userId)} aria-label={`Spectate ${f.name}`} className="opacity-0 transition-opacity group-hover:opacity-100">
                      <Eye className="size-3.5 text-foreground-subtle" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {spying && <SpectatePanel userId={spying} onClose={() => setSpying(null)} openUser={openUser} />}
    </div>
  );
}

/** Follows one student live, refreshing every 5 seconds. */
function SpectatePanel({ userId, onClose, openUser }: { userId: string; onClose: () => void; openUser: (id: string) => void }) {
  const { data } = useSWR<Spectate>(`/api/admin/watch?u=${userId}`, fetcher, { refreshInterval: 5_000 });
  const current = data?.trail.find((t) => t.current) ?? null;
  const pageTime = new Map<string, number>();
  for (const t of data?.trail ?? []) pageTime.set(pageName(t.path), (pageTime.get(pageName(t.path)) ?? 0) + (t.seconds ?? 0));
  const topPages = [...pageTime.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[2px]" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="admin-rail flex h-full w-full max-w-[560px] flex-col overflow-y-auto border-l border-border bg-background p-5 shadow-2xl">
        <header className="mb-4 flex items-center gap-3">
          {data ? <Initials name={data.user.name} className="size-11 text-[14px]" /> : <span className="size-11 animate-pulse rounded-full bg-overlay-hover" />}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[17px] font-semibold text-foreground">
              {data?.user.name ?? "Loading"}
              {data && <Chip tone={data.online ? "good" : "neutral"}>{data.online ? (data.tabs.some((t) => !t.idle) ? "Live" : "Idle") : `Seen ${timeAgo(data.user.lastActiveAt)}`}</Chip>}
            </p>
            <p className="truncate text-[12px] text-foreground-muted">{data?.user.email}</p>
          </div>
          <button onClick={() => openUser(userId)} className="rounded-full bg-overlay-hover px-3 py-1.5 text-[12px] font-semibold text-foreground-muted hover:text-foreground">Full profile</button>
          <button onClick={onClose} aria-label="Stop spectating" className="flex size-8 items-center justify-center rounded-full bg-overlay-hover"><X className="size-4" /></button>
        </header>

        {!data ? (
          <div className="h-64 animate-pulse rounded-[18px] bg-overlay-hover" />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Right now. */}
            <div className="admin-hero relative overflow-hidden rounded-[20px] p-4 text-white">
              <p className="text-[12px] font-semibold text-white/70">{data.online ? "Right now" : "Last seen"}</p>
              <p className="mt-1 text-[24px] font-semibold leading-tight">{pageName(data.online ? (data.tabs[0]?.path ?? data.user.lastPath) : data.user.lastPath)}</p>
              <p className="mt-1 text-[13px] text-white/75">
                {data.online ? `${current ? `for ${dur(current.seconds)}` : ""} · ${data.tabs.length} tab${data.tabs.length === 1 ? "" : "s"} · ${data.tabs.some((t) => t.device === "mobile") ? "on a phone" : "on a computer"}` : timeAgo(data.user.lastActiveAt)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Today", value: minutes(data.today.minutes), sub: `${data.today.opens} visits` },
                { label: "Got done", value: data.today.done.length + data.today.submitted.length + data.today.tasksDone, sub: `${data.today.submitted.length} turned in` },
                { label: "Assistant", value: data.today.ai, sub: "questions today" },
              ].map((s) => (
                <div key={s.label} className="rounded-[14px] border border-border/70 p-3">
                  <p className="text-[11px] font-semibold text-foreground-subtle">{s.label}</p>
                  <p className="text-[22px] font-semibold tabular-nums text-foreground">{s.value}</p>
                  <p className="text-[11px] text-foreground-muted">{s.sub}</p>
                </div>
              ))}
            </div>

            <Card title="Today's trail" action={<span className="text-[11px] text-foreground-subtle">{data.trail.length} pages</span>}>
              {data.trail.length === 0 ? (
                <Empty>No pages opened today.</Empty>
              ) : (
                <ol className="relative flex max-h-[320px] flex-col gap-0.5 overflow-y-auto border-l border-border pl-3">
                  {[...data.trail].reverse().map((t, i) => (
                    <li key={i} className="relative flex items-center gap-2 py-1 text-[13px]">
                      <span className={cn("absolute -left-[17px] size-2 rounded-full", t.current ? "bg-success ring-4 ring-success/20" : "bg-border-strong")} />
                      <span className="w-14 shrink-0 text-[11px] tabular-nums text-foreground-subtle">{clock(t.at)}</span>
                      <span className={cn("min-w-0 flex-1 truncate", t.current ? "font-semibold text-foreground" : "text-foreground-muted")}>{pageName(t.path)}</span>
                      {t.device === "mobile" && <Smartphone className="size-3 text-foreground-subtle" />}
                      <span className="text-[11px] tabular-nums text-foreground-subtle">{t.current ? "now" : dur(t.seconds)}</span>
                    </li>
                  ))}
                </ol>
              )}
              {topPages.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                  {topPages.map(([name, s]) => <Chip key={name}>{name} · {dur(s)}</Chip>)}
                </div>
              )}
            </Card>

            <Card title="What they got done today">
              {data.today.done.length + data.today.submitted.length === 0 && data.today.tasksDone === 0 ? (
                <Empty>Nothing checked off yet today.</Empty>
              ) : (
                <ul className="flex flex-col gap-1.5 text-[13px]">
                  {data.today.submitted.map((a, i) => <li key={`s${i}`} className="flex items-center gap-2"><Send className="size-3.5 text-success" /> Turned in <b className="font-semibold text-foreground">{a.name}</b><span className="text-foreground-subtle">{a.course}</span></li>)}
                  {data.today.done.map((a, i) => <li key={`d${i}`} className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-success" /> Finished <b className="font-semibold text-foreground">{a.name}</b><span className="text-foreground-subtle">{a.course}</span></li>)}
                  {data.today.tasksDone > 0 && <li className="flex items-center gap-2"><ListChecks className="size-3.5 text-success" /> Checked off {data.today.tasksDone} task{data.today.tasksDone === 1 ? "" : "s"}</li>}
                  {data.today.tasksAdded > 0 && <li className="flex items-center gap-2 text-foreground-muted"><ListChecks className="size-3.5" /> Added {data.today.tasksAdded} task{data.today.tasksAdded === 1 ? "" : "s"}</li>}
                </ul>
              )}
            </Card>

            <Card title="What their Docket shows" action={data.docket.missing ? <Chip tone="bad">{data.docket.missing} missing</Chip> : <Chip tone="good">Nothing missing</Chip>}>
              {data.docket.due.length === 0 ? (
                <Empty>Nothing due in the next 7 days.</Empty>
              ) : (
                <ul className="mb-3 flex flex-col gap-1.5">
                  {data.docket.due.map((a, i) => (
                    <li key={i} className="flex items-center gap-2 text-[13px]">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: a.color ?? "var(--accent)" }} />
                      <span className="min-w-0 flex-1 truncate text-foreground">{a.name}</span>
                      {a.status === "submitted" || a.status === "graded" ? <Chip tone="good">in</Chip> : null}
                      <span className="flex shrink-0 items-center gap-1 text-[11px] text-foreground-subtle"><Clock className="size-3" />{new Date(a.dueAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.docket.courses.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
                  {data.docket.courses.map((c) => (
                    <span key={c.name} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] text-foreground-muted">
                      <span className="size-2 rounded-full" style={{ background: c.color }} />
                      <span className="max-w-[160px] truncate">{c.name}</span>
                      {(c.currentGrade || c.currentScore != null) && <b className="font-semibold text-foreground">{c.currentGrade ?? `${Math.round(c.currentScore!)}%`}</b>}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </aside>
    </div>
  );
}
