"use client";

import { useMemo } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, ChevronRight, UserPlus } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { Fluent } from "@/components/rewards/fluent";
import { Cane } from "@/components/rewards/holiday-tab";
import { RewardAvatar } from "@/components/rewards/parts";
import { ArtFit } from "@/components/rewards/item-art";
import { DailyChest } from "@/components/rewards/shop-home";
import { Bar, QuestRing, RushBanner, hoursLeft, type Go } from "@/components/rewards/home";
import { useLeague } from "@/lib/use-league";
import { useInviteGems } from "@/lib/use-invite-gems";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { itemById } from "@/lib/rewards/catalog";
import { SEASON, passState } from "@/lib/rewards/pass";
import type { FriendsOverview } from "@/lib/friends";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Progress: how you're doing, as one calm scroll, the way Apple Fitness
 * shows a day. Today's quests first, then your streak and the season, then
 * the people you're doing it with, then what you're close to earning. Each
 * card says what it is in a line and opens its own page with "See all".
 */

type R = ReturnType<typeof useRewards>;

/** A card with a title, a line on what it is, and the page it opens. */
function Section({ title, detail, onMore, more = "See all", className, children }: { title: string; detail?: React.ReactNode; onMore?: () => void; more?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("glass rw-card flex flex-col p-4 sm:p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
          {detail && <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">{detail}</p>}
        </div>
        {onMore && (
          <button type="button" onClick={onMore} className="hover-surface group -mr-2 -mt-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
            {more}
            <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function ProgressPage({ r, go, name }: { r: R; go: Go; name: string }) {
  const p = r.progress!;
  const done = p.quests.filter((q) => q.done).length;
  const left = p.quests.length - done;
  const first = name.split(" ")[0];
  const today = DateTime.fromISO(p.today);

  return (
    <div className="flex flex-col gap-4">
      <RushBanner r={r} />

      {/* Today: three quests and the chest, the only things that reset daily. */}
      <section className="glass rw-card rw-hero relative overflow-hidden p-4 sm:p-6">
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-foreground-muted">{today.toFormat("cccc, LLLL d")}</p>
            <h2 className="mt-1 text-[26px] font-semibold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-[30px]">
              {left === 0 ? `All done today${first ? `, ${first}` : ""}` : `${left} ${left === 1 ? "quest" : "quests"} to go`}
            </h2>
            <p className="mt-1.5 text-[14px] text-foreground-muted">
              {left === 0 ? `You earned the +${RULES.allQuestsXp} XP bonus.` : `Finish all three for a +${RULES.allQuestsXp} XP bonus.`} <span className="whitespace-nowrap">New ones in {hoursLeft().toLowerCase()}.</span>
            </p>
          </div>
        </div>
        <ul className="relative mt-4 grid gap-1.5 @min-[50rem]/rw:grid-cols-2">
          {p.quests.map((q, i) => (
            <motion.li key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: CALM_EASE, delay: 0.05 * i }} className="rw-quest flex items-center gap-3.5 px-3 py-2.5">
              <QuestRing value={q.progress} done={q.done} size={40} />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-[15px] font-semibold", q.done ? "text-foreground-muted" : "text-foreground")}>{q.title}</p>
                <p className="truncate text-[13px] text-foreground-muted">{q.done ? "Done" : q.hint}</p>
              </div>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums", q.done ? "bg-[var(--success)]/15 text-[var(--success)]" : "bg-overlay-hover text-foreground-muted")}>+{q.xp || RULES.questXp} XP</span>
            </motion.li>
          ))}
          <motion.li initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: CALM_EASE, delay: 0.15 }}>
            <DailyChest r={r} compact />
          </motion.li>
        </ul>
      </section>

      <div className="grid gap-4 @min-[44rem]/rw:grid-cols-2">
        <Streak r={r} />
        <Pass r={r} go={go} />
      </div>

      <div className="grid gap-4 @min-[44rem]/rw:grid-cols-2">
        <League go={go} />
        <Friends go={go} />
      </div>

      <Awards r={r} go={go} />

      {r.holiday && <Holidays r={r} go={go} />}
    </div>
  );
}

// ------------------------------------------------------------ streak

function Streak({ r }: { r: R }) {
  const p = r.progress!;
  const today = DateTime.fromISO(p.today);
  const weekStart = today.startOf("week");
  const active = new Set(p.activeDays);
  const frozen = new Set(r.state!.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = weekStart.plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccc"), on: active.has(key), ice: frozen.has(key), today: key === p.today };
  });
  return (
    <Section title="Streak" detail={p.streak === 0 ? "Finish anything today to start one." : p.streakAtRisk ? "Finish one thing today to keep it." : `Your best is ${p.longestStreak}. Weekends never break it.`}>
      <div className="flex items-center gap-3">
        <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-11 w-8 shrink-0" />
        <p className="min-w-0 flex-1 text-[28px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
          <AnimatedNumber value={p.streak} /> <span className="text-[15px] font-semibold text-foreground-muted">{p.streak === 1 ? "day" : "days"}</span>
        </p>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground-muted" title="A freeze covers a school day you miss">
          <Crystal className="size-4" />
          {r.state!.freezes} {r.state!.freezes === 1 ? "freeze" : "freezes"}
        </span>
      </div>
      <ol className="mt-auto grid grid-cols-7 gap-1 pt-4">
        {week.map((d) => (
          <li key={d.key} className="flex flex-col items-center gap-1.5">
            <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label.slice(0, 1)}</span>
            <span className={cn("grid size-8 place-items-center rounded-full", d.on ? "rw-day-on" : d.ice ? "bg-sky-400/25" : d.today ? "rw-day-today" : "bg-overlay-hover")}>
              {d.on ? <Check className="size-4" weight="bold" /> : d.ice ? <Crystal className="size-4" /> : null}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

// ------------------------------------------------------------ pass

function Pass({ r, go }: { r: R; go: Go }) {
  const { data: me } = useMe();
  const p = r.progress!;
  const st = passState(p.events, me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : null;
  const ready = SEASON.tiers.filter((t) => t.n <= st.tier && ((t.free && !mine?.free.includes(t.n)) || (mine?.premium && !mine.paid.includes(t.n)))).length;
  const finished = st.tier >= SEASON.tiers.length;
  const next = SEASON.tiers.find((t) => t.n > st.tier && t.free);
  const item = next?.free?.item ? itemById(next.free.item) : null;
  return (
    <Section title="Docket Pass" detail={`${SEASON.name}. Every XP you earn moves you along.`} onMore={() => go("pass")}>
      <p className="text-[28px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
        {finished ? "All done" : <>Tier {st.tier} <span className="text-[15px] font-semibold text-foreground-muted">of {SEASON.tiers.length}</span></>}
      </p>
      {!finished && <Bar value={st.into} label={`${st.toNext} XP to go`} className="mt-3" tall={false} />}
      <div className="mt-auto pt-4">
        {ready > 0 ? (
          <button type="button" onClick={() => go("pass")} className="rw-btn h-10 w-full text-[14px]">Claim {ready} {ready === 1 ? "reward" : "rewards"}</button>
        ) : next?.free ? (
          <button type="button" onClick={() => go("pass")} className="rw-quest flex w-full items-center gap-3 px-3 py-2 text-left">
            <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px]">
              {item ? <ArtFit still scale="0.5" item={item} size="md" /> : next.free.gems ? <Gem className="size-6" /> : <Crystal className="size-6" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-foreground-muted">Next, at tier {next.n}</span>
              <span className="block truncate text-[14px] font-semibold text-foreground">{item ? item.name : next.free.gems ? `${next.free.gems} gems` : "A streak freeze"}</span>
            </span>
          </button>
        ) : null}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------ league

function League({ go }: { go: Go }) {
  const { league, join, isLoading } = useLeague(true);
  const tier = league?.joined ? LEAGUES[league.tier] ?? LEAGUES[0] : LEAGUES[2];
  const rows = useMemo(() => {
    if (!league?.joined) return [];
    const top = league.standings.slice(0, 3);
    const you = league.standings.find((s) => s.you);
    return you && !top.includes(you) ? [...top, you] : top;
  }, [league]);
  const days = league?.endsAt ? Math.max(0, Math.ceil(DateTime.fromISO(league.endsAt).diff(DateTime.now(), "days").days)) : null;
  return (
    <Section
      title={league?.joined ? `${league.tierName} League` : "Weekly League"}
      detail={league?.joined ? (days != null ? `This week's ranking ends in ${days} ${days === 1 ? "day" : "days"}.` : "This week's ranking.") : "A friendly weekly ranking. Only real work counts."}
      onMore={() => go("league")}
    >
      {isLoading && !league ? (
        <div className="h-32 animate-pulse rounded-[14px] bg-overlay-hover" />
      ) : league?.joined ? (
        <>
        <div className="mb-3 flex items-center gap-3">
          <LeagueBadge from={tier.from} to={tier.to} size={44} />
          <p className="min-w-0 flex-1 text-[28px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
            #{league.rank} <span className="text-[15px] font-semibold text-foreground-muted">of {league.size}</span>
          </p>
          <span className="shrink-0 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground-muted">{league.xp.toLocaleString()} XP this week</span>
        </div>
        <ol className="mt-auto flex flex-col">
          {rows.map((s, i) => (
            <li key={s.rank + s.name} className={cn("flex items-center gap-3 rounded-[12px] px-2 py-2", s.you && "bg-accent-soft", i > 0 && !s.you && "rw-sep")}>
              <span className={cn("w-5 text-center text-[13px] font-bold tabular-nums", s.rank <= 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{s.rank}</span>
              <RewardAvatar initials={s.name.slice(0, 1)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className="size-8 text-[12px]" />
              <span className={cn("min-w-0 flex-1 truncate text-[14px] font-semibold", s.you ? "text-accent" : "text-foreground")}>{s.you ? "You" : s.name}</span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">{s.xp.toLocaleString()} XP</span>
            </li>
          ))}
          {rows.length === 0 && <li className="px-2 py-3 text-[14px] text-foreground-muted">Finish something this week to climb.</li>}
        </ol>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center gap-3 py-2 text-center">
          <LeagueBadge from={tier.from} to={tier.to} size={56} />
          <button type="button" onClick={() => void join()} className="rw-btn mt-auto h-10 w-full text-[14px]">Join the league</button>
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------ friends

function Friends({ go }: { go: Go }) {
  const { data } = useSWR<FriendsOverview>("/api/friends", fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const gems = useInviteGems().gems;
  const friends = data ? [...data.friends].sort((a, b) => b.weekXp - a.weekXp).slice(0, 3) : [];
  const asks = data?.incoming.length ?? 0;
  return (
    <Section
      title="Friends"
      detail={!data ? " " : data.friends.length ? `${data.friends.length} ${data.friends.length === 1 ? "friend" : "friends"}${asks ? `, ${asks} new ${asks === 1 ? "request" : "requests"}` : ""}.` : `Planning is easier together. You both get ${gems} gems when a friend joins.`}
      onMore={() => go("invite")}
    >
      {!data ? (
        <div className="h-32 animate-pulse rounded-[14px] bg-overlay-hover" />
      ) : friends.length ? (
        <ul className="flex flex-col">
          {friends.map((f, i) => (
            <li key={f.userId} className={cn("flex items-center gap-3 px-2 py-2", i > 0 && "rw-sep")}>
              <RewardAvatar initials={f.name.slice(0, 1)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-8 text-[12px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-foreground">{f.name}</span>
                <span className="block truncate text-[12px] text-foreground-muted">{f.doneToday ? "Did something today" : "Nothing yet today"}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold tabular-nums text-foreground-muted"><Flame state={f.streak ? "lit" : "out"} className="h-4 w-3" />{f.streak}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 items-center justify-center py-2">
          <Fluent name="revolving-hearts" className="size-14" />
        </div>
      )}
      {data && (
        <div className="mt-auto flex gap-2 pt-3">
          <button type="button" onClick={() => go("refer")} className="rw-btn h-10 flex-1 text-[14px]"><UserPlus className="size-4" weight="bold" /> Invite</button>
          <button type="button" onClick={() => go("compete")} className="rw-btn rw-btn-ghost h-10 flex-1 text-[14px]">Style contest</button>
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------ awards

function Awards({ r, go }: { r: R; go: Go }) {
  const p = r.progress!;
  const earned = p.badges.filter((b) => b.earned).length;
  const close = useMemo(() => p.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 4), [p.badges]);
  return (
    <Section title="Awards" detail={`${earned} of ${p.badges.length} earned. Each one pays gems. These are the closest.`} onMore={() => go("badges")}>
      {close.length ? (
        <ul className="grid grid-cols-2 gap-2 @min-[44rem]/rw:grid-cols-4">
          {close.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => go("badges")} className="rw-quest flex h-full w-full items-center gap-3 px-3 py-3 text-left max-[400px]:flex-col max-[400px]:items-start">
                <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{b.name}</span>
                  <span className="flex items-center gap-1 text-[12px] tabular-nums text-foreground-muted">{Math.max(0, b.goal - b.value)} to go · <Gem className="size-3" />{b.bonus}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-foreground-muted">You&apos;ve earned every award there is.</p>
      )}
    </Section>
  );
}

// ------------------------------------------------------------ holidays

function Holidays({ r, go }: { r: R; go: Go }) {
  const h = r.holiday!;
  const doors = h.doors.filter((d) => d.state === "ready").length;
  const rows = [
    { tab: "advent", title: "Advent calendar", detail: doors ? `${doors} ${doors === 1 ? "door" : "doors"} ready to open` : "A new door every day", art: <Fluent name="wrapped-gift" className="size-8" /> },
    { tab: "market", title: "Winter Market", detail: `${h.balance.toLocaleString()} candy canes to spend`, art: <Cane className="size-8" /> },
  ];
  return (
    <Section title="Holidays" detail="Here for the season. Candy canes come from the calendar and from finishing work.">
      <div className="grid gap-2 @min-[44rem]/rw:grid-cols-2">
        {rows.map((row) => (
          <button key={row.tab} type="button" onClick={() => go(row.tab)} className="rw-quest group flex items-center gap-3 px-3 py-3 text-left">
            <span className="grid size-10 shrink-0 place-items-center">{row.art}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-foreground">{row.title}</span>
              <span className="block truncate text-[13px] text-foreground-muted">{row.detail}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    </Section>
  );
}
