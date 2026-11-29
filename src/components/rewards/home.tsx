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
import { BANNERS, GLOWS, itemById } from "@/lib/rewards/catalog";
import { nameStyle } from "@/components/rewards/item-art";
import { moodFor, stageFor } from "@/lib/rewards/pets";
import { SEASON, passState } from "@/lib/rewards/pass";
import { useMe } from "@/lib/hooks";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { FriendQuests } from "@/components/rewards/friend-quests";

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

// ------------------------------------------------------------ Quests page

export function QuestsPage({ r, go, name }: { r: R; go: Go; name: string }) {
  const p = r.progress!;
  const { data: me } = useMe();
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

  const close = useMemo(() => p.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 3), [p.badges]);
  const pass = passState(p.events, me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : null;
  const passReady = SEASON.tiers.filter((t) => t.n <= pass.tier && ((t.free && !mine?.free.includes(t.n)) || (mine?.premium && !mine.paid.includes(t.n)))).length;
  const pet = r.equipped.pet;
  const petSince = pet ? Math.max(0, p.earned - (r.prefs.pets?.[pet] ?? p.earned)) : 0;
  const petStage = pet ? stageFor(petSince) : null;
  const doors = r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      {/* The banner: where you are and what today asks of you. */}
      <section className="glass rw-card rw-banner relative overflow-hidden p-5 sm:p-6">
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-foreground-muted">Level {p.level} · {p.levelTitle}</p>
            <h2 className="mt-1 text-[23px] font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-[27px]">
              {done === 3 ? `All done today${first ? `, ${first}` : ""}!` : `${first ? `${first}, ` : ""}${3 - done} ${3 - done === 1 ? "quest" : "quests"} to go`}
            </h2>
            <p className="mt-1 max-w-[46ch] text-[14px] leading-relaxed text-foreground-muted">
              {done === 3 ? `You earned the +${RULES.allQuestsXp} XP bonus. New quests at midnight.` : `Finish all three for a +${RULES.allQuestsXp} XP bonus. New quests every midnight.`}
            </p>
            <div className="rw-banner-bar mt-4">
              <motion.span initial={false} animate={{ width: `${Math.max(4, p.levelProgress * 100)}%` }} transition={{ duration: 0.8, ease: CALM_EASE }} />
            </div>
            <p className="mt-1.5 text-[13px] text-foreground-muted"><span className="font-semibold tabular-nums text-foreground"><AnimatedNumber value={p.levelTo - p.earned} /> XP</span> to level {p.level + 1}</p>
          </div>
          <Chest open={done === 3} className="size-20 max-[380px]:size-14 sm:size-24" />
        </div>
      </section>

      {r.holiday && (
        <button type="button" onClick={() => go("advent")} className="glass rw-card flex items-center gap-4 p-4 text-left">
          <Cane className="size-10" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-foreground">Holidays on Docket</span>
            <span className="block text-[14px] text-foreground-muted">{r.holiday.balance.toLocaleString()} candy canes{doors ? ` · ${doors} advent ${doors === 1 ? "door" : "doors"} to open` : ""}</span>
          </span>
          <span className="rw-btn rw-btn-red shrink-0 max-sm:hidden">{doors ? "Open" : "Visit"}</span>
        </button>
      )}
      <RushBanner r={r} />

      <Card title="Daily quests" extra={<span className="ml-auto flex items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 py-1 text-[13px] font-semibold text-foreground-muted"><Clock className="size-3.5" />{hoursLeft()} left</span>}>
        <ul className="flex flex-col">
          {p.quests.map((q, i) => (
            <li key={q.id} className={cn("flex items-center gap-4 py-4", i > 0 && "border-t border-[var(--hairline)]")}>
              <QuestRing value={q.progress} done={q.done} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-[16px] font-bold text-foreground">{q.title}</p>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">+{q.xp || RULES.questXp} XP</span>
                </div>
                <p className="truncate text-[13px] text-foreground-muted">{q.done ? "Done" : q.hint}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <FriendQuests onInvite={() => go("invite")} />

      <div className="grid gap-4 @min-[44rem]/rw:grid-cols-2">
        <LeagueCard go={go} />
        <InviteCard go={go} />
      </div>

      {/* Streak: the week as seven dots. */}
      <Card title="Streak" action="History" onAction={() => go("history")}>
        <div className="flex items-center gap-4">
          <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-14 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[26px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground"><AnimatedNumber value={p.streak} /> <span className="text-[16px] font-bold text-foreground-muted">day streak</span></p>
            <p className="mt-1 text-[14px] text-foreground-muted">{p.streak === 0 ? "Finish anything today to start one." : p.streakAtRisk ? "Finish one thing today to keep it going." : `Best ${p.longestStreak}. Weekends never break it.`}</p>
          </div>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[13px] font-semibold tabular-nums text-foreground-muted" title="Streak freezes cover a missed school day">
            <Crystal className="size-4" />{r.state!.freezes}/{r.maxFreezes}
          </span>
        </div>
        <ol className="mt-4 grid grid-cols-7 gap-1.5 rounded-[16px] bg-overlay-hover p-2.5">
          {week.map((d) => (
            <li key={d.key} className="flex flex-col items-center gap-1.5">
              <span className={cn("text-[12px] font-semibold uppercase", d.today ? "text-orange-500" : "text-foreground-subtle")}>{d.label.slice(0, 2)}</span>
              <span className={cn("grid size-8 place-items-center rounded-full", d.on ? "bg-[#ea580c] text-white" : d.ice ? "bg-sky-400/30" : d.today ? "border-2 border-dashed border-orange-400" : "bg-overlay-hover-strong")}>
                {d.on ? <Check className="size-4" weight="bold" /> : d.ice ? <Crystal className="size-4" /> : null}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      {/* Docket Pass, like a monthly challenge. */}
      <Card title={`Docket Pass · ${SEASON.name}`} action="Open" onAction={() => go("pass")}>
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-accent-soft text-[22px] font-semibold tabular-nums text-accent">{pass.tier}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-foreground">{pass.tier >= SEASON.tiers.length ? "You finished the pass" : `Tier ${pass.tier} of ${SEASON.tiers.length}`}</p>
            <Bar value={pass.into} label={pass.tier >= SEASON.tiers.length ? "Done" : `${pass.toNext} XP to go`} className="mt-2" />
          </div>
        </div>
        {passReady > 0 && (
          <button type="button" onClick={() => go("pass")} className="rw-btn mt-4 w-full">Claim {passReady} {passReady === 1 ? "reward" : "rewards"}</button>
        )}
      </Card>

      {close.length > 0 && (
        <Card title="Almost there" action="All awards" onAction={() => go("badges")}>
          <Achievements list={close} />
        </Card>
      )}

      {pet && petStage && (
        <Card title={itemById(pet)?.name ?? "Your companion"} action="Collection" onAction={() => go("locker")}>
          <div className="flex items-center gap-4">
            <Pet id={pet} stage={petStage.stage} mood={moodFor(p.streak, p.streakAtRisk)} className="size-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold text-foreground">{petStage.name}</p>
              {petStage.next ? (
                <>
                  <Bar value={petStage.into} label={`${(petStage.next.at - petSince).toLocaleString()} XP to ${petStage.stage === "egg" ? "hatch" : "grow"}`} className="mt-2" />
                </>
              ) : (
                <p className="text-[14px] text-foreground-muted">Fully grown. Its perk is as strong as it gets.</p>
              )}
            </div>
          </div>
          {r.companion && (
            <div className="mt-4 flex items-start gap-3 rounded-[16px] bg-overlay-hover p-3">
              <Gem className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-foreground">{r.companion.perk.name}</p>
                <p className="text-[13px] text-foreground-muted">{r.companion.perkLine}</p>
              </div>
              {r.companion.level > 0 && (
                <p className="shrink-0 text-right text-[12px] text-foreground-muted">
                  <span className="block text-[17px] font-bold tabular-nums text-foreground">{r.companion.gems.week}</span>
                  this week
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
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

// ------------------------------------------------------------ Profile page

export function ProfilePage({ r, go, name }: { r: R; go: Go; name: string; initials?: string }) {
  const p = r.progress!;
  const eq = r.equipped;
  const { league } = useLeague(true);
  const tier = league?.joined ? LEAGUES[league.tier] ?? null : null;
  const earned = p.badges.filter((b) => b.earned).length;
  const close = [...p.badges].filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 3);
  const pins = (r.prefs.showcase ?? []).map((id) => p.badges.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b);
  const owned = r.state!.unlocked.length;

  const stats: { icon: React.ReactNode; value: React.ReactNode; label: string; onClick: () => void }[] = [
    { icon: <Flame state={p.streak ? "lit" : "out"} className="h-7 w-5" />, value: p.streak, label: "Day streak", onClick: () => go("overview") },
    { icon: <Zap className="size-6 text-accent" weight="bold" />, value: p.earned.toLocaleString(), label: "Total XP", onClick: () => go("history") },
    { icon: <LeagueBadge from={(tier ?? LEAGUES[0]).from} to={(tier ?? LEAGUES[0]).to} size={30} />, value: tier ? tier.name : "None", label: "Current league", onClick: () => go("league") },
    { icon: <Medal id="profile-stat" tier="gold" earned size={30} />, value: earned, label: "Awards", onClick: () => go("badges") },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Who you are: one card. Your avatar large, name, title, numbers and
          pinned awards, the way a friend sees you. */}
      <section className={cn("glass rw-card relative grid gap-5 overflow-hidden p-4 sm:p-5 @min-[44rem]/rw:grid-cols-[240px_minmax(0,1fr)]", eq.banner && "pt-12 sm:pt-12")}>
        {eq.banner && <span aria-hidden className="absolute inset-x-0 top-0 h-[84px]" style={{ background: BANNERS[eq.banner] }}>{eq.glow && <span className="absolute inset-0 opacity-70" style={{ background: GLOWS[eq.glow] }} />}</span>}
        <div className="relative">
          <button type="button" onClick={() => go("avatar")} className="group block w-full overflow-hidden rounded-[26px] @max-[44rem]/rw:mx-auto @max-[44rem]/rw:max-w-[220px]" aria-label="Dress your avatar">
            <AvatarArt config={r.avatar} className={cn("aspect-square w-full transition-transform duration-300 group-hover:scale-[1.03]", !r.avatar && "opacity-60 grayscale")} />
          </button>
          {eq.pet && <Pet id={eq.pet} stage={stageFor(Math.max(0, p.earned - (r.prefs.pets?.[eq.pet] ?? p.earned))).stage} mood={moodFor(p.streak, p.streakAtRisk)} className="absolute -bottom-2 -right-2 size-16" />}
        </div>
        <div className={cn("relative flex min-w-0 flex-col", eq.banner && "@min-[44rem]/rw:pt-12")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-[28px] font-semibold leading-tight tracking-[-0.03em] text-foreground" style={nameStyle(eq.namestyle)}>{name || "You"}</h2>
              <p className="text-[15px] text-foreground-muted">{eq.title ? itemById(eq.title)?.name : p.levelTitle} · Level {p.level}</p>
              <p className="mt-0.5 text-[13px] text-foreground-subtle">Earning since {DateTime.fromISO(r.state!.startedAt).toFormat("LLLL yyyy")} · {owned} {owned === 1 ? "piece" : "pieces"} collected</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => go("avatar")} className="rw-btn h-10 px-4 text-[14px]">{r.avatar ? "Edit avatar" : "Make avatar"}</button>
              <button type="button" onClick={() => go("locker")} className="rw-btn rw-btn-ghost h-10 px-4 text-[14px]">Your look</button>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] bg-[var(--hairline)] @min-[52rem]/rw:grid-cols-4">
            {stats.map((st) => (
              <button key={st.label} type="button" onClick={st.onClick} className="flex items-center gap-3 bg-surface/70 px-3.5 py-3 text-left transition-colors hover:bg-surface">
                <span className="grid size-8 shrink-0 place-items-center">{st.icon}</span>
                <span className="min-w-0">
                  <dd className="truncate text-[19px] font-semibold leading-tight tabular-nums text-foreground">{st.value}</dd>
                  <dt className="truncate text-[12px] text-foreground-muted">{st.label}</dt>
                </span>
              </button>
            ))}
          </dl>

          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[15px] font-semibold text-foreground">Pinned awards</h3>
              <button type="button" onClick={() => go("badges")} className="text-[13px] font-semibold text-accent">Change</button>
            </div>
            <div className="mt-2 flex items-center gap-2.5">
              {[0, 1, 2].map((n) =>
                pins[n] ? (
                  <span key={n} title={pins[n].name} className="grid flex-1 place-items-center rounded-[16px] bg-overlay-hover py-2.5"><Medal id={pins[n].id} tier={tierFor(pins[n].bonus)} earned size={48} /></span>
                ) : (
                  <button key={n} type="button" onClick={() => go("badges")} className="grid h-[68px] flex-1 place-items-center rounded-[16px] bg-overlay-hover text-[13px] font-medium text-foreground-subtle hover:text-foreground">Pin one</button>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      {close.length > 0 && (
        <Card title="Achievements" action="View all" onAction={() => go("badges")}>
          <Achievements list={close} />
        </Card>
      )}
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

