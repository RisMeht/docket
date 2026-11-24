"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, HelpCircle, Settings } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { Cane } from "@/components/rewards/holiday-tab";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { SHOP, itemById } from "@/lib/rewards/catalog";
import { Pet } from "@/components/rewards/pet";
import { stageFor } from "@/lib/rewards/pets";
import { SEASON, passState } from "@/lib/rewards/pass";
import { useMe } from "@/lib/hooks";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

type R = ReturnType<typeof useRewards>;

/*
 * The Rewards home, modeled on Apple Fitness's Summary: one glance tells you
 * how today is going (three rings), then everything else is a card you can
 * tap into. Nothing here is a setting; it's all "how am I doing".
 */



/** One ring around your picture: how far into this level you are. */
function LevelRing({ value, children }: { value: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const size = 88, stroke = 6, rad = (size - stroke) / 2, c = 2 * Math.PI * rad;
  return (
    <span className="relative grid size-[88px] shrink-0 place-items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} initial={reduce ? false : { strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.max(0.02, Math.min(1, value))) }} transition={{ duration: 0.9, ease: CALM_EASE }} />
      </svg>
      {children}
    </span>
  );
}

function Card({ title, action, onAction, children, className }: { title?: string; action?: string; onAction?: () => void; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("reward-glass rounded-[26px] p-4 sm:p-5", className)} style={{ position: "relative" }}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-foreground">{title}</h2>
          {action && onAction && (
            <button type="button" onClick={onAction} className="hover-surface -mr-2 flex h-8 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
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

export function RewardsSummary({ r, initials, go, openPrefs, turnOff }: { r: R; initials: string; go: (tab: "badges" | "shop" | "league" | "history" | "invite" | "guide" | "locker" | "pass" | "advent" | "market") => void; openPrefs: () => void; turnOff: () => void }) {
  const p = r.progress!;
  const [howOpen, setHowOpen] = useState(false);
  const { league } = useLeague(true);
  const { data: me } = useMe();

  const today = DateTime.fromISO(p.today);
  const weekStart = today.startOf("week");
  const active = new Set(p.activeDays);
  const frozen = new Set(r.state!.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = weekStart.plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccccc"), on: active.has(key), ice: frozen.has(key), today: key === p.today, future: key > p.today, weekend: d.weekday >= 6 };
  });
  const questsDone = p.quests.filter((q) => q.done).length;

  // Awards: the ones you're closest to, then the ones you just got.
  const nextUp = useMemo(() => p.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 6), [p.badges]);

  const affordable = SHOP.filter((i) => !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && i.price > 0 && !r.owns(i.id) && i.price <= r.balance && (i.minLevel ?? 0) <= p.level).length;

  const tier = league?.joined ? LEAGUES[league.tier] : null;
  const toNext = p.levelTo - p.earned;
  const next = nextUp[0];

  const pass = passState(p.events, me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : null;
  const passReady = SEASON.tiers.filter((t) => t.n <= pass.tier && ((t.free && !mine?.free.includes(t.n)) || (mine?.premium && !mine.paid.includes(t.n)))).length;

  const petId = r.equipped.pet;
  const pet = (() => {
    if (!petId) return null;
    const since = Math.max(0, p.earned - (r.prefs.pets?.[petId] ?? p.earned));
    const st = stageFor(since);
    return {
      id: petId,
      stage: st.stage,
      name: itemById(petId)?.name ?? "Your companion",
      into: st.next ? Math.min(1, st.into) : undefined,
      detail: st.next ? `${(st.next.at - since).toLocaleString()} XP until ${st.stage === "egg" ? "it hatches" : st.next.name.toLowerCase()}` : st.name,
    };
  })();

  return (
    <div className="flex flex-col gap-4">
      {/* Who you are and how you're doing, in one band: level, streak, gems.
          (It used to be three rings plus a separate streak card.) */}
      <Card className="p-0">
        <div className="grid divide-y divide-[var(--hairline)] md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)] md:divide-x md:divide-y-0">
          <div className="flex items-center gap-5 p-5 sm:p-6">
            <LevelRing value={p.levelProgress}>
              <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} className="size-[56px]" />
            </LevelRing>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-foreground-muted">Level {p.level}</p>
              <p className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-foreground">{p.levelTitle}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                <motion.span className="block h-full origin-left rounded-full bg-accent" initial={false} animate={{ scaleX: Math.max(0.02, p.levelProgress) }} transition={{ duration: 0.7, ease: CALM_EASE }} />
              </div>
              <p className="mt-1.5 text-[13px] text-foreground-muted">
                <span className="font-semibold tabular-nums text-foreground"><AnimatedNumber value={toNext} /> XP</span> to level {p.level + 1}
              </p>
            </div>
          </div>

          <button type="button" onClick={() => go("history")} className="hover-surface flex flex-col justify-center gap-3 p-5 text-left sm:p-6">
            <span className="flex items-center gap-2.5">
              <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-8 w-6" />
              <span className="text-[26px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground"><AnimatedNumber value={p.streak} /></span>
              <span className="text-[14px] text-foreground-muted">day streak</span>
              <span className="ml-auto flex items-center gap-1 text-[12px] font-semibold text-foreground-muted" title="Freezes cover a missed weekday">
                <Crystal className="size-4" />
                {r.state!.freezes}/{r.maxFreezes}
              </span>
            </span>
            <span className="grid grid-cols-7 gap-1">
              {week.map((d) => (
                <span key={d.key} className="flex flex-col items-center gap-1">
                  <span className={cn("grid size-7 place-items-center rounded-full", d.on ? "bg-[#ea580c] text-white" : d.ice ? "bg-sky-400/25" : d.today ? "ring-2 ring-[#fb923c]/70" : "bg-overlay-hover")}>
                    {d.on ? <Check className="size-3.5" weight="bold" /> : d.ice ? <Crystal className="size-4" /> : null}
                  </span>
                  <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-muted")}>{d.label}</span>
                </span>
              ))}
            </span>
            <span className="text-[12px] text-foreground-muted">{p.streak === 0 ? "Finish anything to start one" : p.streakAtRisk ? "Finish one thing today to keep it" : `Best ${p.longestStreak} · weekends never break it`}</span>
          </button>

          <button type="button" onClick={() => go("shop")} className="hover-surface flex flex-col justify-center gap-1 p-5 text-left max-md:hidden sm:p-6">
            <span className="text-[13px] font-semibold text-foreground-muted">Gems</span>
            <span className="flex items-center gap-2 text-[26px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
              <Gem className="size-6" />
              <AnimatedNumber value={r.balance} />
            </span>
            <span className="mt-1 text-[13px] text-foreground-muted">{affordable ? `${affordable} ${affordable === 1 ? "thing" : "things"} you can unlock` : "Finish work to earn more"}</span>
          </button>
        </div>
      </Card>

      {r.holiday && (
        <button type="button" onClick={() => go("advent")} className="reward-glass reward-hero relative flex items-center gap-4 overflow-hidden rounded-[24px] p-4 text-left sm:p-5" style={{ ["--hero" as string]: "#dc2626" }}>
          <Cane className="relative size-11" />
          <span className="relative min-w-0 flex-1">
            <span className="block text-[18px] font-bold tracking-[-0.02em] text-foreground">Holidays on Docket</span>
            <span className="block text-[14px] text-foreground-muted">
              {r.holiday.balance.toLocaleString()} candy canes{r.holiday.doors.some((d) => d.state === "ready") ? ` · ${r.holiday.doors.filter((d) => d.state === "ready").length} advent ${r.holiday.doors.filter((d) => d.state === "ready").length === 1 ? "door" : "doors"} to open` : ""}
            </span>
          </span>
          <ChevronRight className="relative size-5 shrink-0 text-foreground-muted" />
        </button>
      )}
      <RushBanner r={r} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Today's quests: a checklist with one bar for all three. */}
        <Card title="Today's quests" action={`${questsDone} of 3`}>
          <ul className="flex flex-col">
            {p.quests.map((q, i) => (
              <li key={q.id} className={cn("flex items-center gap-3 py-2.5", i > 0 && "border-t border-[var(--hairline)]")}>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300", q.done ? "border-transparent bg-[#16a34a] text-white" : "border-border-strong")}>
                  {q.done && (
                    <motion.svg viewBox="0 0 16 16" className="size-3.5" initial={false}>
                      <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease: CALM_EASE }} />
                    </motion.svg>
                  )}
                </span>
                <span className={cn("min-w-0 flex-1 text-[15px] font-medium", q.done ? "text-foreground-muted line-through decoration-foreground-subtle" : "text-foreground")}>{q.title}</span>
                {!q.done && q.progress > 0 && <span className="text-[12px] tabular-nums text-foreground-muted">{Math.round(q.progress * 100)}%</span>}
                <span className="w-9 shrink-0 text-right text-[13px] font-semibold tabular-nums text-foreground-muted">+{RULES.questXp}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-foreground-muted">
            {questsDone === 3 ? <span className="font-semibold text-[#15803d] dark:text-[#4ade80]">All three done. +{RULES.allQuestsXp} XP bonus earned.</span> : <>Finish all three for <span className="font-semibold text-foreground">+{RULES.allQuestsXp} XP</span>.</>}
          </p>
        </Card>

        {/* Up next: one line for each thing you're working toward. Each
            opens its own place; the details live there, not here. */}
        <Card title="Up next">
          <ul className="flex flex-col">
            {next && (
              <UpNext onClick={() => go("badges")} icon={<Medal id={next.id} tier={tierFor(next.bonus)} earned={false} progress={next.value / next.goal} size={36} />} title={next.name} detail={`Award · ${next.goal - next.value} more to go`} progress={next.value / next.goal} />
            )}
            <UpNext onClick={() => go("pass")} icon={<span className="grid size-9 place-items-center rounded-full bg-accent-soft text-[14px] font-bold tabular-nums text-accent">{pass.tier}</span>} title={`Docket Pass · ${SEASON.name}`} detail={passReady ? `${passReady} reward${passReady === 1 ? "" : "s"} ready to claim` : pass.tier >= SEASON.tiers.length ? "You finished the pass" : `${pass.toNext} XP to tier ${pass.tier + 1}`} progress={pass.into} />
            <UpNext onClick={() => go("league")} icon={<LeagueBadge from={(tier ?? LEAGUES[2]).from} to={(tier ?? LEAGUES[2]).to} size={36} />} title={tier && league ? league.tierName : "Weekly League"} detail={tier && league ? `#${league.rank} of ${league.size} · ${league.xp} XP this week` : "Compete with other students each week"} />
            {pet && (
              <UpNext onClick={() => go("locker")} icon={<Pet id={pet.id} stage={pet.stage} className="size-9" />} title={pet.name} detail={pet.detail} progress={pet.into} />
            )}
          </ul>
        </Card>
      </div>

      {/* The small print, on glass: how it works, and the way out. */}
      <section className="reward-glass flex flex-col gap-3 rounded-[22px] p-3 sm:flex-row sm:items-center sm:p-2 sm:pl-4">
        <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">
          <b className="font-semibold text-foreground">Rewards are optional.</b> Just want a planner? Turn them off and they&apos;re hidden everywhere.
        </p>
        <div className="flex flex-wrap items-center gap-1 text-[13px]">
          <button type="button" onClick={() => setHowOpen(true)} className="flex h-9 items-center gap-1.5 rounded-full px-3 font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <HelpCircle className="size-4" /> How XP works
          </button>
          <button type="button" onClick={openPrefs} className="flex h-9 items-center gap-1.5 rounded-full px-3 font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <Settings className="size-4" /> Settings
          </button>
          <button type="button" onClick={() => go("guide")} className="flex h-9 items-center rounded-full px-3 font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            Docket Guides
          </button>
          <button type="button" onClick={turnOff} className="flex h-9 items-center rounded-full bg-overlay-hover px-3.5 font-semibold text-foreground hover:bg-overlay-hover-strong">
            Turn off Rewards
          </button>
        </div>
      </section>

      <Dialog open={howOpen} onOpenChange={setHowOpen}>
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
          <p className="mt-2 text-[13px] text-foreground-muted">A class that gives lots of small assignments isn&apos;t worth more than one that gives a few big ones, and doing the whole week in one sitting pays the same as spreading it out. Paper and Canvas work count the same. Gems are earned alongside XP and spent in the Shop.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One line on Home: what it is, how close you are, tap to open it. */
function UpNext({ onClick, icon, title, detail, progress }: { onClick: () => void; icon: React.ReactNode; title: string; detail: string; progress?: number }) {
  return (
    <li className="border-t border-[var(--hairline)] first:border-t-0">
      <button type="button" onClick={onClick} className="hover-surface -mx-2 flex w-[calc(100%+16px)] items-center gap-3 rounded-[16px] px-2 py-2.5 text-left">
        <span className="grid size-10 shrink-0 place-items-center">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-foreground">{title}</span>
          <span className="block truncate text-[13px] text-foreground-muted">{detail}</span>
          {progress !== undefined && (
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(3, Math.min(1, progress) * 100)}%` }} />
            </span>
          )}
        </span>
        <ChevronRight className="size-4 shrink-0 text-foreground-muted" />
      </button>
    </li>
  );
}


function RushBanner({ r }: { r: R }) {
  const [now] = useState(() => Date.now());
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  if (!active) return null;
  const mins = Math.max(1, Math.round((Date.parse(active.end) - now) / 60_000));
  return (
    <div className="reward-glass reward-hero flex items-center gap-3 rounded-[20px] px-4 py-3" style={{ ["--hero" as string]: "#f97316" }}>
      <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-gradient-to-br from-amber-300 via-orange-500 to-rose-500 text-white"><Gem className="size-4" /></span>
      <p className="min-w-0 flex-1 text-[14px] text-foreground"><b>Gem Rush is on.</b> Everything you finish pays double gems for about {mins >= 60 ? `${Math.round(mins / 60)} more hour${mins >= 90 ? "s" : ""}` : `${mins} more minutes`}.</p>
    </div>
  );
}
