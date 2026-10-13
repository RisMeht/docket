"use client";

import { AlertTriangle, Bug, KeyRound, Mail, Megaphone, MessagesSquare, Power, Sparkles, Zap } from "@/components/icons";
import { RELEASES, VERSION } from "@/lib/changelog";
import Link from "next/link";
import { Bars, Card, Chip, Dot, Empty, Initials, Kpi, pageName, timeAgo } from "@/components/admin/ui";
import { useAnalytics, useOverview } from "@/components/admin/data";

export function OverviewSection({ openUser, go }: { openUser: (id: string) => void; go: (section: string) => void }) {
  const { data } = useAnalytics();
  const { data: ov } = useOverview();
  if (!data) return <Skeleton />;
  const k = data.kpis;
  const daily = data.daily;
  const half = (key: "activeUsers" | "opens" | "minutes" | "signups") => {
    const recent = daily.slice(-7).reduce((a, d) => a + d[key], 0);
    const before = daily.slice(-14, -7).reduce((a, d) => a + d[key], 0);
    return before ? Math.round(((recent - before) / before) * 100) : null;
  };
  const att = ov?.attention;
  const attentionCount = (att?.syncErrors.length ?? 0) + (att?.expiring.length ?? 0) + (att?.openBugs ? 1 : 0) + (att?.unreadReplies ? 1 : 0);
  const recent = data.users.filter((u) => u.lastSeen).slice(0, 6);

  return (
    <div className="flex flex-col gap-5">
      {/* Hero strip: who's here right now, big and alive. */}
      <div className="admin-hero relative overflow-hidden rounded-[24px] p-5 text-white sm:p-6">
        <div className="relative flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/70">Online right now</p>
            <p className="mt-1 flex items-center gap-3 text-[44px] font-bold leading-none tracking-tight tabular-nums">
              {data.live.people}
              <span className="relative flex size-3">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-300 opacity-60" />
                <span className="relative size-3 rounded-full bg-emerald-300" />
              </span>
            </p>
            <p className="mt-1 text-[13px] text-white/75">
              {data.live.idlePeople} idle · {data.live.tabs} tabs open
            </p>
          </div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/70">Today</p>
            <p className="mt-1 text-[32px] font-bold leading-none tabular-nums">{k.dau}</p>
            <p className="mt-1 text-[13px] text-white/75">students used Docket</p>
          </div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/70">This week</p>
            <p className="mt-1 text-[32px] font-bold leading-none tabular-nums">{k.wau}</p>
            <p className="mt-1 text-[13px] text-white/75">of {k.totalUsers} total</p>
          </div>
          <div className="ml-auto flex -space-x-2">
            {data.live.list
              .filter((t, i, all) => all.findIndex((x) => x.email === t.email) === i)
              .slice(0, 6)
              .map((t) => (
                <Initials key={t.tabId} name={t.name} className="size-9 ring-2 ring-white/30" />
              ))}
          </div>
        </div>
      </div>

      {/* One-tap jumps for the things that get done most. */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "New broadcast", icon: Megaphone, run: () => go("broadcasts") },
          { label: "Announce release", icon: Sparkles, run: () => { try { sessionStorage.setItem("docket-admin-template", "release"); } catch {} go("broadcasts"); } },
          { label: "Message", icon: MessagesSquare, run: () => go("messages") },
          { label: "Send an email", icon: Mail, run: () => go("email") },
          { label: "Who's online", icon: Zap, run: () => go("live") },
          { label: "Switches", icon: Power, run: () => go("site") },
        ].map((a) => (
          <button key={a.label} onClick={a.run} className="admin-card flex items-center gap-2.5 rounded-[16px] border border-border/70 bg-surface px-3.5 py-3 text-left text-[13px] font-semibold text-foreground shadow-[var(--shadow-sm)] transition-[transform,border-color] duration-200 hover:border-border-strong active:scale-[0.97]">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
              <a.icon className="size-4" />
            </span>
            <span className="min-w-0 truncate">{a.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Daily active" value={k.dau} sub={`${k.stickiness}% of monthly come back daily`} spark={daily.map((d) => d.activeUsers)} trend={half("activeUsers")} />
        <Kpi label="Opens, 7 days" value={k.opens7} sub={`${k.avgOpensPerActiveUser7} per active student`} spark={daily.map((d) => d.opens)} trend={half("opens")} tone="var(--success)" />
        <Kpi label="Time in app, 7 days" value={`${Math.round(k.minutes7 / 60)}h`} sub={`${k.avgMinutesPerActiveUser7} min per active student`} spark={daily.map((d) => d.minutes)} trend={half("minutes")} tone="#8b5cf6" />
        <Kpi label="New students" value={k.newUsers7} sub={`${k.newUsers30} in 30 days`} spark={daily.map((d) => d.signups)} trend={half("signups")} tone="#f59e0b" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Active students, last 30 days" action={<span className="text-[12px] text-foreground-subtle">hover a bar</span>}>
          <Bars values={daily.map((d) => d.activeUsers)} labels={daily.map((d) => d.day.slice(5))} height={150} />
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4 text-center">
            {[
              ["Day 1", k.d1],
              ["Day 7", k.d7],
              ["Day 30", k.d30],
            ].map(([label, v]) => (
              <div key={label as string}>
                <p className="text-[20px] font-bold tabular-nums text-foreground">{v == null ? "—" : `${v}%`}</p>
                <p className="text-[11.5px] text-foreground-muted">still using it after {label}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title={
            <span className="flex items-center gap-2">
              Needs attention {attentionCount > 0 && <Chip tone="bad">{attentionCount}</Chip>}
            </span>
          }
        >
          {!att ? (
            <p className="text-[13px] text-foreground-muted">Loading…</p>
          ) : attentionCount === 0 ? (
            <Empty>All clear. No sync errors, expiring tokens, open bugs or unanswered messages.</Empty>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {att.unreadReplies > 0 && (
                <AttentionRow icon={<MessagesSquare className="size-4" />} tone="accent" onClick={() => go("messages")}>
                  {att.unreadReplies} {att.unreadReplies === 1 ? "student replied" : "students replied"} to your messages
                </AttentionRow>
              )}
              {att.openBugs > 0 && (
                <AttentionRow icon={<Bug className="size-4" />} tone="warn" onClick={() => go("feedback")}>
                  {att.openBugs} open bug {att.openBugs === 1 ? "report" : "reports"}
                </AttentionRow>
              )}
              {att.syncErrors.map((e) => (
                <AttentionRow key={e.userId} icon={<AlertTriangle className="size-4" />} tone="bad" onClick={() => openUser(e.userId)}>
                  <b>{e.name}</b>: Canvas sync failing <span className="text-foreground-subtle">· {e.error?.slice(0, 60)}</span>
                </AttentionRow>
              ))}
              {att.expiring.map((e) => (
                <AttentionRow key={e.userId} icon={<KeyRound className="size-4" />} tone="warn" onClick={() => openUser(e.userId)}>
                  <b>{e.name}</b>: Canvas token {new Date(e.at) < new Date() ? "expired" : `expires ${timeAgo(e.at).replace(" ago", "")}`}
                </AttentionRow>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card title="Most used pages, 7 days">
          {ov?.topPages.length ? (
            <ul className="flex flex-col gap-2">
              {ov.topPages.map((p) => (
                <li key={p.path} className="flex items-center gap-3 text-[13px]">
                  <span className="w-28 shrink-0 truncate font-medium text-foreground">{pageName(p.path)}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${(p.n / ov.topPages[0].n) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right tabular-nums text-foreground-muted">{p.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Page history starts collecting now.</Empty>
          )}
        </Card>
        <Card title="Recently active" action={<button onClick={() => go("users")} className="text-[12px] font-semibold text-accent">All students</button>}>
          <ul className="flex flex-col gap-1">
            {recent.map((u) => (
              <li key={u.id}>
                <button onClick={() => openUser(u.id)} className="flex w-full items-center gap-3 rounded-[12px] px-2 py-1.5 text-left hover:bg-overlay-hover">
                  <Initials name={u.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-foreground">
                      {u.name} <Dot state={u.online} />
                    </span>
                    <span className="block truncate text-[11.5px] text-foreground-muted">
                      {pageName(u.lastPath)} · {timeAgo(u.lastSeen)}
                    </span>
                  </span>
                  {u.streak > 1 && <Chip tone="warn">🔥 {u.streak}</Chip>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest release" action={<Link href="/settings?tab=whatsnew" className="text-[12px] font-semibold text-accent">Open</Link>}>
          <p className="text-[12px] font-bold tabular-nums text-accent">v{VERSION}</p>
          <p className="mt-1 text-[14.5px] font-semibold leading-snug text-foreground">{RELEASES[0].title}</p>
          <ul className="mt-2.5 flex flex-col gap-1.5">
            {RELEASES[0].items.slice(0, 3).map((t) => (
              <li key={t} className="flex gap-2 text-[12.5px] leading-snug text-foreground-muted">
                <span className="mt-[7px] size-1 shrink-0 rounded-full bg-accent" />
                {t}
              </li>
            ))}
          </ul>
          <button
            onClick={() => {
              try {
                sessionStorage.setItem("docket-admin-template", "release");
              } catch {}
              go("broadcasts");
            }}
            className="glass-tint mt-4 h-9 w-full rounded-full text-[13px] font-semibold text-accent-foreground"
          >
            Announce this release
          </button>
        </Card>
        <Card title="Setup health">
          <div className="flex flex-col gap-3">
            <Meter label="Canvas connected" pct={k.canvasConnectedPct} />
            <Meter label="Came back after day 1" pct={k.d1 ?? 0} />
            <Meter label="Weekly → daily" pct={k.stickiness} />
            <div className="flex items-center gap-2 rounded-[12px] bg-overlay-hover px-3 py-2 text-[12.5px] text-foreground-muted">
              <Sparkles className="size-4 text-accent" /> {ov?.ai7.requests ?? 0} assistant questions this week
            </div>
            {k.neverReturned > 0 && <p className="text-[12px] text-foreground-muted">{k.neverReturned} students signed up and never came back.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

function AttentionRow({ icon, tone, children, onClick }: { icon: React.ReactNode; tone: "bad" | "warn" | "accent"; children: React.ReactNode; onClick: () => void }) {
  const color = tone === "bad" ? "text-danger bg-danger/10" : tone === "warn" ? "text-warning bg-warning/12" : "text-accent bg-accent-soft";
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-2.5 rounded-[12px] px-2 py-1.5 text-left text-[13px] text-foreground hover:bg-overlay-hover">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${color}`}>{icon}</span>
        <span className="min-w-0 flex-1 truncate">{children}</span>
      </button>
    </li>
  );
}

function Meter({ label, pct }: { label: string; pct: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[12.5px]">
        <span className="text-foreground-muted">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-overlay-hover">
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-[#8b5cf6]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-[18px] bg-overlay-hover" />
      ))}
    </div>
  );
}
