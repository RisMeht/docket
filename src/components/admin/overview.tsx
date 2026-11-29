"use client";

import { AlertTriangle, Bug, Gift, KeyRound, MessagesSquare, Zap } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { RELEASES, VERSION } from "@/lib/changelog";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Bars, Card, Chip, Dot, Empty, Initials, Kpi, pageName, timeAgo } from "@/components/admin/ui";
import { useAnalytics, useOverview } from "@/components/admin/data";
import { useMe } from "@/lib/hooks";
import { DateTime } from "luxon";
import useSWR from "swr";
import { fetcher } from "@/lib/types";

export function OverviewSection({ openUser, go }: { openUser: (id: string) => void; go: (section: string) => void }) {
  const { data: me } = useMe();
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

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = me?.user?.name?.split(" ")[0] ?? "";
  const people = data.live.list.filter((t, i, all) => all.findIndex((x) => x.email === t.email) === i);
  const summary = [
    `${k.dau} ${k.dau === 1 ? "student" : "students"} used Docket today and ${k.wau} this week`,
    k.newUsers7 ? `${k.newUsers7} new ${k.newUsers7 === 1 ? "signup" : "signups"} this week` : "no new signups this week",
  ].join(", ");
  const hours = k.minutes7 >= 120 ? `${Math.round(k.minutes7 / 60)}h` : `${k.minutes7}m`;

  return (
    <div className="flex flex-col gap-4">
      {/* The briefing: hello, the day in one sentence, and who's here. */}
      <section className="admin-hero relative overflow-hidden rounded-[24px] p-5 text-white sm:p-7">
        <div className="relative flex flex-wrap items-end gap-6">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-white/70">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
            <h2 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">
              {hello}
              {first ? `, ${first}` : ""}.
            </h2>
            <p className="mt-1.5 max-w-[60ch] text-[15px] leading-snug text-white/85">
              {summary}.{attentionCount ? ` ${attentionCount} ${attentionCount === 1 ? "thing needs" : "things need"} you.` : " Nothing needs you right now."}
            </p>
          </div>
          <div className="flex items-center gap-5">
            {[
              { n: data.live.people, l: "online now" },
              { n: k.dau, l: "today" },
              { n: k.wau, l: "this week" },
            ].map((x) => (
              <div key={x.l}>
                <p className="text-[30px] font-semibold leading-none tabular-nums">{x.n}</p>
                <p className="mt-1 text-[12px] text-white/70">{x.l}</p>
              </div>
            ))}
            {people.length > 0 && (
              <div className="flex -space-x-2">
                {people.slice(0, 5).map((t) => (
                  <Initials key={t.tabId} name={t.name} className="size-9 ring-2 ring-white/40" />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Needs you" sub={attentionCount ? "Tap one to deal with it" : undefined} icon={<AlertTriangle className="size-4" />} action={attentionCount > 0 ? <Chip tone="bad">{attentionCount}</Chip> : undefined}>
          {!att ? (
            <div className="h-24 animate-pulse rounded-[14px] bg-overlay-hover" />
          ) : attentionCount === 0 ? (
            <Empty>All clear. No sync errors, expiring tokens, open bugs or unanswered messages.</Empty>
          ) : (
            <ul className="flex flex-col gap-1">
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
        <GrowthPeek go={go} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Daily active" value={k.dau} sub={`${k.stickiness}% of this month's students come daily`} spark={daily.map((d) => d.activeUsers)} trend={half("activeUsers")} />
        <Kpi label="Opens this week" value={k.opens7} sub={`${k.avgOpensPerActiveUser7} per active student`} spark={daily.map((d) => d.opens)} trend={half("opens")} tone="#16a34a" />
        <Kpi label="Time in app this week" value={hours} sub={`${k.avgMinutesPerActiveUser7} min per active student`} spark={daily.map((d) => d.minutes)} trend={half("minutes")} tone="#8b5cf6" />
        <Kpi label="New students" value={k.newUsers7} sub={`this week · ${k.newUsers30} in 30 days`} spark={daily.map((d) => d.signups)} trend={half("signups")} tone="#f59e0b" />
      </div>

      <Card title="Active students, last 30 days" sub="Hover a bar for the day" icon={<Zap className="size-4" />}>
        <Bars values={daily.map((d) => d.activeUsers)} labels={daily.map((d) => d.day.slice(5))} height={150} />
        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--admin-line)] pt-4 text-center">
          {[
            ["a day", k.d1],
            ["a week", k.d7],
            ["a month", k.d30],
          ].map(([label, v]) => (
            <div key={label as string}>
              <p className="text-[20px] font-semibold tabular-nums text-foreground">{v == null ? "-" : `${v}%`}</p>
              <p className="text-[12px] text-foreground-muted">still here after {label}</p>
            </div>
          ))}
        </div>
      </Card>

      <OwnerPulse go={go} openUser={openUser} />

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
                    <span className="block truncate text-[12px] text-foreground-muted">
                      {timeAgo(u.lastSeen)}
                    </span>
                  </span>
                  {u.streak > 1 && <Chip tone="warn">{u.streak} day streak</Chip>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest release" action={<Link href="/settings?tab=whatsnew" className="text-[12px] font-semibold text-accent">Open</Link>}>
          <p className="text-[12px] font-semibold tabular-nums text-accent">v{VERSION}</p>
          <p className="mt-1 text-[15px] font-semibold leading-snug text-foreground">{RELEASES[0].title}</p>
          <ul className="mt-2.5 flex flex-col gap-1.5">
            {RELEASES[0].items.slice(0, 3).map((t) => (
              <li key={t} className="flex gap-2 text-[13px] leading-snug text-foreground-muted">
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
            <div className="flex items-center gap-2 rounded-[12px] bg-overlay-hover px-3 py-2 text-[13px] text-foreground-muted">
              <AskMark className="size-3.5" /> {ov?.ai7.requests ?? 0} assistant questions this week
            </div>
            {k.neverReturned > 0 && <p className="text-[12px] text-foreground-muted">{k.neverReturned} students signed up and never came back.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

type PulseFeed = { feed: { at: string; kind: string; userId: string; name: string; text: string; path?: string }[] };
type PulseRetention = { segments: { id: string; n: number }[]; people: { id: string; name: string; segment: string; d7: number; prev7: number; lastActiveAt: string | null }[]; averageScore: number };

/** The live feed (work and joins, not page opens) beside who's slipping. */
function OwnerPulse({ go, openUser }: { go: (section: string) => void; openUser: (id: string) => void }) {
  const { data: watch } = useSWR<PulseFeed>("/api/admin/watch?hours=24", fetcher, { refreshInterval: 120_000 });
  const { data: ret } = useSWR<PulseRetention>("/api/admin/retention", fetcher, { refreshInterval: 5 * 60_000 });
  const events = (watch?.feed ?? []).filter((f) => f.kind !== "page").slice(0, 8);
  const slipping = (ret?.people ?? []).filter((p) => p.segment === "slipping" && p.prev7 > p.d7).sort((a, b) => b.prev7 - b.d7 - (a.prev7 - a.d7)).slice(0, 5);
  const n = (id: string) => ret?.segments.find((x) => x.id === id)?.n ?? 0;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card title="Happening now" action={<button onClick={() => go("watch")} className="text-[12px] font-semibold text-accent">Open Watch</button>}>
        {!watch ? (
          <div className="h-40 animate-pulse rounded-[14px] bg-overlay-hover" />
        ) : events.length === 0 ? (
          <Empty>Quiet so far today.</Empty>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {events.map((f, i) => (
              <li key={i}>
                <button onClick={() => openUser(f.userId)} className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left text-[13px] hover:bg-overlay-hover">
                  <span className="w-12 shrink-0 text-[11px] tabular-nums text-foreground-subtle">{timeAgo(f.at).replace(" ago", "")}</span>
                  <b className="shrink-0 font-semibold text-foreground">{f.name}</b>
                  <span className="min-w-0 flex-1 truncate text-foreground-muted">{f.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={<span className="flex items-center gap-2">Retention {ret && <Chip tone={ret.averageScore >= 50 ? "good" : ret.averageScore >= 25 ? "warn" : "bad"}>health {ret.averageScore}</Chip>}</span>} action={<button onClick={() => go("retention")} className="text-[12px] font-semibold text-accent">Open Retention</button>}>
        {!ret ? (
          <div className="h-40 animate-pulse rounded-[14px] bg-overlay-hover" />
        ) : (
          <>
            <div className="mb-3 grid grid-cols-4 gap-2 text-center">
              {[["Power", n("power"), "text-success"], ["Regular", n("regular"), "text-accent"], ["Slipping", n("slipping"), "text-warning"], ["Quiet", n("churned") + n("never"), "text-danger"]].map(([label, v, c]) => (
                <div key={label as string} className="rounded-[12px] bg-overlay-hover py-2">
                  <p className={`text-[20px] font-semibold tabular-nums ${c}`}>{v}</p>
                  <p className="text-[11px] text-foreground-muted">{label}</p>
                </div>
              ))}
            </div>
            {slipping.length === 0 ? (
              <Empty>Nobody is slipping right now.</Empty>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {slipping.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => openUser(p.id)} className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left text-[13px] hover:bg-overlay-hover">
                      <Initials name={p.name} className="size-7 text-[11px]" />
                      <span className="min-w-0 flex-1 truncate font-medium text-foreground">{p.name}</span>
                      <span className="text-[12px] text-foreground-muted">{p.prev7} days to {p.d7} this week</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

type Peek = { funnel: { allIn: number; thisMonth: number; invited: number }; month: { name: string; n: number }[]; campaign: { multiplier: number; endsAt: string } | null; live: boolean };

/** Invites at a glance, with the way into Growth. */
function GrowthPeek({ go }: { go: (section: string) => void }) {
  const { data } = useSWR<Peek>("/api/admin/referrals", fetcher, { revalidateOnFocus: false });
  return (
    <Card title="Growth" sub="Invites this month" icon={<Gift className="size-4" />} action={<button onClick={() => go("growth")} className="text-[12px] font-semibold text-accent">Open</button>}>
      {!data ? (
        <div className="h-24 animate-pulse rounded-[14px] bg-overlay-hover" />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[14px] bg-overlay-hover px-3 py-2.5">
              <p className="text-[22px] font-semibold tabular-nums text-foreground">{data.funnel.thisMonth}</p>
              <p className="text-[12px] text-foreground-muted">friends all in</p>
            </div>
            <div className="rounded-[14px] bg-overlay-hover px-3 py-2.5">
              <p className="truncate text-[15px] font-semibold text-foreground">{data.month[0]?.name ?? "Nobody yet"}</p>
              <p className="text-[12px] text-foreground-muted">{data.month[0] ? `top inviter · ${data.month[0].n}` : "top inviter"}</p>
            </div>
          </div>
          {data.live && data.campaign ? (
            <p className="flex items-center gap-2 rounded-[14px] px-3 py-2.5 text-[13px] font-semibold text-white" style={{ background: "linear-gradient(120deg, #e11d48, #f59e0b)" }}>
              <Zap className="size-4" weight="bold" /> {data.campaign.multiplier}x boost on · ends {DateTime.fromISO(data.campaign.endsAt).toRelative()}
            </p>
          ) : (
            <button
              onClick={() => {
                try {
                  sessionStorage.setItem("docket-admin-template", "invite");
                } catch {}
                go("broadcasts");
              }}
              className="flex h-10 items-center justify-center gap-2 rounded-full bg-accent text-[13px] font-semibold text-accent-foreground"
            >
              <Zap className="size-4" weight="bold" /> Start an invite push
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function AttentionRow({ icon, tone, children, onClick }: { icon: React.ReactNode; tone: "bad" | "warn" | "accent"; children: React.ReactNode; onClick: () => void }) {
  const color = tone === "bad" ? "text-danger bg-danger/10" : tone === "warn" ? "text-warning bg-warning/12" : "text-accent bg-accent-soft";
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left text-[13px] text-foreground hover:bg-overlay-hover">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${color}`}>{icon}</span>
        <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{children}</span>
      </button>
    </li>
  );
}

function Meter({ label, pct }: { label: string; pct: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[13px]">
        <span className="text-foreground-muted">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">{pct}%</span>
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
        <div key={i} className="h-28 animate-pulse rounded-[18px] bg-overlay-hover" />
      ))}
    </div>
  );
}
