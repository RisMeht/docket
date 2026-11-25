"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Crown, Heart, Lock, Star, UserPlus, Users, Zap } from "@/components/icons";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { RewardAvatar } from "@/components/rewards/parts";
import { Gem } from "@/components/rewards/art";
import { RACE } from "@/lib/friends-rules";
import { STYLE } from "@/lib/rewards/style-contest";
import { playFx } from "@/lib/rewards/fx";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { FriendsOverview } from "@/lib/friends";
import type { StyleView } from "@/lib/rewards/style-contest-server";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;
type Go = (tab: string) => void;

const left = (iso: string | null) => {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
};
const burst = () => playFx("fx-confetti", window.innerWidth / 2, window.innerHeight / 3);

/* ------------------------------------------------------- Style contest */

function Podium({ last }: { last: NonNullable<StyleView["last"]> }) {
  const order = [2, 1, 3].map((n) => last.podium.find((p) => p.place === n)).filter((p): p is NonNullable<typeof p> => !!p);
  if (!order.length) return <p className="text-[14px] text-foreground-muted">Nobody got votes last time. Be the first on the podium this week.</p>;
  return (
    <div className="flex items-end justify-center gap-2 sm:gap-4">
      {order.map((p) => (
        <div key={p.place} className="flex w-[96px] flex-col items-center sm:w-[120px]">
          <span className={cn("relative block overflow-hidden rounded-[22px] shadow-md", p.place === 1 ? "size-20 sm:size-24" : "size-16 sm:size-20", p.you && "ring-2 ring-accent")}>
            <AvatarArt config={p.avatar} className="size-full" />
          </span>
          <span className="mt-1 max-w-full truncate text-[13px] font-semibold text-foreground">{p.you ? "You" : p.name}</span>
          <span className="text-[12px] tabular-nums text-foreground-muted">{p.votes} {p.votes === 1 ? "vote" : "votes"}</span>
          <span className={cn("mt-1.5 grid w-full place-items-center rounded-t-[14px] text-[22px] font-black text-white", p.place === 1 ? "h-20 bg-gradient-to-b from-amber-300 to-amber-500" : p.place === 2 ? "h-14 bg-gradient-to-b from-slate-300 to-slate-400" : "h-10 bg-gradient-to-b from-orange-300 to-orange-500")}>{p.place}</span>
        </div>
      ))}
    </div>
  );
}

