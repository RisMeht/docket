"use client";

import { useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Check, Crown, Gift, Megaphone, TrendingUp, Users, Zap } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Initials, Kpi, Segmented, timeAgo } from "@/components/admin/ui";

type Board = { userId: string; name: string; n: number }[];
type Data = {
  funnel: { invited: number; canvas: number; allIn: number; blocked: number; thisMonth: number; joinedThisMonth: number };
  activeDays: number;
  month: Board;
  allTime: Board;
  ambassadors: { id: string; name: string; paid: number; role: string | null }[];
  recent: { id: string; name: string; active: boolean; paid: boolean; blocked: boolean; canvas: boolean; days: number; at: string; byName: string; byId: string }[];
  campaign: { title: string; multiplier: number; startsAt: string; endsAt: string } | null;
  live: boolean;
  lastMonth: { month: string; winners: { name: string; n: number; gems: number }[] } | null;
};

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "0%");

/** Growth: everything about invites. The funnel, who's bringing people in,
 * the Ambassadors, and the gems boost. */
export function GrowthSection({ openUser, go }: { openUser: (id: string) => void; go: (s: string) => void }) {
  const { data, mutate } = useSWR<Data>("/api/admin/referrals", fetcher, { revalidateOnFocus: false });
  const [board, setBoard] = useState<"month" | "all">("month");
  const [mult, setMult] = useState(2);
  const [days, setDays] = useState(3);
  const [busy, setBusy] = useState(false);
  if (!data) return <div className="h-96 animate-pulse rounded-[22px] bg-overlay-hover" />;
  const f = data.funnel;

  async function call(body: unknown, ok: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/referrals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error();
      toast.success(ok);
      await mutate();
    } catch {
      toast.error("That didn't work");
    } finally {
      setBusy(false);
    }
  }
  function invitePush() {
    try {
      sessionStorage.setItem("docket-admin-template", "invite");
    } catch {}
    go("broadcasts");
  }

  const steps = [
    { label: "Joined with a link", n: f.invited },
    { label: "Connected Canvas", n: f.canvas },
    { label: `All in (${data.activeDays} days)`, n: f.allIn },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* The boost: first, because it's the lever, but calm. */}
      <section className="admin-card rounded-[18px] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-[13px]", data.live ? "bg-warning/15 text-warning" : "bg-accent/12 text-accent")}>
              <Zap className="size-5" weight="bold" />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
                Gems boost {data.live && <Chip tone="warn">Live</Chip>}
              </p>
              {data.live && data.campaign ? (
                <>
                  <p className="text-[19px] font-semibold tracking-tight text-foreground">{data.campaign.multiplier}x gems on every invite</p>
                  <p className="text-[13px] text-foreground-muted">Ends {DateTime.fromISO(data.campaign.endsAt).toRelative()} · {data.campaign.title}</p>
                </>
              ) : (
                <>
                  <p className="text-[19px] font-semibold tracking-tight text-foreground">Off right now</p>
                  <p className="text-[13px] text-foreground-muted">A double gems weekend is the fastest way to get invites. Pair it with an invite pop-up.</p>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.live ? (
              <button disabled={busy} onClick={() => window.confirm("End the gems boost now?") && void call({ action: "end" }, "Boost ended")} className="h-9 rounded-full px-4 text-[13px] font-semibold text-danger hover:bg-danger/10 disabled:opacity-60">
                End boost
              </button>
            ) : (
              <>
                <div className="admin-field flex h-9 items-center gap-0.5 rounded-full p-0.5">
                  {[2, 3].map((m) => (
                    <button key={m} onClick={() => setMult(m)} aria-pressed={mult === m} className={cn("h-full rounded-full px-3 text-[13px] font-semibold", mult === m ? "bg-foreground text-background" : "text-foreground")}>
                      {m}x
                    </button>
                  ))}
                  <select aria-label="How long" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-full rounded-full bg-transparent px-2 text-[13px] font-semibold text-foreground outline-none">
                    {[1, 2, 3, 7].map((d) => (
                      <option key={d} value={d}>
                        {d === 7 ? "1 week" : `${d} day${d === 1 ? "" : "s"}`}
                      </option>
                    ))}
                  </select>
                </div>
                <button disabled={busy} onClick={() => window.confirm(`Start ${mult}x gems on invites for ${days === 7 ? "a week" : `${days} day${days === 1 ? "" : "s"}`}? Students see it right away.`) && void call({ action: "start", multiplier: mult, days, title: `${mult}x gems on invites` }, `${mult}x boost is on`)} className="admin-field h-9 rounded-full px-4 text-[13px] font-semibold text-foreground disabled:opacity-60">
                  Start boost
                </button>
                <button onClick={invitePush} className="flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background">
                  <Megaphone className="size-3.5" /> Invite push with pop-up
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="All in this month" value={f.thisMonth} sub={`${f.joinedThisMonth} joined with a link this month`} />
        <Kpi label="All in, ever" value={f.allIn} sub={`${pct(f.allIn, f.invited)} of everyone invited`} />
        <Kpi label="On the way" value={Math.max(0, f.invited - f.allIn - f.blocked)} sub="Joined, not all in yet" />
        <Kpi label="Ambassadors" value={data.ambassadors.filter((a) => a.role).length} sub="Brought 3 or more friends" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card title="Invite funnel" sub="Where invited friends get stuck" icon={<TrendingUp className="size-4" />}>
          <ol className="flex flex-col gap-3">
            {steps.map((s, i) => (
              <li key={s.label}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="text-foreground">{s.label}</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {s.n} {i > 0 && <span className="font-normal text-foreground-muted">· {pct(s.n, steps[i - 1].n)}</span>}
                  </span>
                </div>
                <span className="block h-2.5 overflow-hidden rounded-full bg-overlay-hover">
                  <span className="block h-full rounded-full bg-accent" style={{ width: pct(s.n, Math.max(1, f.invited)), opacity: 1 - i * 0.2 }} />
                </span>
              </li>
            ))}
          </ol>
          {f.blocked > 0 && <p className="mt-3 text-[12px] text-foreground-muted">{f.blocked} blocked for using the same Canvas account as their inviter.</p>}
        </Card>

        <Card
          title="Top inviters"
          sub={board === "month" ? "Top 3 win 1000, 600 and 300 gems, paid on the 1st" : "All time"}
          icon={<Crown className="size-4" />}
          action={<Segmented value={board} options={[{ id: "month", label: "This month" }, { id: "all", label: "All time" }]} onChange={setBoard} />}
        >
          {(board === "month" ? data.month : data.allTime).length === 0 ? (
            <Empty>Nobody yet. Start a boost to get the board moving.</Empty>
          ) : (
            <ol className="flex flex-col divide-y divide-[var(--admin-line)]">
              {(board === "month" ? data.month : data.allTime).map((r, i) => (
                <li key={r.userId}>
                  <button onClick={() => openUser(r.userId)} className="flex w-full items-center gap-3 py-2 text-left">
                    <span className="w-5 text-center text-[13px] font-semibold tabular-nums text-foreground-subtle">{i + 1}</span>
                    <Initials name={r.name} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{r.name}</span>
                    {board === "month" && i < 3 && <Chip tone="accent">{[1000, 600, 300][i]} gems</Chip>}
                    <span className="w-20 text-right text-[13px] font-semibold tabular-nums text-foreground">{r.n} all in</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          {data.lastMonth && data.lastMonth.winners.length > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[12px] text-foreground-muted">
              <Check className="size-3.5 text-success" weight="bold" /> {DateTime.fromISO(`${data.lastMonth.month}-01`).toFormat("LLLL")} prizes paid to {data.lastMonth.winners.map((w) => w.name).join(", ")}
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Ambassadors" sub="3 friends: Ambassador · 10: Legend · 25: Hall of Fame. 5+ show up in Guide picks." icon={<Users className="size-4" />}>
          {data.ambassadors.length === 0 ? (
            <Empty>No inviters yet.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--admin-line)]">
              {data.ambassadors.slice(0, 12).map((a) => (
                <li key={a.id}>
                  <button onClick={() => openUser(a.id)} className="flex w-full items-center gap-3 py-2 text-left">
                    <Initials name={a.name} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{a.name}</span>
                    {a.role ? <Chip tone={a.role === "Ambassador" ? "accent" : "warn"}>{a.role}</Chip> : <Chip>{3 - a.paid} to go</Chip>}
                    <span className="w-16 text-right text-[13px] tabular-nums text-foreground-muted">{a.paid} all in</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent invites" sub="Newest first" icon={<Gift className="size-4" />}>
          {data.recent.length === 0 ? (
            <Empty>Nobody has joined with an invite link yet.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--admin-line)]">
              {data.recent.slice(0, 12).map((r) => (
                <li key={r.id}>
                  <button onClick={() => openUser(r.id)} className="flex w-full items-center gap-3 py-2 text-left">
                    <Initials name={r.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-foreground">{r.name}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">
                        invited by {r.byName} · {timeAgo(r.at)}
                      </span>
                    </span>
                    {r.blocked ? <Chip tone="bad">Blocked</Chip> : r.paid ? <Chip tone="good">All in</Chip> : r.canvas ? <Chip tone="warn">{Math.min(r.days, data.activeDays)}/{data.activeDays} days</Chip> : <Chip>No Canvas</Chip>}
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
