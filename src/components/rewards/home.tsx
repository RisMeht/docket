"use client";

import { useMemo } from "react";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, Clock, Settings, UserPlus, Zap } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, LevelShield, Medal, tierFor } from "@/components/rewards/art";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { Fluent } from "@/components/rewards/fluent";
import { Cane } from "@/components/rewards/holiday-tab";
import { Pet } from "@/components/rewards/pet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { useInviteGems } from "@/lib/use-invite-gems";
import { LEAGUES, RULES, type BadgeStatus } from "@/lib/rewards/engine";
import { BANNERS, itemById } from "@/lib/rewards/catalog";
import { GlowLight } from "@/components/rewards/glow-light";
import { nameStyle } from "@/components/rewards/item-art";
import { moodFor, stageFor } from "@/lib/rewards/pets";
import { SEASON, passState } from "@/lib/rewards/pass";
import { useMe } from "@/lib/hooks";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { DailyChest } from "@/components/rewards/shop-home";
import { Loadout } from "@/components/rewards/collection";

/*
 * Rewards, laid out like Duolingo: a main column (Quests, League, Shop,
 * Profile, Friends) and a right rail that always shows your numbers, your
 * league and today's quests. Bordered cards, thick progress bars with a
 * chest at the end, and chunky buttons that press down.
 */

type R = ReturnType<typeof useRewards>;
export type Go = (tab: string) => void;

// ------------------------------------------------------------ primitives

/** A treasure chest (our own drawing). Opens when the quest is done. */
/** A quest's reward: a wrapped gift, opened (a party popper) once it's done. */
export function Chest({ open = false, className }: { open?: boolean; className?: string }) {
  return <Fluent name={open ? "party-popper" : "wrapped-gift"} className={cn("shrink-0", !open && "opacity-90", className)} />;
}

/** A rounded progress bar in the accent, with an optional label beside it. */
export function Bar({ value, label, color, className, tall = true }: { value: number; label?: string; color?: string; className?: string; tall?: boolean }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("rw-bar min-w-0 flex-1", tall ? "h-2.5" : "h-1.5")} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
        <motion.span className="rw-bar-fill" style={color ? { background: color } : undefined} initial={reduce ? false : { width: 0 }} animate={{ width: `${pct > 0 ? Math.max(4, pct * 100) : 0}%` }} transition={{ duration: 0.7, ease: CALM_EASE }} />
      </div>
      {label && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{label}</span>}
    </div>
  );
}

