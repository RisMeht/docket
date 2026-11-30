"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Crown, Star, TrendingUp } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Bars, Card, Chip, Empty, Initials, Kpi, timeAgo } from "@/components/admin/ui";

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");

type Rewards = {
  adoption: { totalUsers: number; started: number; on: number; off: number; leagueOut: number; calm: number; compact: number; spentXp: number };
  sampled: number;
  avgLevel: number;
  avgStreak: number;
  activeStreaks: number;
  totalXp: number;
  questsDone: number;
  levels: number[];
  topStreaks: { id: string; name: string; level: number; xp: number; streak: number; badges: number }[];
  topXp: { id: string; name: string; level: number; xp: number; streak: number; badges: number }[];
  badges: { id: string; name: string; n: number }[];
  shop: { id: string; name: string; kind: string; n: number }[];
  league: { week: string | null; players: number; tiers: { name: string; n: number; top: number }[]; top: { userId: string; name: string; tier: string; xp: number }[] };
};

function People({ list, metric, openUser }: { list: Rewards["topStreaks"]; metric: "streak" | "xp"; openUser: (id: string) => void }) {
  if (!list.length) return <Empty>Nobody yet.</Empty>;
  return (
    <ol className="flex flex-col divide-y divide-border">
      {list.map((p, i) => (
        <li key={p.id}>
          <button onClick={() => openUser(p.id)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-overlay-hover">
            <span className="w-5 text-center text-[12px] font-semibold tabular-nums text-foreground-subtle">{i + 1}</span>
            <Initials name={p.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-foreground">{p.name}</span>
              <span className="block text-[12px] text-foreground-muted">
                Level {p.level} · {p.badges} badges
              </span>
            </span>
            <span className="text-[14px] font-semibold tabular-nums text-foreground">{metric === "streak" ? `${p.streak} days` : `${p.xp} XP`}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function RewardsSection({ openUser, go }: { openUser: (id: string) => void; go: (id: string) => void }) {
  const { data, mutate } = useSWR<Rewards>("/api/admin/rewards", fetcher, { revalidateOnFocus: false });
  if (!data) return <div className="h-64 lg-skeleton rounded-[20px] bg-overlay-hover" />;
  const a = data.adoption;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Rewards on" value={pct(a.on, a.totalUsers)} sub={`${a.on} of ${a.totalUsers} students · ${a.off} turned it off`} tone="#8b5cf6" />
        <Kpi label="Live streaks" value={data.activeStreaks} sub={`avg streak ${data.avgStreak.toFixed(1)} days, of ${data.sampled} recent students`} tone="#ea580c" />
        <Kpi label="Average level" value={data.avgLevel.toFixed(1)} sub={`${data.totalXp.toLocaleString()} XP earned by this group`} tone="var(--accent)" />
        <Kpi label="Gems spent, net of gifts" value={a.spentXp.toLocaleString()} sub={`${data.questsDone} quests done today`} tone="var(--success)" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Longest streaks right now">
          <People list={data.topStreaks} metric="streak" openUser={openUser} />
        </Card>
        <Card title="Most XP">
          <People list={data.topXp} metric="xp" openUser={openUser} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Where students are, by level">
          <Bars values={data.levels} labels={data.levels.map((_, i) => `Level ${i + 1}`)} color="#8b5cf6" />
          <p className="mt-2 text-[12px] text-foreground-muted">Left is level 1. Based on the {data.sampled} most recently active students.</p>
        </Card>
        <Card title="Settings people chose">
          <div className="flex flex-wrap gap-2">
            <Chip tone="accent">{a.compact} compact widget</Chip>
            <Chip tone="neutral">{a.calm} calm mode</Chip>
            <Chip tone={a.leagueOut ? "warn" : "neutral"}>{a.leagueOut} left the league</Chip>
            <Chip tone={a.off ? "warn" : "good"}>{a.off} Rewards off</Chip>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Most earned badges">
          {data.badges.length === 0 ? (
            <Empty>No badges yet.</Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.badges.map((b) => (
                <li key={b.id} className="flex items-center gap-3 text-[13px]">
                  <span className="w-40 shrink-0 truncate font-medium text-foreground">{b.name}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: pct(b.n, data.sampled) }} />
                  </span>
                  <span className="w-10 text-right tabular-nums text-foreground-muted">{b.n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Popular in the shop">
          {data.shop.length === 0 ? (
            <Empty>Nothing bought yet.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {data.shop.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">{s.name}</span>
                  <Chip>{s.kind}</Chip>
                  <span className="w-8 text-right font-semibold tabular-nums text-foreground">{s.n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={`Leagues${data.league.week ? ` · week of ${data.league.week}` : ""}`} action={<button onClick={() => go("leagues")} className="text-[12px] font-semibold text-accent hover:underline">Every league</button>}>
        {data.league.players === 0 ? (
          <Empty>No one is in a league yet.</Empty>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-[13px] text-foreground-muted">
                <b className="text-foreground">{data.league.players}</b> players ({pct(data.league.players, a.totalUsers)} of all students)
              </p>
              <ul className="flex flex-col gap-1.5">
                {data.league.tiers.map((t) => (
                  <li key={t.name} className="flex items-center gap-3 text-[13px]">
                    <span className="w-24 font-medium text-foreground">{t.name}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                      <span className="block h-full rounded-full bg-accent" style={{ width: pct(t.n, data.league.players) }} />
                    </span>
                    <span className="w-8 text-right tabular-nums text-foreground-muted">{t.n}</span>
                    <span className="w-16 text-right text-[12px] tabular-nums text-foreground-subtle">top {t.top}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ol className="flex flex-col divide-y divide-border">
              {data.league.top.slice(0, 5).map((p, i) => (
                <li key={p.userId}>
                  <button onClick={() => openUser(p.userId)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-overlay-hover">
                    <span className="w-5 text-center text-[12px] font-semibold tabular-nums text-foreground-subtle">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{p.name}</span>
                    <Chip>{p.tier}</Chip>
                    <span className="w-14 text-right text-[13px] font-semibold tabular-nums">{p.xp}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Card>

      <GiftEveryone count={a.on} onDone={() => void mutate()} />
    </div>
  );
}

type Features = { total: number; rows: { id: string; label: string; group: string; n: number }[] };

export function FeaturesSection() {
  const { data } = useSWR<Features>("/api/admin/features", fetcher, { revalidateOnFocus: false });
  if (!data) return <div className="h-64 lg-skeleton rounded-[20px] bg-overlay-hover" />;
  const groups = [...new Set(data.rows.map((r) => r.group))];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-foreground-muted">Share of the {data.total} active accounts using each thing. Low numbers are a nudge to promote it, or a sign it isn&apos;t worth keeping.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <Card key={g} title={g}>
            <ul className="flex flex-col gap-3">
              {data.rows
                .filter((r) => r.group === g)
                .map((r) => (
                  <li key={r.id}>
                    <div className="flex items-baseline gap-2 text-[13px]">
                      <span className="min-w-0 flex-1 truncate font-medium text-foreground">{r.label}</span>
                      <span className="font-semibold tabular-nums text-foreground">{r.n}</span>
                      <span className="w-10 text-right text-[12px] tabular-nums text-foreground-muted">{pct(r.n, data.total)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-overlay-hover">
                      <div className="h-full rounded-full bg-accent" style={{ width: pct(r.n, data.total) }} />
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

type GuideTierId = "rising" | "guide" | "og";
type GuideRow = { id: string; name: string; email: string; tier: GuideTierId | null; since: string | null; tierSince: string | null; joined: string; lastActiveAt: string | null; days: number; recent: number; hours: number; opens: number; ideas: { n: number; open: number } };
type PickRow = GuideRow & { score: number; reason: string };
type Guides = {
  guides: GuideRow[];
  picks: Record<GuideTierId, PickRow[]>;
  ogOpen: number;
  nominations: (GuideRow & { by: { by: string; reason: string; at: string }[] })[];
  shouts: { userId: string; name: string; text: string; at: string }[];
  poll: { question: string; options: string[]; open: boolean; tally: number[]; createdAt: string } | null;
};

const TIER_ORDER: GuideTierId[] = ["og", "guide", "rising"];
const TIER_INFO: Record<GuideTierId, { name: string; short: string; plural: string; pickHint: string; empty: string; button: string; tone: string }> = {
  rising: { name: "Rising Guide", short: "Rising", plural: "Rising Guides", pickHint: "Joined in the last 30 days and used Docket on at least half of them", empty: "No new students with a strong start right now.", button: "Make Rising", tone: "bg-sky-400/20 text-sky-700 dark:text-sky-300" },
  guide: { name: "Docket Guide", short: "Guide", plural: "Docket Guides", pickHint: "Here 3+ weeks, 12+ active days, and still active lately", empty: "Nobody new has reached Guide level yet.", button: "Make Guide", tone: "bg-amber-400/20 text-amber-700 dark:text-amber-300" },
  og: { name: "OG Guide", short: "OG", plural: "OG Guides", pickHint: "Guides with 30+ active days who use Docket most days", empty: "No Guide is at OG level yet.", button: "Make OG", tone: "bg-violet-400/20 text-violet-700 dark:text-violet-300" },
};

export function GuidesSection({ openUser }: { openUser: (id: string) => void }) {
  const { data, mutate } = useSWR<Guides>("/api/admin/guides", fetcher, { revalidateOnFocus: false });
  const [busy, setBusy] = useState<string | null>(null);
  async function setTier(u: GuideRow, tier: GuideTierId | null) {
    if (!tier && !window.confirm(`Take Guide away from ${u.name}? They keep their items.`)) return;
    setBusy(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "guide", tier }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error);
      toast.success(tier ? `${u.name} is ${tier === "og" ? "an" : "a"} ${TIER_INFO[tier].name} now` : "Guide removed");
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }
  if (!data) return <div className="h-64 lg-skeleton rounded-[20px] bg-overlay-hover" />;
  const ogCount = data.guides.filter((g) => g.tier === "og").length;

  const Person = ({ u, sub, action }: { u: GuideRow; sub?: string; action: React.ReactNode }) => (
    <li className="flex items-center gap-3 py-2.5">
      <button onClick={() => openUser(u.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Initials name={u.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-foreground">{u.name}</span>
          {sub && <span className="block text-[12px] leading-snug text-foreground">{sub}</span>}
          <span className="block truncate text-[12px] text-foreground-muted">
            {u.days} active days · {u.recent} in 2 wks · {u.hours}h{u.lastActiveAt ? ` · seen ${timeAgo(u.lastActiveAt)}` : ""}
          </span>
        </span>
      </button>
      {u.ideas.n > 0 && <Chip tone={u.ideas.open ? "accent" : "neutral"}>{u.ideas.n} ideas</Chip>}
      {action}
    </li>
  );

  const TierSelect = ({ u }: { u: GuideRow }) => (
    <select
      aria-label={`Tier for ${u.name}`}
      value={u.tier ?? ""}
      disabled={busy === u.id}
      onChange={(e) => void setTier(u, (e.target.value || null) as GuideTierId | null)}
      className="h-8 shrink-0 rounded-full border border-[var(--admin-line)] bg-[var(--ag-control)] px-2.5 text-[12px] font-semibold text-foreground outline-none disabled:opacity-50"
    >
      <option value="og" disabled={u.tier !== "og" && ogCount >= 3}>OG</option>
      <option value="guide">Guide</option>
      <option value="rising">Rising</option>
      <option value="">Remove</option>
    </select>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {TIER_ORDER.map((t) => {
          const list = data.guides.filter((g) => g.tier === t);
          return (
            <Card key={t} title={t === "og" ? `OG Guides · ${list.length} of 3` : `${TIER_INFO[t].plural} · ${list.length}`}>
              {t === "og" && <p className="mb-1 text-[12px] text-foreground-muted">Shown to everyone next to you, as the person who made Docket.</p>}
              {list.length === 0 ? (
                <Empty>{t === "og" ? "No OGs yet. Pick from the recommendations below." : `No ${TIER_INFO[t].plural} yet.`}</Empty>
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {list.map((u) => (
                    <Person key={u.id} u={u} action={<TierSelect u={u} />} />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      {data.nominations.length > 0 && (
        <Card title={`Nominated by your Guides · ${data.nominations.length}`}>
          <p className="mb-1 text-[12px] text-foreground-muted">Guides and OGs can nominate a classmate from their league for Rising each month.</p>
          <ul className="grid gap-x-6 divide-y divide-border lg:grid-cols-2 lg:divide-y-0">
            {data.nominations.map((u) => (
              <Person
                key={u.id}
                u={u}
                sub={u.by.map((b) => `${b.by.split(" ")[0]}: "${b.reason}"`).join(" · ")}
                action={
                  <button onClick={() => void setTier(u, "rising")} disabled={busy === u.id} className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold hover:brightness-95 disabled:opacity-50", TIER_INFO.rising.tone)}>
                    <TrendingUp className="size-3" weight="bold" /> Make Rising
                  </button>
                }
              />
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {TIER_ORDER.map((t) => {
          const list = data.picks[t];
          const full = t === "og" && data.ogOpen === 0;
          return (
            <Card key={t} title={`Recommended for ${TIER_INFO[t].short}`}>
              <p className="mb-1 text-[12px] text-foreground-muted">
                {TIER_INFO[t].pickHint}
                {t === "og" ? (full ? ". All 3 seats are taken." : `. ${data.ogOpen} seat${data.ogOpen === 1 ? "" : "s"} open.`) : "."}
              </p>
              {list.length === 0 ? (
                <Empty>{TIER_INFO[t].empty}</Empty>
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {list.map((u) => (
                    <Person
                      key={u.id}
                      u={u}
                      sub={u.reason}
                      action={
                        <button
                          onClick={() => void setTier(u, t)}
                          disabled={busy === u.id || full}
                          title={full ? "All 3 OG seats are taken" : undefined}
                          className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold hover:brightness-95 disabled:opacity-50", TIER_INFO[t].tone)}
                        >
                          {t === "og" ? <Crown className="size-3" weight="bold" /> : t === "rising" ? <TrendingUp className="size-3" weight="bold" /> : <Star className="size-3" weight="bold" />} {TIER_INFO[t].button}
                        </button>
                      }
                    />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PollCard poll={data.poll} onDone={() => void mutate()} />
        <Card title="Guide shouts this week">
          {data.shouts.length === 0 ? (
            <Empty>No shouts posted.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {data.shouts.map((s) => (
                <li key={s.userId} className="flex items-start gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-foreground-muted">{s.name} · {timeAgo(s.at)}</span>
                    <span className="block break-words text-[14px] text-foreground">{s.text}</span>
                  </span>
                  <button
                    onClick={async () => {
                      if (!window.confirm("Take this shout down?")) return;
                      const res = await fetch(`/api/admin/users/${s.userId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "shout-clear" }) });
                      if (res.ok) {
                        toast.success("Shout removed");
                        void mutate();
                      } else toast.error("That didn't work");
                    }}
                    className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-danger hover:bg-danger-soft"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function GiftEveryone({ count, onDone }: { count: number; onDone: () => void }) {
  const [gems, setGems] = useState("50");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    const n = Number(gems);
    if (!n || !window.confirm(`Give ${n} gems each to all ${count} ${count === 1 ? "student" : "students"} with Rewards on? This can't be taken back in one step.`)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gems: n, note: note || undefined }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error);
      toast.success(`Gave ${n} gems to ${out.students} students`);
      setNote("");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "That didn't work");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Gift everyone" sub={`Goes to the ${count} ${count === 1 ? "student" : "students"} with Rewards on`}>
      <div className="flex flex-wrap items-center gap-2">
        <input value={gems} onChange={(e) => setGems(e.target.value.replace(/[^0-9]/g, ""))} className="h-9 w-24 rounded-[10px] border border-[var(--admin-line)] bg-[var(--ag-control)] px-2.5 text-[13px] tabular-nums outline-none" aria-label="Gems each" />
        <span className="text-[13px] text-foreground-muted">gems each</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder="Why (shows in their notifications)" className="h-9 min-w-0 flex-1 rounded-[10px] border border-[var(--admin-line)] bg-[var(--ag-control)] px-2.5 text-[13px] outline-none" />
        <button disabled={busy || !Number(gems)} onClick={() => void send()} className="h-9 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-50">
          Send to everyone
        </button>
      </div>
      <p className="mt-2 text-[12px] text-foreground-muted">Up to 1000 each. Gems don&apos;t change levels or league ranks, only what students can buy.</p>
    </Card>
  );
}

function PollCard({ poll, onDone }: { poll: Guides["poll"]; onDone: () => void }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  async function call(body: unknown, ok: string) {
    const res = await fetch("/api/admin/guides", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) {
      toast.success(ok);
      onDone();
    } else toast.error("That didn't work");
  }
  if (poll) {
    const total = poll.tally.reduce((a, b) => a + b, 0);
    return (
      <Card title={poll.open ? "Guide Council vote (open)" : "Guide Council vote (closed)"}>
        <p className="text-[14px] font-semibold text-foreground">{poll.question}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {poll.options.map((o, i) => (
            <li key={i} className="flex items-center gap-3 text-[13px]">
              <span className="min-w-0 flex-1 truncate text-foreground">{o}</span>
              <span className="h-2 w-28 overflow-hidden rounded-full bg-overlay-hover">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: pct(poll.tally[i], total) }} />
              </span>
              <span className="w-6 text-right font-semibold tabular-nums">{poll.tally[i]}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          {poll.open && (
            <button onClick={() => void call({ action: "poll-close" }, "Vote closed")} className="h-9 rounded-full bg-overlay-hover px-3.5 text-[13px] font-semibold">
              Close voting
            </button>
          )}
          <button onClick={() => window.confirm("Remove this vote?") && void call({ action: "poll-delete" }, "Vote removed")} className="h-9 rounded-full px-3.5 text-[13px] font-semibold text-danger hover:bg-danger-soft">
            Remove
          </button>
        </div>
      </Card>
    );
  }
  const clean = opts.map((o) => o.trim()).filter(Boolean);
  return (
    <Card title="Start a Guide Council vote">
      <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={160} placeholder="What should Docket build next?" className="h-9 w-full rounded-[10px] border border-[var(--admin-line)] bg-[var(--ag-control)] px-2.5 text-[13px] outline-none" />
      <div className="mt-2 flex flex-col gap-1.5">
        {opts.map((o, i) => (
          <input key={i} value={o} onChange={(e) => setOpts((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))} maxLength={80} placeholder={`Option ${i + 1}`} className="h-9 rounded-[10px] border border-[var(--admin-line)] bg-[var(--ag-control)] px-2.5 text-[13px] outline-none" />
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {opts.length < 6 && (
          <button onClick={() => setOpts((c) => [...c, ""])} className="h-9 rounded-full bg-overlay-hover px-3.5 text-[13px] font-semibold">
            Add option
          </button>
        )}
        <button disabled={q.trim().length < 3 || clean.length < 2} onClick={() => void call({ action: "poll-create", question: q, options: clean }, "Vote started. Guides were notified.")} className="h-9 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-50">
          Start vote
        </button>
      </div>
    </Card>
  );
}
