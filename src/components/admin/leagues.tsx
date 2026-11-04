"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Eye } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { LEAGUES } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Initials, timeAgo } from "@/components/admin/ui";

/*
 * Every league this week, from Diamond down: each group's live standings
 * with full names, the promotion and demotion lines, and owner moves to
 * bump anyone a league up or down.
 */

type Board = { tier: number; tierName: string; grp: number; up: number; down: number; members: { userId: string; name: string; xp: number; updatedAt: string }[] };
type Data = { week: string | null; boards: Board[] };

export function LeaguesSection({ openUser }: { openUser: (id: string) => void }) {
  const { data, mutate } = useSWR<Data>("/api/admin/leagues", fetcher, { refreshInterval: 60_000 });
  const [tier, setTier] = useState<number | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  if (!data) return <div className="h-96 animate-pulse rounded-[20px] bg-overlay-hover" />;
  if (!data.week || !data.boards.length) return <Empty>Nobody is in a league yet. Leagues start once students with Rewards on use Docket this week.</Empty>;

  const tiers = [...new Set(data.boards.map((b) => b.tier))].sort((a, b) => b - a);
  const boards = data.boards.filter((b) => tier === "all" || b.tier === tier);
  const players = data.boards.reduce((a, b) => a + b.members.length, 0);
  const leader = data.boards.flatMap((b) => b.members.map((m) => ({ ...m, tierName: b.tierName }))).sort((a, b) => b.xp - a.xp)[0];

  async function move(userId: string, name: string, delta: 1 | -1) {
    setBusy(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "league", delta }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't move them");
      toast.success(`${name.split(" ")[0]} moved ${delta > 0 ? "up" : "down"} a league`);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't move them");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
        Week of <b className="text-foreground">{data.week}</b> · {players} players in {data.boards.length} group{data.boards.length === 1 ? "" : "s"}
        {leader && <>· top of everything: <b className="text-foreground">{leader.name}</b> with {leader.xp} XP in {leader.tierName}</>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setTier("all")} className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", tier === "all" ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted")}>All leagues</button>
        {tiers.map((t) => (
          <button key={t} onClick={() => setTier(t)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold", tier === t ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted")}>
            <span className="size-2.5 rounded-full" style={{ background: `linear-gradient(135deg, ${LEAGUES[t].from}, ${LEAGUES[t].to})` }} />
            {LEAGUES[t].name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {boards.map((b) => (
          <Card
            key={`${b.tier}:${b.grp}`}
            title={
              <span className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: `linear-gradient(135deg, ${LEAGUES[b.tier]?.from}, ${LEAGUES[b.tier]?.to})` }} />
                {b.tierName}{data.boards.filter((x) => x.tier === b.tier).length > 1 ? ` · group ${b.grp + 1}` : ""}
              </span>
            }
            action={<span className="text-[11px] text-foreground-subtle">top {b.up} go up{b.down ? `, bottom ${b.down} go down` : ""}</span>}
          >
            <ol className="flex flex-col">
              {b.members.map((m, i) => {
                const rank = i + 1;
                const promo = rank <= b.up;
                const demo = b.down > 0 && rank > b.members.length - b.down;
                return (
                  <li key={m.userId}>
                    {rank === b.up + 1 && b.up > 0 && <Divider label="promotion line" tone="good" />}
                    {demo && rank === b.members.length - b.down + 1 && <Divider label="demotion line" tone="bad" />}
                    <div className="group flex items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 hover:bg-overlay-hover">
                      <span className={cn("w-6 text-right text-[13px] font-semibold tabular-nums", promo ? "text-success" : demo ? "text-danger" : "text-foreground-subtle")}>{rank}</span>
                      <Initials name={m.name} className="size-7 text-[11px]" />
                      <button onClick={() => openUser(m.userId)} className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-foreground hover:underline">{m.name}</button>
                      <span className="hidden text-[11px] text-foreground-subtle group-hover:inline">{new Date(m.updatedAt).getTime() > 0 ? `counted ${timeAgo(m.updatedAt)}` : "not counted yet"}</span>
                      <Chip tone={promo ? "good" : demo ? "bad" : "neutral"}>{m.xp} XP</Chip>
                      <span className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button disabled={busy === m.userId} onClick={() => void move(m.userId, m.name, 1)} aria-label={`Move ${m.name} up a league`} className="flex size-6 items-center justify-center rounded-full bg-overlay-hover hover:text-success"><ArrowUp className="size-3" /></button>
                        <button disabled={busy === m.userId} onClick={() => void move(m.userId, m.name, -1)} aria-label={`Move ${m.name} down a league`} className="flex size-6 items-center justify-center rounded-full bg-overlay-hover hover:text-danger"><ArrowDown className="size-3" /></button>
                        <button onClick={() => openUser(m.userId)} aria-label={`Open ${m.name}`} className="flex size-6 items-center justify-center rounded-full bg-overlay-hover"><Eye className="size-3" /></button>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        ))}
      </div>
      <p className="text-[12px] text-foreground-subtle">{"XP is counted when a student opens their league, so someone who hasn't looked this week can show less than they've earned. Moving someone takes effect on this week's board and tells them if it's a promotion."}</p>
    </div>
  );
}

function Divider({ label, tone }: { label: string; tone: "good" | "bad" }) {
  return (
    <div className={cn("my-1 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-[0.08em]", tone === "good" ? "text-success" : "text-danger")}>
      <span className="h-px flex-1 bg-current opacity-30" /> {label} <span className="h-px flex-1 bg-current opacity-30" />
    </div>
  );
}