/** A bordered card with a bold title and an uppercase link on the right. */
export function Card({ title, action, onAction, children, className, extra }: { title?: React.ReactNode; action?: string; onAction?: () => void; children: React.ReactNode; className?: string; extra?: React.ReactNode }) {
  return (
    <section className={cn("glass rw-card p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
          {extra}
          {action && onAction && (
            <button type="button" onClick={onAction} className="hover-surface -mr-2 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
              {action}
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

// ------------------------------------------------------------ you

/**
 * The top of Rewards: you. Your avatar (tap to dress it), your name and
 * level with the bar to the next one, and your three numbers as plain type.
 * Replaces the old row of stat chips; it's the one place your numbers live.
 */
export function PlayerHeader({ r, go, name, onSettings }: { r: R; go: Go; name: string; onSettings: () => void }) {
  const p = r.progress!;
  const reduce = useReducedMotion();
  const stat = "flex min-w-0 flex-col items-start justify-start rounded-[14px] px-3 py-1.5 text-left transition-colors hover:bg-overlay-hover [&>span:first-child]:h-7";
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-2 pt-2">
      <button type="button" onClick={() => go("avatar")} aria-label={r.avatar ? "Dress your avatar" : "Make your avatar"} className="group relative size-[76px] shrink-0 overflow-hidden rounded-[22px] bg-overlay-hover @min-[40rem]/rw:size-[88px]">
        {r.avatar ? (
          <AvatarArt config={r.avatar} bust className="size-full transition-transform duration-300 group-hover:scale-[1.05]" />
        ) : (
          <>
            <AvatarArt config={null} bust className="size-full opacity-60 grayscale" />
            <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-foreground py-0.5 text-center text-[11px] font-semibold text-background">Make yours</span>
          </>
        )}
      </button>
      <div className="min-w-[180px] flex-1">
        <p className="truncate text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">{name.split(" ")[0] || "You"}</p>
        <button type="button" onClick={() => go("me")} className="mt-1 block w-full max-w-[320px] text-left">
          <span className="flex items-baseline justify-between text-[13px] text-foreground-muted">
            <span><span className="font-semibold text-foreground">Level {p.level}</span> · {p.levelTitle}</span>
            <span className="tabular-nums">{(p.earned - p.levelFrom).toLocaleString()} / {(p.levelTo - p.levelFrom).toLocaleString()} XP</span>
          </span>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
            <motion.span className="block h-full origin-left rounded-full bg-accent" initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: Math.max(0.03, p.levelProgress) }} transition={{ duration: 0.8, ease: CALM_EASE }} />
          </span>
        </button>
      </div>
      <div className="flex items-start gap-0.5 max-[520px]:w-full">
        <button type="button" onClick={() => go("overview")} className={stat} aria-label={`${p.streak} day streak`}>
          <span className="flex items-center gap-1.5 text-[20px] font-semibold tabular-nums text-foreground"><Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-5 w-[15px]" /><AnimatedNumber value={p.streak} /></span>
          <span className="text-[12px] text-foreground-muted">{p.streakAtRisk ? "Finish one today" : "day streak"}</span>
        </button>
        <button type="button" onClick={() => go("shop")} className={stat} aria-label={`${r.balance} gems. Open the Shop`}>
          <span className="flex items-center gap-1.5 text-[20px] font-semibold tabular-nums text-foreground"><Gem className="size-[18px]" /><AnimatedNumber value={r.balance} /></span>
          <span className="text-[12px] text-foreground-muted">gems</span>
        </button>
        {r.holiday && (
          <button type="button" onClick={() => go("market")} className={stat} aria-label={`${r.holiday.balance} candy canes`}>
            <span className="flex items-center gap-1.5 text-[20px] font-semibold tabular-nums text-foreground"><Cane className="size-[18px]" />{r.holiday.balance}</span>
            <span className="text-[12px] text-foreground-muted">canes</span>
          </button>
        )}
        <button type="button" onClick={onSettings} aria-label="Rewards settings" className="hover-surface ml-auto grid size-10 shrink-0 place-items-center self-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-5" /></button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ stats bar

/** Streak, gems, candy canes and level: always one glance away. */
export function StatsBar({ r, go, className }: { r: R; go: Go; className?: string }) {
  const p = r.progress!;
  const stat = "hover-surface flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[16px] font-semibold tabular-nums";
  return (
    <div className={cn("flex min-w-0 items-center gap-0.5", className)}>
      <button type="button" onClick={() => go("overview")} className={cn(stat, p.streak ? "text-foreground" : "text-foreground-muted")} title={`${p.streak} day streak`} aria-label={`${p.streak} day streak`}>
        <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-6 w-[18px]" />
        <AnimatedNumber value={p.streak} />
      </button>
      <button type="button" onClick={() => go("shop")} className={cn(stat, "text-foreground")} title="Gems" aria-label={`${r.balance} gems. Open the Shop`}>
        <Gem className="size-5" />
        <AnimatedNumber value={r.balance} />
      </button>
      {r.holiday && (
        <button type="button" onClick={() => go("market")} className={cn(stat, "text-foreground")} title="Candy canes" aria-label={`${r.holiday.balance} candy canes. Open the Winter Market`}>
          <Cane className="size-5" />
          {r.holiday.balance}
        </button>
      )}
      <button type="button" onClick={() => go("me")} className={cn(stat, "text-foreground")} title={`Level ${p.level}, ${p.levelTitle}`} aria-label={`Level ${p.level}. Open your profile`}>
        <LevelShield level={p.level} size={24} />
        {p.level}
      </button>
    </div>
  );
}

// ------------------------------------------------------------ rail cards

export function LeagueCard({ go, className }: { go: Go; className?: string }) {
  const { league, join } = useLeague(true);
  const tier = league ? LEAGUES[league.tier] ?? LEAGUES[0] : null;
  return (
    <Card title={league?.joined ? `${league.tierName} League` : "Weekly League"} action="View league" onAction={() => go("league")} className={className}>
      <div className="flex items-center gap-4">
        <LeagueBadge from={(tier ?? LEAGUES[2]).from} to={(tier ?? LEAGUES[2]).to} size={52} />
        <div className="min-w-0 flex-1">
          {league?.joined ? (
            <>
              <p className="text-[16px] font-bold text-foreground">You&apos;re ranked #{league.rank}</p>
              <p className="text-[14px] leading-snug text-foreground-muted">{league.xp ? `${league.xp.toLocaleString()} XP this week so far.` : "Finish something this week to climb."}</p>
            </>
          ) : (
            <>
              <p className="text-[16px] font-bold text-foreground">Climb with other students</p>
              <p className="text-[14px] leading-snug text-foreground-muted">A friendly weekly ranking. Only real work counts.</p>
            </>
          )}
        </div>
      </div>
      {league && !league.joined && (
        <button type="button" onClick={() => void join()} className="rw-btn mt-4 w-full">Join the league</button>
      )}
    </Card>
  );
}

function hoursLeft() {
  const now = DateTime.now();
  const h = Math.ceil(now.endOf("day").diff(now, "hours").hours);
  return h <= 1 ? "Under an hour" : `${h} hours`;
}

/** A quest's progress as a ring that fills; a check when it's done. */
function QuestRing({ value, done, size = 40 }: { value: number; done: boolean; size?: number }) {
  const sw = size / 9, r = (size - sw) / 2, c = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? "var(--success)" : "none"} stroke="var(--overlay-hover-strong)" strokeWidth={done ? 0 : sw} />
        {!done && <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeLinecap="round" strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - Math.max(0.02, value)) }} transition={{ duration: 0.7, ease: CALM_EASE }} />}
      </svg>
      {done ? <Check className="absolute size-[45%] text-white" weight="bold" /> : <span className="absolute text-[11px] font-semibold tabular-nums text-foreground-muted" style={{ fontSize: size * 0.27 }}>{Math.round(value * 100)}</span>}
    </span>
  );
}

