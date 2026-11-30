"use client";

import { useMemo, useState, type ReactNode } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowDown, ArrowUp, Bug, Check, ChevronRight, Eye, EyeOff, KeyRound, Lightbulb, Megaphone, MessagesSquare, RotateCcw, SlidersHorizontal, Users, Zap } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { Bars, Card, Chip, Empty, Initials, Sparkline, pageName, timeAgo } from "@/components/admin/ui";
import { useAnalytics, useOverview, usePrefs } from "@/components/admin/data";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DEFAULT_PREFS, HOME_WIDGETS, type AdminPrefs, type HomeWidgetId } from "@/lib/admin-prefs";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SPRING } from "@/lib/motion";

type Go = (section: string) => void;
type Open = (id: string) => void;

/** How wide each widget sits on the 12-column desktop grid. */
const SPAN: Record<HomeWidgetId, string> = {
  pulse: "lg:col-span-12",
  attention: "lg:col-span-7",
  live: "lg:col-span-5",
  activity: "lg:col-span-8",
  engagement: "lg:col-span-4",
  timeline: "lg:col-span-7",
  comms: "lg:col-span-5",
  growth: "lg:col-span-6",
  setup: "lg:col-span-6",
  pages: "lg:col-span-6",
};

/**
 * Home. A one-line briefing, then widgets the admin arranges: what needs
 * them first, the pulse, the trend, and what's happening. Customize lets
 * them hide, show and reorder widgets; the layout is saved to their
 * account so the phone and the laptop match.
 */