function StyleContest({ r, go }: { r: R; go: Go }) {
  const { data, mutate } = useSWR<StyleView>("/api/rewards/style", fetcher, { revalidateOnFocus: true });
  const [busy, setBusy] = useState(false);
  const celebrated = useRef(false);
  useEffect(() => {
    if (!data?.paidNow || celebrated.current) return;
    celebrated.current = true;
    burst();
    toast.success(data.paidNow.place === 1 ? "You won last week's style contest!" : `${data.paidNow.place === 2 ? "2nd" : "3rd"} place in last week's style contest`, { description: `+${data.paidNow.gems} gems${data.paidNow.place === 1 ? " and the Champion rosette" : ""}` });
    void r.retry();
  }, [data, r]);

  async function send(body: unknown, ok?: string) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/rewards/style", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "That didn't work");
      await mutate(j as StyleView, { revalidate: false });
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(false);
    }
  }
  function vote(id: string) {
    if (!data) return;
    const on = data.myVotes.includes(id);
    if (!on && data.votesLeft <= 0) return toast("You've used your 3 votes", { description: "Tap a heart to take one back." });
    const ids = on ? data.myVotes.filter((x) => x !== id) : [...data.myVotes, id];
    void mutate({ ...data, myVotes: ids, votesLeft: STYLE.votes - ids.length, entries: data.entries.map((e) => (e.userId === id ? { ...e, voted: !on } : e)) }, { revalidate: false });
    void send({ type: "vote", ids });
  }

  if (!data) return <div className="h-72 animate-pulse rounded-[26px] bg-overlay-hover" />;
  const others = data.entries.filter((e) => !e.you);
  return (
    <section className="glass rw-card overflow-hidden">
      <div className="relative overflow-hidden p-5 sm:p-6" style={{ background: "linear-gradient(135deg, color-mix(in srgb, #ec4899 22%, transparent), color-mix(in srgb, #8b5cf6 22%, transparent))" }}>
        <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-foreground-muted">Weekly style contest · your League group</p>
        <h2 className="mt-1 text-[32px] font-bold leading-none tracking-[-0.04em] text-foreground sm:text-[40px]">{data.theme.name}</h2>
        <p className="mt-1.5 max-w-[46ch] text-[15px] text-foreground-muted">{data.theme.hint}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold">
          {data.endsAt && <span className="rounded-full bg-surface/80 px-3 py-1 text-foreground">Ends in {left(data.endsAt)}</span>}
          <span className="rounded-full bg-surface/80 px-3 py-1 text-foreground">Prizes: <Gem className="inline size-3.5" /> {STYLE.prizes.join(" / ")}</span>
          <span className="rounded-full bg-surface/80 px-3 py-1 text-foreground">Winner gets the Champion rosette</span>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-4 sm:p-5">
        {!data.open ? (
          <div className="flex items-center gap-3 rounded-[18px] bg-overlay-hover p-4 text-[14px] text-foreground-muted">
            <Lock className="size-5 shrink-0" />
            <span>The contest runs inside your League group. Once you&apos;re on this week&apos;s board (finish something this week), you can enter and vote.</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-overlay-hover p-3">
            <span className="block size-20 shrink-0 overflow-hidden rounded-[20px] shadow-sm"><AvatarArt config={r.avatar} className="size-full" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-foreground">{data.entered ? "You're in" : r.avatar ? "Enter your avatar" : "Make your avatar to enter"}</p>
              <p className="text-[13px] text-foreground-muted">{data.entered ? "Changed your look? Update your entry. Votes stay." : "Your group sees your avatar and your first name."}</p>
            </div>
            <div className="flex gap-2">
              {!r.avatar ? (
                <button type="button" onClick={() => go("avatar")} className="rw-btn h-10 px-4 text-[14px]">Make avatar</button>
              ) : (
                <>
                  <button type="button" disabled={busy} onClick={() => void send({ type: "enter" }, data.entered ? "Entry updated" : "You're in the contest").then(() => !data.entered && burst())} className="rw-btn h-10 px-4 text-[14px]">{data.entered ? "Update entry" : "Enter"}</button>
                  {data.entered && <button type="button" disabled={busy} onClick={() => void send({ type: "leave" }, "Entry removed")} className="rw-btn rw-btn-ghost h-10 px-3 text-[14px]">Leave</button>}
                </>
              )}
            </div>
          </div>
        )}

        {data.open && (
          <div>
            <div className="mb-2 flex items-end justify-between gap-3">
              <h3 className="text-[17px] font-semibold text-foreground">Vote for your favorites</h3>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-foreground-muted">
                {Array.from({ length: STYLE.votes }, (_, i) => <Heart key={i} className={cn("size-4", i < data.votesLeft ? "text-rose-500" : "text-foreground-subtle")} weight={i < data.votesLeft ? "bold" : "linear"} />)}
                <span className="ml-1">{data.votesLeft} left</span>
              </span>
            </div>
            {others.length === 0 ? (
              <p className="rounded-[18px] bg-overlay-hover p-4 text-[14px] text-foreground-muted">No other entries yet. Enter yours and check back: your group has all week.</p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5">
                {others.map((e) => (
                  <li key={e.userId}>
                    <button type="button" onClick={() => vote(e.userId)} aria-pressed={e.voted} aria-label={`${e.voted ? "Take back vote for" : "Vote for"} ${e.name}`} className={cn("group relative flex w-full flex-col overflow-hidden rounded-[20px] bg-surface/70 text-left ring-1 transition-[transform,box-shadow] active:scale-[0.97]", e.voted ? "ring-2 ring-rose-500 shadow-[0_12px_28px_-18px_rgba(244,63,94,0.8)]" : "ring-[var(--hairline)]")}>
                      <AvatarArt config={e.avatar} className="aspect-square w-full" />
                      <span className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="truncate text-[13px] font-semibold text-foreground">{e.name}</span>
                        <motion.span animate={e.voted ? { scale: [1, 1.35, 1] } : { scale: 1 }} transition={{ duration: 0.3 }}>
                          <Heart className={cn("size-5", e.voted ? "text-rose-500" : "text-foreground-subtle group-hover:text-rose-400")} weight={e.voted ? "bold" : "linear"} />
                        </motion.span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[12px] text-foreground-muted">Votes stay secret until the week ends. You can&apos;t vote for yourself, and you can move your votes any time.</p>
          </div>
        )}

        {data.last && (
          <div className="rounded-[20px] bg-overlay-hover p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-[15px] font-semibold text-foreground"><Star className="size-4" /> Last time: {data.last.theme}</h3>
            <Podium last={data.last} />
            <p className="mt-3 text-center text-[13px] text-foreground-muted">{data.last.mine.place ? `You placed ${data.last.mine.place === 1 ? "1st" : data.last.mine.place === 2 ? "2nd" : "3rd"} and won ${data.last.mine.gems} gems.` : `You got ${data.last.mine.votes} ${data.last.mine.votes === 1 ? "vote" : "votes"}.`}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/* --------------------------------------------------------- Friend races */

async function friendPost(body: unknown) {
  const res = await fetch("/api/friends", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? "That didn't work");
}

function RaceBar({ label, n, goal, color }: { label: string; n: number; goal: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-[12px] font-semibold">
      <span className="w-12 shrink-0 truncate text-foreground-muted">{label}</span>
      <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
        <motion.span className="absolute inset-y-0 left-0 rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (n / goal) * 100)}%` }} transition={{ duration: 0.6 }} />
      </span>
      <span className="w-9 shrink-0 text-right tabular-nums text-foreground">{n}/{goal}</span>
    </div>
  );
}

function FriendRaces({ go, data, refresh }: { go: Go; data: FriendsOverview | undefined; refresh: () => void }) {
  const [goal, setGoal] = useState<number>(RACE.goals[1]);
  const [busy, setBusy] = useState<string | null>(null);
  async function act(userId: string, step: "start" | "accept" | "decline" | "cancel", ok: string) {
    setBusy(userId);
    try {
      await friendPost({ action: "race", userId, step, ...(step === "start" ? { goal } : {}) });
      toast.success(ok);
      if (step === "accept") burst();
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="glass rw-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-[20px] font-bold tracking-[-0.02em] text-foreground"><Zap className="size-5" /> Friend races</h2>
          <p className="mt-1 max-w-[52ch] text-[14px] text-foreground-muted">Challenge a friend: first to finish the goal in {RACE.days} days wins {RACE.win} gems. Trying still earns {RACE.tried}. Nobody bets their own gems.</p>
        </div>
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Race goal">
          <span className="mr-1 text-[13px] font-semibold text-foreground-muted">First to</span>
          {RACE.goals.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={goal === g} onClick={() => setGoal(g)} className={cn("grid size-9 place-items-center rounded-full text-[14px] font-bold", goal === g ? "bg-accent text-white" : "bg-overlay-hover text-foreground")}>{g}</button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="mt-4 h-24 animate-pulse rounded-[18px] bg-overlay-hover" />
      ) : data.friends.length === 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[18px] bg-overlay-hover p-4">
          <Users className="size-5 text-foreground-muted" />
          <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">Races need a friend on Docket. Add one with their code or a link.</p>
          <button type="button" onClick={() => go("invite")} className="rw-btn h-10 px-4 text-[14px]"><UserPlus className="size-4" /> Add friends</button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {data.friends.map((f) => {
            const rc = f.race;
            const first = f.name.split(" ")[0];
            return (
              <li key={f.userId} className="flex flex-wrap items-center gap-3 rounded-[18px] bg-overlay-hover p-3">
                <RewardAvatar initials={f.name.slice(0, 1)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-11 text-[15px]" />
                <div className="min-w-[140px] flex-1">
                  <p className="text-[15px] font-semibold text-foreground">{f.name}</p>
                  <p className="text-[12px] text-foreground-muted">Races won: you {f.wins.mine} · {first} {f.wins.theirs}</p>
                  {rc?.phase === "on" && (
                    <div className="mt-2 flex flex-col gap-1.5">
                      <RaceBar label="You" n={rc.mine} goal={rc.goal} color="var(--accent)" />
                      <RaceBar label={first} n={rc.theirs} goal={rc.goal} color="#8b5cf6" />
                      <p className="text-[12px] text-foreground-muted">First to {rc.goal} · ends in {left(rc.endsAt)}</p>
                    </div>
                  )}
                  {rc?.phase === "done" && <p className="mt-1 text-[13px] font-semibold" style={{ color: rc.won ? "var(--success)" : undefined }}>{rc.won === true ? `You won ${rc.mine} to ${rc.theirs}` : rc.won === false ? `${first} won ${rc.theirs} to ${rc.mine}` : `Tie, ${rc.mine} to ${rc.theirs}`}{rc.gems ? ` · +${rc.gems} gems` : ""}</p>}
                  {rc?.phase === "invited" && <p className="mt-1 text-[13px] font-semibold text-foreground">{first} challenged you: first to {rc.goal}</p>}
                  {rc?.phase === "sent" && <p className="mt-1 text-[13px] text-foreground-muted">Waiting for {first} to accept (first to {rc.goal})</p>}
                </div>
                <div className="flex gap-2">
                  {rc?.phase === "invited" ? (
                    <>
                      <button type="button" disabled={busy === f.userId} onClick={() => void act(f.userId, "accept", "Race on! Go finish something")} className="rw-btn h-10 px-4 text-[14px]">Accept</button>
                      <button type="button" disabled={busy === f.userId} onClick={() => void act(f.userId, "decline", "Declined")} className="rw-btn rw-btn-ghost h-10 px-3 text-[14px]">Not now</button>
                    </>
                  ) : rc?.phase === "sent" ? (
                    <button type="button" disabled={busy === f.userId} onClick={() => void act(f.userId, "cancel", "Race called off")} className="rw-btn rw-btn-ghost h-10 px-3 text-[14px]">Call off</button>
                  ) : rc?.phase === "on" ? null : (
                    <button type="button" disabled={busy === f.userId} onClick={() => void act(f.userId, "start", `Challenge sent to ${first}`)} className="rw-btn h-10 px-4 text-[14px]">{rc?.phase === "done" ? "Rematch" : "Challenge"}</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* --------------------------------------------- Collections leaderboard */

function CollectorsBoard({ r, data, initials }: { r: R; data: FriendsOverview | undefined; initials: string }) {
  if (!data || data.friends.length === 0) return null;
  const rows = [
    { id: "me", name: "You", score: data.me.collection.score, items: data.me.collection.items, avatar: r.avatarPic ? r.avatar : null, icon: r.equipped.icon, frame: r.equipped.frame, initials, you: true },
    ...data.friends.map((f) => ({ id: f.userId, name: f.name, score: f.collection.score, items: f.collection.items, avatar: f.look.avatar ?? null, icon: f.look.icon, frame: f.look.frame, initials: f.name.slice(0, 1), you: false })),
  ].sort((a, b) => b.score - a.score);
  return (
    <section className="glass rw-card p-4 sm:p-5">
      <h2 className="flex items-center gap-1.5 text-[20px] font-bold tracking-[-0.02em] text-foreground"><Crown className="size-5" /> Top collectors among friends</h2>
      <p className="mt-1 text-[14px] text-foreground-muted">Rarer pieces count for more. Gift a friend something to help them climb.</p>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((x, i) => (
          <li key={x.id} className={cn("flex items-center gap-3 rounded-[16px] px-3 py-2", x.you ? "bg-accent-soft" : "bg-overlay-hover")}>
            <span className={cn("grid size-7 place-items-center rounded-full text-[13px] font-bold tabular-nums", i === 0 ? "bg-amber-400 text-black" : i === 1 ? "bg-slate-300 text-black" : i === 2 ? "bg-amber-700 text-white" : "text-foreground-muted")}>{i + 1}</span>
            <RewardAvatar initials={x.initials} icon={x.icon} frame={x.frame} avatar={x.avatar} className="size-9 text-[13px]" />
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{x.name}</span>
            <span className="text-[12px] tabular-nums text-foreground-muted">{x.items} pieces</span>
            <span className="w-14 text-right text-[15px] font-bold tabular-nums text-foreground">{x.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Shop, Compete: the style contest, friend races and the collectors board. */
export function Compete({ r, go, initials }: { r: R; go: Go; initials: string }) {
  const { data, mutate } = useSWR<FriendsOverview>("/api/friends", fetcher, { revalidateOnFocus: true });
  const celebrated = useRef(false);
  useEffect(() => {
    const won = data?.paidNow.filter((m) => m.race) ?? [];
    if (!won.length || celebrated.current) return;
    celebrated.current = true;
    for (const m of won) toast.success(`Race with ${m.name} is over`, { description: `You got ${m.gems} gems.` });
    burst();
    void r.retry();
  }, [data, r]);
  return (
    <div className="flex flex-col gap-4">
      <StyleContest r={r} go={go} />
      <FriendRaces go={go} data={data} refresh={() => void mutate()} />
      <CollectorsBoard r={r} data={data} initials={initials} />
    </div>
  );
}