export function QuestsCard({ r, go, className }: { r: R; go: Go; className?: string }) {
  const p = r.progress!;
  return (
    <Card title="Daily quests" action="View all" onAction={() => go("overview")} className={className}>
      <ul className="flex flex-col gap-4">
        {p.quests.map((q) => (
          <li key={q.id} className="flex items-center gap-3">
            <QuestRing value={q.progress} done={q.done} size={38} />
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-[15px] font-semibold", q.done ? "text-foreground-muted line-through decoration-1" : "text-foreground")}>{q.title}</p>
              <p className="text-[12px] tabular-nums text-foreground-muted">+{q.xp || RULES.questXp} XP</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function InviteCard({ go, className }: { go: Go; className?: string }) {
  const gems = useInviteGems().gems;
  return (
    <Card className={className}>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-soft text-accent" aria-hidden><UserPlus className="size-5" weight="bold" /></span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">Invite your friends</h2>
          <p className="mt-0.5 text-[14px] leading-snug text-foreground-muted">Planning is easier together. You both get {gems} gems when they join.</p>
        </div>
      </div>
      <button type="button" onClick={() => go("refer")} className="rw-btn mt-4 w-full">Invite friends</button>
    </Card>
  );
}

/** The small print at the bottom of the rail. */
export function RailFooter({ openHow, openPrefs, turnOff, go }: { openHow: () => void; openPrefs: () => void; turnOff: () => void; go: Go }) {
  const link = "hover-surface rounded-full px-2.5 py-1.5 text-[13px] font-semibold text-foreground-muted hover:text-foreground";
  return (
    <nav aria-label="Rewards help" className="glass rw-card flex flex-wrap justify-center gap-0.5 p-1.5">
      <button type="button" onClick={openHow} className={link}>How XP works</button>
      <button type="button" onClick={openPrefs} className={link}>Settings</button>
      <button type="button" onClick={() => go("guide")} className={link}>Docket Guides</button>
      <button type="button" onClick={turnOff} className={link}>Turn off Rewards</button>
    </nav>
  );
}

// ------------------------------------------------------------ Home

export function HomePage({ r, go, name }: { r: R; go: Go; name: string }) {
  const p = r.progress!;
  const { data: me } = useMe();
  const { league } = useLeague(true);
  const done = p.quests.filter((q) => q.done).length;
  const first = name.split(" ")[0];

  const today = DateTime.fromISO(p.today);
  const weekStart = today.startOf("week");
  const active = new Set(p.activeDays);
  const frozen = new Set(r.state!.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = weekStart.plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccc"), on: active.has(key), ice: frozen.has(key), today: key === p.today, future: key > p.today };
  });

  const next = useMemo(() => p.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal)[0] ?? null, [p.badges]);
  const pass = passState(p.events, me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : null;
  const passReady = SEASON.tiers.filter((t) => t.n <= pass.tier && ((t.free && !mine?.free.includes(t.n)) || (mine?.premium && !mine.paid.includes(t.n)))).length;
  const passDone = pass.tier >= SEASON.tiers.length;
  const pet = r.equipped.pet;
  const petSince = pet ? Math.max(0, p.earned - (r.prefs.pets?.[pet] ?? p.earned)) : 0;
  const petStage = pet ? stageFor(petSince) : null;
  const doors = r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0;
  const tier = league?.joined ? LEAGUES[league.tier] ?? LEAGUES[0] : null;
  const left = 3 - done;

  return (
    <div className="flex flex-col gap-4">
      {r.holiday && (
        <button type="button" onClick={() => go("advent")} className="glass rw-card rw-notice group flex items-center gap-3 px-4 py-3 text-left">
          <Cane className="size-7 shrink-0" />
          <span className="min-w-0 flex-1 text-[14px] text-foreground-muted"><b className="font-semibold text-foreground">Holidays on Docket.</b> {r.holiday.balance.toLocaleString()} candy canes{doors ? `, ${doors} advent ${doors === 1 ? "door" : "doors"} ready` : ""}.</span>
          <span className="flex shrink-0 items-center gap-0.5 text-[14px] font-semibold text-accent">{doors ? "Open" : "Visit"}<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
        </button>
      )}
      <RushBanner r={r} />

      {/* Every day: three quests and the chest, side by side. */}
      <div className="grid gap-4 @min-[50rem]/rw:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rw-card rw-hero relative overflow-hidden p-5 sm:p-6">
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-foreground-muted">{today.toFormat("cccc, LLLL d")}</p>
              <h2 className="mt-1 text-[26px] font-semibold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-[30px]">
                {left === 0 ? `All done today${first ? `, ${first}` : ""}` : `${left} ${left === 1 ? "quest" : "quests"} to go`}
              </h2>
              <p className="mt-1.5 text-[14px] text-foreground-muted">
                {left === 0 ? `You earned the +${RULES.allQuestsXp} XP bonus.` : `All three add a +${RULES.allQuestsXp} XP bonus.`} <span className="whitespace-nowrap">New quests in {hoursLeft().toLowerCase()}.</span>
              </p>
            </div>
            <Chest open={left === 0} className="size-16 shrink-0 sm:size-[72px]" />
          </div>
          <ul className="relative mt-5 flex flex-col gap-1">
            {p.quests.map((q, i) => (
              <motion.li key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: CALM_EASE, delay: 0.05 * i }} className="rw-quest flex items-center gap-3.5 rounded-[18px] px-3 py-3">
                <QuestRing value={q.progress} done={q.done} size={40} />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-[15px] font-semibold", q.done ? "text-foreground-muted" : "text-foreground")}>{q.title}</p>
                  <p className="truncate text-[13px] text-foreground-muted">{q.done ? "Done" : q.hint}</p>
                </div>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums", q.done ? "bg-[var(--success)]/15 text-[var(--success)]" : "bg-overlay-hover text-foreground-muted")}>+{q.xp || RULES.questXp} XP</span>
              </motion.li>
            ))}
          </ul>
        </section>
        <DailyChest r={r} />
      </div>

      {/* Your streak and the season. */}
      <div className="grid gap-4 @min-[50rem]/rw:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rw-card p-5">
          <div className="flex items-center gap-4">
            <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-12 w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[24px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground"><AnimatedNumber value={p.streak} /> <span className="text-[15px] font-semibold text-foreground-muted">day streak</span></p>
              <p className="mt-1 text-[13px] text-foreground-muted">{p.streak === 0 ? "Finish anything today to start one." : p.streakAtRisk ? "Finish one thing today to keep it going." : `Best ${p.longestStreak}. Weekends never break it.`}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground-muted" title="Streak freezes cover a missed school day">
              <Crystal className="size-4" />{r.state!.freezes} of {r.maxFreezes}
            </span>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1">
            {week.map((d) => (
              <li key={d.key} className="flex flex-col items-center gap-1.5">
                <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label.slice(0, 1)}</span>
                <span className={cn("rw-day grid size-8 place-items-center rounded-full", d.on ? "rw-day-on" : d.ice ? "bg-sky-400/25" : d.today ? "rw-day-today" : "bg-overlay-hover")}>
                  {d.on ? <Check className="size-4" weight="bold" /> : d.ice ? <Crystal className="size-4" /> : null}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <button type="button" onClick={() => go("pass")} className="glass rw-card group flex flex-col p-5 text-left">
          <span className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-foreground-muted">Docket Pass · {SEASON.name}</span>
            <ChevronRight className="size-4 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[24px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">{passDone ? "Done" : `Tier ${pass.tier}`}</span>
            {!passDone && <span className="text-[15px] font-semibold text-foreground-muted">of {SEASON.tiers.length}</span>}
          </span>
          <Bar value={passDone ? 1 : pass.into} label={passDone ? undefined : `${pass.toNext} XP`} className="mt-auto pt-4" tall={false} />
          {passReady > 0 && <span className="rw-btn mt-3 h-10 w-full text-[14px]">Claim {passReady} {passReady === 1 ? "reward" : "rewards"}</span>}
        </button>
      </div>

      {/* Keep going: one glance each, tap for the whole page. */}
      <div className="grid gap-4 @min-[36rem]/rw:grid-cols-2 @min-[56rem]/rw:grid-cols-3">
        <Glance
          label={tier ? `${tier.name} League` : "Weekly League"}
          onClick={() => go("league")}
          art={<LeagueBadge from={(tier ?? LEAGUES[2]).from} to={(tier ?? LEAGUES[2]).to} size={44} />}
          title={league?.joined ? `#${league.rank} this week` : "Climb with others"}
          detail={league?.joined ? (league.xp ? `${league.xp.toLocaleString()} XP so far` : "Finish something to climb") : "Only real work counts"}
        />
        {pet && petStage ? (
          <Glance
            label={itemById(pet)?.name ?? "Companion"}
            onClick={() => go("me")}
            art={<Pet id={pet} stage={petStage.stage} mood={moodFor(p.streak, p.streakAtRisk)} className="size-11" />}
            title={r.companion && r.companion.level > 0 ? `+${r.companion.gems.week} gems this week` : petStage.name}
            detail={r.companion ? r.companion.perk.name : petStage.next ? `${(petStage.next.at - petSince).toLocaleString()} XP to grow` : "Fully grown"}
            progress={petStage.next ? petStage.into : undefined}
          />
        ) : (
          <Glance label="Companion" onClick={() => go("pet")} art={<Fluent name="hatching-chick" className="size-11" />} title="Bring a friend along" detail="Companions pay a gem perk" />
        )}
        {next ? (
          <Glance
            label="Next award"
            onClick={() => go("badges")}
            art={<Medal id={next.id} tier={tierFor(next.bonus)} earned={false} progress={next.value / next.goal} size={44} />}
            title={next.name}
            detail={`${Math.max(0, next.goal - next.value)} to go · +${next.bonus} gems`}
            progress={next.value / next.goal}
          />
        ) : (
          <Glance label="Awards" onClick={() => go("badges")} art={<Medal id="all" tier="gold" earned size={44} />} title="Every award earned" detail="You did it all" />
        )}
      </div>
    </div>
  );
}

/** One thing at a glance: a label, art, a line or two, and a chevron. */
function Glance({ label, title, detail, art, onClick, progress }: { label: string; title: string; detail: string; art: React.ReactNode; onClick: () => void; progress?: number }) {
  return (
    <button type="button" onClick={onClick} className="glass rw-card group flex flex-col gap-3 p-4 text-left">
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-foreground-muted">{label}</span>
        <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center">{art}</span>
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold tracking-[-0.015em] text-foreground">{title}</span>
          <span className="block truncate text-[13px] text-foreground-muted">{detail}</span>
        </span>
      </span>
      {progress != null && <Bar value={progress} tall={false} />}
    </button>
  );
}

function RushBanner({ r }: { r: R }) {
  const now = Date.now();
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  if (!active) return null;
  const mins = Math.max(1, Math.round((Date.parse(active.end) - now) / 60_000));
  return (
    <div className="glass rw-card flex items-center gap-3 px-4 py-3">
      <Gem className="size-7 shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] text-foreground"><b>Gem Rush is on.</b> Everything you finish pays double gems for {mins >= 60 ? `about ${Math.round(mins / 60)} more hour${mins >= 90 ? "s" : ""}` : `${mins} more minutes`}.</p>
    </div>
  );
}

/** Awards as Duolingo-style achievement rows: medal, name, bar, how far. */
export function Achievements({ list, onOpen }: { list: BadgeStatus[]; onOpen?: (id: string) => void }) {
  return (
    <ul className="flex flex-col">
      {list.map((b, i) => (
        <li key={b.id} className={cn(i > 0 && "border-t border-[var(--hairline)]")}>
          <button type="button" onClick={() => onOpen?.(b.id)} disabled={!onOpen} className="flex w-full items-center gap-4 py-3.5 text-left">
            <Medal id={b.id} tier={tierFor(b.bonus)} earned={b.earned} progress={b.value / b.goal} size={56} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[16px] font-bold text-foreground">{b.name}</span>
                <span className="shrink-0 text-[13px] font-bold tabular-nums text-foreground-muted">{Math.min(b.value, b.goal)}/{b.goal}</span>
              </span>
              <Bar value={b.value / b.goal} className="mt-1.5" tall={false} />
              <span className="mt-1.5 block truncate text-[13px] text-foreground-muted">{b.desc}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------ You

export function YouPage({ r, go, name, initials }: { r: R; go: Go; name: string; initials: string }) {
  const p = r.progress!;
  const eq = r.equipped;
  const { league } = useLeague(true);
  const tier = league?.joined ? LEAGUES[league.tier] ?? null : null;
  const earned = p.badges.filter((b) => b.earned).length;
  const pins = (r.prefs.showcase ?? []).map((id) => p.badges.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b);
  const owned = r.state!.unlocked.length;
  const titleName = eq.title ? itemById(eq.title)?.name : p.levelTitle;

  const stats: { icon: React.ReactNode; value: React.ReactNode; label: string; onClick: () => void }[] = [
    { icon: <Flame state={p.streak ? "lit" : "out"} className="h-6 w-[18px]" />, value: p.streak, label: "Day streak", onClick: () => go("overview") },
    { icon: <Zap className="size-5 text-accent" weight="bold" />, value: p.earned.toLocaleString(), label: "Total XP", onClick: () => go("history") },
    { icon: <LeagueBadge from={(tier ?? LEAGUES[0]).from} to={(tier ?? LEAGUES[0]).to} size={26} />, value: tier ? tier.name : "None", label: "League", onClick: () => go("league") },
    { icon: <Medal id="profile-stat" tier="gold" earned size={26} />, value: earned, label: "Awards", onClick: () => go("badges") },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* You, the way a friend sees you. */}
      <section className="glass rw-card relative isolate overflow-hidden">
        {eq.glow && <GlowLight id={eq.glow} />}
        <span aria-hidden className="absolute inset-x-0 top-0 h-[96px] opacity-90" style={{ background: eq.banner ? BANNERS[eq.banner] : "linear-gradient(135deg, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%)" }} />
        <div className="relative grid gap-5 p-5 pt-10 sm:p-6 sm:pt-12 @min-[44rem]/rw:grid-cols-[200px_minmax(0,1fr)] @min-[44rem]/rw:items-end">
          <div className="relative mx-auto w-full max-w-[200px]">
            <button type="button" onClick={() => go("avatar")} className="rw-portrait group block w-full overflow-hidden rounded-[30px]" aria-label="Dress your avatar">
              <AvatarArt config={r.avatar} className={cn("aspect-square w-full transition-transform duration-500 group-hover:scale-[1.04]", !r.avatar && "opacity-60 grayscale")} />
            </button>
            {eq.pet && <Pet id={eq.pet} stage={stageFor(Math.max(0, p.earned - (r.prefs.pets?.[eq.pet] ?? p.earned))).stage} mood={moodFor(p.streak, p.streakAtRisk)} className="absolute -bottom-3 -right-3 size-16" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[30px] font-semibold leading-tight tracking-[-0.035em] text-foreground" style={nameStyle(eq.namestyle)}>{name || "You"}</h2>
                <p className="text-[15px] text-foreground-muted">{titleName} · Level {p.level}</p>
                <p className="mt-0.5 text-[13px] text-foreground-subtle">Since {DateTime.fromISO(r.state!.startedAt).toFormat("LLLL yyyy")} · {owned} {owned === 1 ? "piece" : "pieces"}</p>
              </div>
              <button type="button" onClick={() => go("avatar")} className="rw-btn h-10 px-4 text-[14px]">{r.avatar ? "Edit avatar" : "Make avatar"}</button>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-2 @min-[52rem]/rw:grid-cols-4">
              {stats.map((st) => (
                <button key={st.label} type="button" onClick={st.onClick} className="rw-stat flex items-center gap-3 rounded-[18px] px-3.5 py-3 text-left">
                  <span className="grid size-7 shrink-0 place-items-center">{st.icon}</span>
                  <span className="min-w-0">
                    <dd className="truncate text-[18px] font-semibold leading-tight tabular-nums text-foreground">{st.value}</dd>
                    <dt className="truncate text-[12px] text-foreground-muted">{st.label}</dt>
                  </span>
                </button>
              ))}
            </dl>
            <div className="mt-4 flex items-center gap-2">
              <span className="shrink-0 text-[13px] font-semibold text-foreground-muted">Pinned</span>
              {[0, 1, 2].map((n) =>
                pins[n] ? (
                  <span key={n} title={pins[n].name}><Medal id={pins[n].id} tier={tierFor(pins[n].bonus)} earned size={36} /></span>
                ) : (
                  <button key={n} type="button" onClick={() => go("badges")} aria-label="Pin an award" className="grid size-9 place-items-center rounded-full border border-dashed border-[var(--hairline-strong,var(--border))] text-[16px] text-foreground-subtle hover:text-foreground">+</button>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      <Loadout r={r} initials={initials} goShop={() => go("shop")} />

      <nav aria-label="More about you" className="glass rw-card overflow-hidden p-1.5">
        {[
          { tab: "locker", title: "Collection", detail: `${owned} owned · sets and every piece there is`, art: <Fluent name="card-file-box" className="size-7" /> },
          { tab: "badges", title: "Awards", detail: `${earned} of ${p.badges.length} earned`, art: <Medal id="nav-awards" tier="gold" earned size={30} /> },
          { tab: "history", title: "XP history", detail: `${p.earned.toLocaleString()} XP earned`, art: <Zap className="size-6 text-accent" weight="bold" /> },
        ].map((row, i) => (
          <button key={row.tab} type="button" onClick={() => go(row.tab)} className={cn("hover-surface group flex w-full items-center gap-3.5 rounded-[18px] px-3 py-3 text-left", i > 0 && "rw-sep")}>
            <span className="grid size-9 shrink-0 place-items-center">{row.art}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-foreground">{row.title}</span>
              <span className="block truncate text-[13px] text-foreground-muted">{row.detail}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </nav>
    </div>
  );
}

// ------------------------------------------------------------ How XP works

export function HowXp({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>How XP works</DialogTitle>
        <DialogDescription>XP counts what you actually finish. Undoing something takes its XP back.</DialogDescription>
        <ul className="mt-3 flex flex-col">
          {[
            ["Finish an assignment", "Each class is worth about the same each week, shared out by size"],
            ["On time or early", `+${Math.round(RULES.fair.onTime * 100)}% on time, up to +${Math.round(RULES.fair.earlyThreeDays * 100)}% three days early`],
            ["Late work", `Still pays ${Math.round(RULES.fair.late * 100)}%`],
            ["Finish a task", `${RULES.taskBase} XP, more for steps and focus`],
            ["Keep a streak", `Up to +${RULES.fair.streakPer * RULES.fair.streakMaxDays} a day. A day you're caught up on never breaks it`],
            ["Clear a day", `+${RULES.fair.clearTheDay} when everything due is done`],
            ["Clean week", `+${RULES.fair.cleanWeek} for a week with nothing missed`],
            ["Quests", `+${RULES.questXp} each, +${RULES.allQuestsXp} for all three`],
          ].map(([a, b], i) => (
            <li key={a} className={cn("flex items-baseline justify-between gap-4 py-2.5 text-[14px]", i > 0 && "border-t border-border")}>
              <span className="shrink-0 font-semibold text-foreground">{a}</span>
              <span className="text-right text-foreground-muted">{b}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-foreground-muted">A class that gives lots of small assignments isn&apos;t worth more than one that gives a few big ones. Paper and Canvas work count the same. Gems are earned alongside XP and spent in the Shop. Nothing in Rewards changes your grades.</p>
      </DialogContent>
    </Dialog>
  );
}