export function OverviewSection({ openUser, go, onBulk }: { openUser: Open; go: Go; onBulk: (kind: "message" | "broadcast", ids: string[]) => void }) {
  const { data: me } = useMe();
  const { data } = useAnalytics();
  const { data: ov } = useOverview();
  const { prefs, save } = usePrefs();
  const [editing, setEditing] = useState(false);

  const visible = prefs.home.order.filter((id) => !prefs.home.hidden.includes(id));
  const hidden = prefs.home.order.filter((id) => prefs.home.hidden.includes(id));
  const setHome = (home: AdminPrefs["home"]) => void save({ ...prefs, home });
  const move = (id: HomeWidgetId, dir: -1 | 1) => {
    const order = [...visible];
    const i = order.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setHome({ order: [...order, ...hidden], hidden: prefs.home.hidden });
  };
  const toggle = (id: HomeWidgetId) => setHome({ order: prefs.home.order, hidden: prefs.home.hidden.includes(id) ? prefs.home.hidden.filter((x) => x !== id) : [...prefs.home.hidden, id] });

  const k = data?.kpis;
  const att = ov?.attention;
  const needs = (att?.syncErrors.length ?? 0) + (att?.expiring.length ?? 0) + (att?.openBugs ? 1 : 0) + (att?.unreadReplies ? 1 : 0);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = me?.user?.name?.split(" ")[0];

  const widget = (id: HomeWidgetId): ReactNode => {
    switch (id) {
      case "attention":
        return <Attention go={go} openUser={openUser} />;
      case "pulse":
        return <PulseRow />;
      case "activity":
        return <Activity trend={prefs.trend} setTrend={(trend) => void save({ ...prefs, trend })} />;
      case "live":
        return <LiveNow go={go} openUser={openUser} />;
      case "timeline":
        return <Timeline go={go} openUser={openUser} />;
      case "engagement":
        return <Engagement go={go} openUser={openUser} />;
      case "comms":
        return <Comms go={go} />;
      case "growth":
        return <GrowthPeek go={go} />;
      case "setup":
        return <Setup />;
      case "pages":
        return <Pages />;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Briefing
        hello={`${hello}${first ? `, ${first}` : ""}.`}
        summary={k ? `${k.dau} ${k.dau === 1 ? "student" : "students"} in Docket today and ${k.wau} this week.${ov ? (needs ? ` ${needs} ${needs === 1 ? "thing needs" : "things need"} you.` : " Nothing needs you.") : ""}` : ""}
        editing={editing}
        onEdit={() => setEditing((e) => !e)}
        go={go}
        onBulk={onBulk}
      />

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING.default} className="overflow-hidden">
            <div className="admin-card flex flex-wrap items-center gap-2 rounded-[18px] p-3">
              <p className="mr-auto px-1 text-[13px] text-foreground-muted">Hide widgets you don&apos;t need and move the rest. {hidden.length ? "Tap one below to bring it back." : ""}</p>
              {hidden.map((id) => (
                <button key={id} onClick={() => toggle(id)} className="flex h-8 items-center gap-1.5 rounded-full bg-overlay-hover px-3 text-[13px] font-medium text-foreground">
                  <Eye className="size-3.5" /> {HOME_WIDGETS.find((w) => w.id === id)!.label}
                </button>
              ))}
              <button onClick={() => setHome(DEFAULT_PREFS.home)} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover">
                <RotateCcw className="size-3.5" /> Reset
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-4 lg:grid-flow-row-dense lg:grid-cols-12">
        {visible.map((id, i) => (
          <motion.div key={id} layout={editing ? "position" : false} transition={SPRING.default} className={cn("relative min-w-0", SPAN[id], editing && "admin-editing rounded-[22px]")}>
            {editing && (
              <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full bg-[var(--ag-control)] p-0.5 shadow-[var(--lg-shadow-1)]">
                <IconBtn label="Move up" onClick={() => move(id, -1)} disabled={i === 0}>
                  <ArrowUp className="size-3.5" />
                </IconBtn>
                <IconBtn label="Move down" onClick={() => move(id, 1)} disabled={i === visible.length - 1}>
                  <ArrowDown className="size-3.5" />
                </IconBtn>
                <IconBtn label="Hide" onClick={() => toggle(id)}>
                  <EyeOff className="size-3.5" />
                </IconBtn>
              </div>
            )}
            <div className={cn(editing && "pointer-events-none select-none")}>{widget(id)}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Briefing ---------- */

type Insight = { id: string; tone: "good" | "warn" | "info"; text: ReactNode; action?: { label: string; run: () => void } };

/** The top of Home: a greeting, what changed this week in plain words, and
 * what to do about it. Every line is computed from data Home already has. */
function Briefing({ hello, summary, editing, onEdit, go, onBulk }: { hello: string; summary: string; editing: boolean; onEdit: () => void; go: Go; onBulk: (kind: "message" | "broadcast", ids: string[]) => void }) {
  const { data } = useAnalytics();
  const [now] = useState(() => Date.now());
  const insights = useMemo<Insight[]>(() => {
    if (!data) return [];
    const out: Insight[] = [];
    const DAY = 86400_000;
    const t = trendOf(data.daily, "activeUsers");
    if (t != null && Math.abs(t) >= 10) out.push({ id: "trend", tone: t > 0 ? "good" : "warn", text: <>Active students are <b>{t > 0 ? "up" : "down"} {Math.abs(t)}%</b> on the week before.</>, action: { label: "See activity", run: () => go("analytics") } });
    const fresh = data.users.filter((u) => now - Date.parse(u.createdAt) < 7 * DAY);
    const unhooked = fresh.filter((u) => !u.canvas);
    if (unhooked.length) out.push({ id: "canvas", tone: "info", text: <><b>{unhooked.length} of {fresh.length}</b> new {fresh.length === 1 ? "student hasn't" : "students haven't"} connected Canvas yet.</>, action: { label: "Nudge them", run: () => onBulk("broadcast", unhooked.map((u) => u.id)) } });
    const quiet = data.users.filter((u) => u.isActive && u.totalOpens > 2 && u.lastSeen && now - Date.parse(u.lastSeen) >= 7 * DAY && now - Date.parse(u.lastSeen) < 21 * DAY);
    if (quiet.length) out.push({ id: "quiet", tone: "warn", text: <><b>{quiet.length} regular {quiet.length === 1 ? "student" : "students"}</b> went quiet in the last two weeks.</>, action: { label: "Win them back", run: () => onBulk("broadcast", quiet.map((u) => u.id)) } });
    const streaks = data.users.filter((u) => u.streak >= 7).length;
    if (streaks) out.push({ id: "streaks", tone: "good", text: <><b>{streaks} {streaks === 1 ? "student is" : "students are"}</b> on a streak of a week or more.</>, action: { label: "Rewards", run: () => go("rewards") } });
    return out.slice(0, 3);
  }, [data, now, go, onBulk]);

  const actions = [
    { label: "Compose", icon: <Megaphone className="size-3.5" />, run: () => go("broadcasts") },
    { label: "Message a student", icon: <MessagesSquare className="size-3.5" />, run: () => go("messages") },
    { label: "Find a student", icon: <Users className="size-3.5" />, run: () => go("users") },
    { label: "Templates", icon: <Lightbulb className="size-3.5" />, run: () => go("templates") },
    { label: "Gems boost", icon: <Zap className="size-3.5" />, run: () => go("growth") },
  ];
  const dot = { good: "bg-success", warn: "bg-warning", info: "bg-accent" };

  return (
    <section className="admin-card overflow-hidden rounded-[26px] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="t-footnote">{new Date(now).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="t-title2 mt-0.5 text-foreground">{hello}</h2>
          <p className="t-callout mt-0.5 text-foreground-muted">{summary || "\u00a0"}</p>
        </div>
        <button onClick={onEdit} aria-pressed={editing} className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold", editing ? "admin-primary" : "admin-field text-foreground")}>
          {editing ? <Check className="size-4" /> : <SlidersHorizontal className="size-4" />}
          <span className="hidden sm:inline">{editing ? "Done" : "Customize"}</span>
        </button>
      </div>

      {insights.length > 0 && (
        <ul className="mt-4 flex flex-col divide-y divide-[var(--admin-line)] rounded-[16px] bg-[var(--ag-well)] px-3.5">
          {insights.map((i) => (
            <li key={i.id} className="flex min-h-12 items-center gap-3 py-2 text-[14px] text-foreground [&_b]:font-semibold">
              <span className={cn("size-2 shrink-0 rounded-full", dot[i.tone])} />
              <span className="min-w-0 flex-1 leading-snug">{i.text}</span>
              {i.action && (
                <button onClick={i.action.run} className="shrink-0 text-[13px] font-semibold text-accent">
                  {i.action.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
        {actions.map((a) => (
          <button key={a.label} onClick={a.run} className="admin-field flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
            {a.icon} {a.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} disabled={disabled} className="grid size-8 place-items-center rounded-full text-foreground hover:bg-overlay-hover disabled:opacity-30">
      {children}
    </button>
  );
}

const Link_ = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button onClick={onClick} className="flex items-center gap-0.5 text-[13px] font-semibold text-accent">
    {children} <ChevronRight className="size-3.5" />
  </button>
);
const Loading = ({ h = "h-28" }: { h?: string }) => <div className={cn("lg-skeleton rounded-[14px]", h)} />;

/* ---------- Needs you ---------- */

function Attention({ go, openUser }: { go: Go; openUser: Open }) {
  const { data: ov } = useOverview();
  const att = ov?.attention;
  const rows: { key: string; icon: ReactNode; tone: "bad" | "warn" | "accent"; text: ReactNode; run: () => void }[] = [];
  if (att?.unreadReplies) rows.push({ key: "r", icon: <MessagesSquare className="size-4" />, tone: "accent", text: `${att.unreadReplies} ${att.unreadReplies === 1 ? "student replied" : "students replied"} to you`, run: () => go("messages") });
  if (att?.openBugs) rows.push({ key: "b", icon: <Bug className="size-4" />, tone: "warn", text: `${att.openBugs} open feedback ${att.openBugs === 1 ? "report" : "reports"}`, run: () => go("feedback") });
  for (const e of att?.syncErrors ?? [])
    rows.push({ key: `s${e.userId}`, icon: <AlertTriangle className="size-4" />, tone: "bad", text: <><b className="font-semibold">{e.name}</b>&apos;s Canvas sync is failing</>, run: () => openUser(e.userId) });
  for (const e of att?.expiring ?? [])
    rows.push({ key: `e${e.userId}`, icon: <KeyRound className="size-4" />, tone: "warn", text: <><b className="font-semibold">{e.name}</b>&apos;s Canvas token {new Date(e.at) < new Date() ? "expired" : `expires ${DateTime.fromISO(String(e.at)).toRelative()}`}</>, run: () => openUser(e.userId) });
  return (
    <Card title="Needs you" action={rows.length > 0 ? <Chip tone="bad">{rows.length}</Chip> : undefined} className="h-full">
      {!att ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>All clear. No replies waiting, no open feedback and every Canvas sync is healthy.</Empty>
      ) : (
        <ul className="-mx-2 flex max-h-[268px] flex-col overflow-y-auto">
          {rows.map((r) => (
            <li key={r.key}>
              <button onClick={r.run} className="admin-row flex min-h-11 w-full items-center gap-3 rounded-[12px] px-2 text-left text-[14px] text-foreground">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", r.tone === "bad" ? "bg-danger/10 text-danger" : r.tone === "warn" ? "bg-warning/12 text-warning" : "bg-accent-soft text-accent")}>{r.icon}</span>
                <span className="min-w-0 flex-1 truncate">{r.text}</span>
                <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ---------- Pulse ---------- */

function trendOf(daily: { activeUsers: number; opens: number; minutes: number; signups: number }[], key: "activeUsers" | "opens" | "minutes" | "signups") {
  // Leave today out: it's only partly over, so including it made every
  // number look like it was falling.
  const recent = daily.slice(-8, -1).reduce((a, d) => a + d[key], 0);
  const before = daily.slice(-15, -8).reduce((a, d) => a + d[key], 0);
  return before ? Math.round(((recent - before) / before) * 100) : null;
}

function PulseRow() {
  const { data } = useAnalytics();
  if (!data) return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Loading key={i} h="h-[118px]" />)}</div>;
  const k = data.kpis;
  const d = data.daily;
  const hours = k.minutes7 >= 120 ? `${Math.round(k.minutes7 / 60)}h` : `${k.minutes7}m`;
  const tiles = [
    { label: "Active today", value: k.dau, sub: `${k.stickiness}% of monthly come daily`, spark: d.map((x) => x.activeUsers), trend: trendOf(d, "activeUsers") },
    { label: "This week", value: k.wau, sub: `${k.mau} this month`, spark: d.map((x) => x.opens), trend: trendOf(d, "opens") },
    { label: "New students", value: k.newUsers7, sub: `${k.newUsers30} in 30 days`, spark: d.map((x) => x.signups), trend: trendOf(d, "signups") },
    { label: "Time in Docket", value: hours, sub: `${k.avgMinutesPerActiveUser7} min per active student`, spark: d.map((x) => x.minutes), trend: trendOf(d, "minutes") },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="admin-card flex min-w-0 flex-col rounded-[20px] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[13px] font-medium text-foreground-muted">{t.label}</span>
            {t.trend != null && t.trend !== 0 && Math.abs(t.trend) < 1000 && (
              <span title="Last 7 full days compared with the 7 before" className={cn("t-num shrink-0 text-[12px] font-semibold", t.trend > 0 ? "text-success" : "text-danger")}>
                {t.trend > 0 ? "+" : "−"}
                {Math.abs(t.trend)}%
              </span>
            )}
          </div>
          <span className="t-num mt-1 text-[30px] font-semibold leading-none tracking-tight text-foreground">{t.value}</span>
          <span className="mt-1.5 truncate text-[12px] text-foreground-muted">{t.sub}</span>
          <Sparkline values={t.spark} className="mt-2" />
        </div>
      ))}
    </div>
  );
}

/* ---------- Activity trend ---------- */

const TRENDS = [
  { id: "activeUsers", label: "Students" },
  { id: "opens", label: "Opens" },
  { id: "minutes", label: "Minutes" },
  { id: "signups", label: "Signups" },
] as const;

function Activity({ trend, setTrend }: { trend: AdminPrefs["trend"]; setTrend: (t: AdminPrefs["trend"]) => void }) {
  const { data } = useAnalytics();
  return (
    <Card title="Last 30 days" action={<SegmentedControl size="sm" value={trend} onChange={(v: string) => setTrend(v as AdminPrefs["trend"])} options={TRENDS.map((t) => ({ value: t.id, label: t.label }))} />} className="h-full">
      {!data ? (
        <Loading h="h-[210px]" />
      ) : (
        <>
          <Bars values={data.daily.map((d) => d[trend])} labels={data.daily.map((d) => DateTime.fromISO(d.day).toFormat("LLL d"))} height={150} />
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--admin-line)] pt-4">
            {[
              ["after a day", data.kpis.d1],
              ["after a week", data.kpis.d7],
              ["after a month", data.kpis.d30],
            ].map(([label, v]) => (
              <div key={label as string}>
                <p className="t-num text-[20px] font-semibold text-foreground">{v == null ? "–" : `${v}%`}</p>
                <p className="text-[12px] text-foreground-muted">still here {label}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------- Live now ---------- */

function LiveNow({ go, openUser }: { go: Go; openUser: Open }) {
  const { data } = useAnalytics();
  const people = useMemo(() => (data?.live.list ?? []).filter((t, i, all) => all.findIndex((x) => x.email === t.email) === i), [data]);
  return (
    <Card title="Happening now" action={<Link_ onClick={() => go("watch")}>Live</Link_>} className="h-full">
      {!data ? (
        <Loading />
      ) : people.length === 0 ? (
        <Empty>Nobody&apos;s in Docket right now.</Empty>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {people.slice(0, 6).map((t) => (
            <li key={t.tabId}>
              <button onClick={() => { const u = data.users.find((x) => x.email === t.email); if (u) openUser(u.id); }} className="admin-row flex min-h-11 w-full items-center gap-3 rounded-[12px] px-2 text-left">
                <span className="relative">
                  <Initials name={t.name} className="size-8" />
                  <span className={cn("absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface", t.idle ? "bg-warning" : "bg-success")} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-foreground">{t.name}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{t.idle ? "Idle" : "Active"}{t.device ? ` on ${t.device}` : ""} · {timeAgo(t.since).replace(" ago", "")}</span>
                </span>
              </button>
            </li>
          ))}
          {people.length > 6 && <li className="px-2 pt-1 text-[12px] text-foreground-muted">and {people.length - 6} more</li>}
        </ul>
      )}
    </Card>
  );
}

/* ---------- Today's events ---------- */

type Feed = { feed: { at: string; kind: string; userId: string; name: string; text: string }[] };
const KIND_LABEL: Record<string, string> = { signup: "Joined", login: "Signed in", done: "Finished work", task: "Task", note: "Note", feedback: "Feedback", reply: "Replied", sync: "Sync error" };

function Timeline({ go, openUser }: { go: Go; openUser: Open }) {
  const { data } = useSWR<Feed>("/api/admin/watch?hours=24", fetcher, { refreshInterval: 120_000 });
  const events = (data?.feed ?? []).filter((f) => f.kind !== "page").slice(0, 9);
  return (
    <Card title="Today" action={<Link_ onClick={() => go("watch")}>Everything</Link_>} className="h-full">
      {!data ? (
        <Loading h="h-40" />
      ) : events.length === 0 ? (
        <Empty>Quiet so far today.</Empty>
      ) : (
        <ol className="relative -mx-2 flex flex-col">
          {events.map((f, i) => (
            <li key={i}>
              <button onClick={() => openUser(f.userId)} className="admin-row flex min-h-10 w-full items-center gap-3 rounded-[12px] px-2 text-left text-[14px]">
                <span className="t-num w-10 shrink-0 text-[12px] text-foreground-subtle">{timeAgo(f.at).replace(" ago", "")}</span>
                <span className="min-w-0 flex-1 truncate text-foreground">
                  <b className="font-semibold">{f.name}</b> <span className="text-foreground-muted">{f.text}</span>
                </span>
                {KIND_LABEL[f.kind] && <span className="hidden shrink-0 text-[12px] text-foreground-subtle sm:inline">{KIND_LABEL[f.kind]}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/* ---------- Engagement ---------- */

type Ret = { segments: { id: string; n: number }[]; people: { id: string; name: string; segment: string; d7: number; prev7: number }[]; averageScore: number };

function Engagement({ go, openUser }: { go: Go; openUser: Open }) {
  const { data: ret } = useSWR<Ret>("/api/admin/retention", fetcher, { refreshInterval: 5 * 60_000 });
  const n = (id: string) => ret?.segments.find((x) => x.id === id)?.n ?? 0;
  const total = ret ? ret.segments.reduce((a, s) => a + s.n, 0) : 0;
  const slipping = (ret?.people ?? []).filter((p) => p.segment === "slipping" && p.prev7 > p.d7).sort((a, b) => b.prev7 - b.d7 - (a.prev7 - a.d7)).slice(0, 4);
  const bands = [
    { id: "power", label: "Power", n: n("power"), c: "var(--success)" },
    { id: "regular", label: "Regular", n: n("regular") + n("casual"), c: "color-mix(in srgb, var(--accent) 45%, var(--surface))" },
    { id: "new", label: "New", n: n("new"), c: "#8b5cf6" },
    { id: "slipping", label: "Slipping", n: n("slipping"), c: "var(--warning)" },
    { id: "quiet", label: "Quiet", n: n("churned") + n("never"), c: "var(--danger)" },
  ];
  return (
    <Card title="Engagement" action={<Link_ onClick={() => go("retention")}>Open</Link_>} className="h-full">
      {!ret ? (
        <Loading h="h-40" />
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <span className="t-num text-[28px] font-semibold leading-none text-foreground">{ret.averageScore}</span>
            <span className="text-[13px] text-foreground-muted">average health out of 100</span>
          </div>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-overlay-hover" role="img" aria-label="Students by engagement">
            {bands.map((b) => (b.n ? <span key={b.id} style={{ width: `${(b.n / Math.max(1, total)) * 100}%`, background: b.c }} /> : null))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {bands.map((b) => (
              <span key={b.id} className="flex items-center gap-1.5 text-[12px] text-foreground-muted">
                <span className="size-2 rounded-full" style={{ background: b.c }} /> {b.label} <span className="t-num font-semibold text-foreground">{b.n}</span>
              </span>
            ))}
          </div>
          {slipping.length > 0 && (
            <ul className="-mx-2 mt-3 flex flex-col border-t border-[var(--admin-line)] pt-2">
              {slipping.map((p) => (
                <li key={p.id}>
                  <button onClick={() => openUser(p.id)} className="admin-row flex min-h-10 w-full items-center gap-2.5 rounded-[12px] px-2 text-left text-[14px]">
                    <Initials name={p.name} className="size-7 text-[11px]" />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{p.name}</span>
                    <span className="t-num shrink-0 text-[12px] text-foreground-muted">{p.prev7} to {p.d7} days</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

/* ---------- Messages ---------- */

type BRow = { id: string; kind: string; title: string; status: string; reach: number; seen: number; clicked: number; startsAt: string };

function Comms({ go }: { go: Go }) {
  const { data } = useSWR<{ broadcasts: BRow[] }>("/api/admin/broadcasts", fetcher, { refreshInterval: 5 * 60_000 });
  const list = data?.broadcasts ?? [];
  const live = list.filter((b) => b.status === "live");
  const scheduled = list.filter((b) => b.status === "scheduled");
  const shown = [...live, ...scheduled].slice(0, 4);
  return (
    <Card title="Messages" action={<Link_ onClick={() => go("sent")}>Sent</Link_>} className="h-full">
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Live", live.length],
              ["Scheduled", scheduled.length],
              ["Sent", list.length],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-[14px] bg-overlay-hover px-3 py-2">
                <p className="t-num text-[20px] font-semibold text-foreground">{v}</p>
                <p className="text-[12px] text-foreground-muted">{l}</p>
              </div>
            ))}
          </div>
          {shown.length === 0 ? (
            <button onClick={() => go("broadcasts")} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-accent text-[13px] font-semibold text-accent-foreground">
              <Megaphone className="size-4" /> Write to students
            </button>
          ) : (
            <ul className="-mx-2 mt-2 flex flex-col">
              {shown.map((b) => (
                <li key={b.id}>
                  <button onClick={() => go("sent")} className="admin-row flex min-h-11 w-full items-center gap-3 rounded-[12px] px-2 text-left">
                    <span className={cn("size-2 shrink-0 rounded-full", b.status === "live" ? "bg-success" : "bg-warning")} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{b.title}</span>
                    <span className="t-num shrink-0 text-[12px] text-foreground-muted">{b.status === "live" ? `${b.reach ? Math.round((b.seen / b.reach) * 100) : 0}% seen` : DateTime.fromISO(b.startsAt).toRelative()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

/* ---------- Growth ---------- */

type Peek = { funnel: { allIn: number; thisMonth: number; invited: number }; month: { name: string; n: number }[]; campaign: { multiplier: number; endsAt: string } | null; live: boolean };

function GrowthPeek({ go }: { go: Go }) {
  const { data } = useSWR<Peek>("/api/admin/referrals", fetcher, { revalidateOnFocus: false });
  return (
    <Card title="Growth" action={<Link_ onClick={() => go("growth")}>Referrals</Link_>} className="h-full">
      {!data ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[14px] bg-overlay-hover px-3 py-2">
              <p className="t-num text-[20px] font-semibold text-foreground">{data.funnel.thisMonth}</p>
              <p className="text-[12px] text-foreground-muted">friends joined this month</p>
            </div>
            <div className="min-w-0 rounded-[14px] bg-overlay-hover px-3 py-2">
              <p className="truncate text-[15px] font-semibold leading-[30px] text-foreground">{data.month[0]?.name ?? "Nobody yet"}</p>
              <p className="text-[12px] text-foreground-muted">{data.month[0] ? `top inviter, ${data.month[0].n}` : "top inviter"}</p>
            </div>
          </div>
          {data.live && data.campaign ? (
            <p className="flex items-center gap-2 rounded-[14px] bg-accent-soft px-3 py-2.5 text-[13px] font-semibold text-accent">
              <Zap className="size-4" weight="bold" /> {data.campaign.multiplier}x invite boost, ends {DateTime.fromISO(data.campaign.endsAt).toRelative()}
            </p>
          ) : (
            <button
              onClick={() => {
                try {
                  sessionStorage.setItem("docket-admin-template", "invite");
                } catch {}
                go("broadcasts");
              }}
              className="admin-field flex h-10 items-center justify-center gap-2 rounded-full text-[13px] font-semibold text-foreground"
            >
              <Zap className="size-4 text-accent" weight="bold" /> Start an invite push
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------- Setup ---------- */

function Setup() {
  const { data } = useAnalytics();
  const { data: ov } = useOverview();
  const k = data?.kpis;
  return (
    <Card title="Setup health" className="h-full">
      {!k ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-3">
          <Meter label="Canvas connected" pct={k.canvasConnectedPct} />
          <Meter label="Came back after day one" pct={k.d1 ?? 0} />
          <Meter label="Monthly students who come daily" pct={k.stickiness} />
          <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
            <AskMark className="size-3.5" /> {ov?.ai7.requests ?? 0} assistant questions this week
            {k.neverReturned > 0 && <span>· {k.neverReturned} never came back</span>}
          </p>
        </div>
      )}
    </Card>
  );
}

function Pages() {
  const { data: ov } = useOverview();
  return (
    <Card title="Most used pages, 7 days" className="h-full">
      {!ov ? (
        <Loading />
      ) : ov.topPages.length ? (
        <ul className="flex flex-col gap-2">
          {ov.topPages.slice(0, 7).map((p) => (
            <li key={p.path} className="flex items-center gap-3 text-[13px]">
              <span className="w-28 shrink-0 truncate font-medium text-foreground">{pageName(p.path)}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${(p.n / ov.topPages[0].n) * 100}%` }} />
              </span>
              <span className="t-num w-8 text-right text-foreground-muted">{p.n}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Page totals appear once students start using Docket.</Empty>
      )}
    </Card>
  );
}

function Meter({ label, pct }: { label: string; pct: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[13px]">
        <span className="text-foreground-muted">{label}</span>
        <span className="t-num font-semibold text-foreground">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-overlay-hover">
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="lg-skeleton h-28 rounded-[18px]" />
      ))}
    </div>
  );
}
