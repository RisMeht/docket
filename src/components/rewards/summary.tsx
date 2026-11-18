"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, HelpCircle, Settings } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { SHOP, priceFor } from "@/lib/rewards/catalog";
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

export function RewardsSummary({ r, initials, go, openPrefs }: { r: R; initials: string; go: (tab: "badges" | "shop" | "league" | "history" | "invite" | "guide" | "locker") => void; openPrefs: () => void }) {
  const p = r.progress!;
  const [howOpen, setHowOpen] = useState(false);
  const { league } = useLeague(true);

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
  const earnedCount = p.badges.filter((b) => b.earned).length;

  // Shop picks: profile icons you can afford right now (or nearly).
  const picks = useMemo(() => {
    const day = DateTime.now().toISODate()!;
    return SHOP.filter((i) => i.kind === "icon" && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && !r.owns(i.id) && (i.minLevel ?? 0) <= p.level)
      .map((i) => ({ item: i, price: priceFor(i, day) }))
      .sort((a, b) => Math.abs(a.price - r.balance * 0.6) - Math.abs(b.price - r.balance * 0.6))
      .slice(0, 4);
  }, [r, p.level]);
  const affordable = SHOP.filter((i) => !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && i.price > 0 && !r.owns(i.id) && i.price <= r.balance && (i.minLevel ?? 0) <= p.level).length;

  const tier = league?.joined ? LEAGUES[league.tier] : null;
  const recent = p.events.filter((e) => e.xp > 0).slice(0, 4);

  const toNext = p.levelTo - p.earned;
  const next = nextUp[0];
  const others = nextUp.slice(1, 4);
  // League: the top three and you (if you're not in them).
  const board = league?.joined ? league.standings.filter((x) => x.rank <= 3 || x.you).slice(0, 4) : [];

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
                  <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label}</span>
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
            <span className="mt-1 text-[13px] text-foreground-muted">{affordable ? `${affordable} things you can unlock` : "Finish work to earn more"}</span>
          </button>
        </div>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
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
                  {!q.done && q.progress > 0 && <span className="text-[12px] tabular-nums text-foreground-subtle">{Math.round(q.progress * 100)}%</span>}
                  <span className="w-9 shrink-0 text-right text-[13px] font-semibold tabular-nums text-foreground-muted">+{RULES.questXp}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] text-foreground-muted">
              {questsDone === 3 ? <span className="font-semibold text-[#15803d] dark:text-[#4ade80]">All three done. +{RULES.allQuestsXp} XP bonus earned.</span> : <>Finish all three for <span className="font-semibold text-foreground">+{RULES.allQuestsXp} XP</span>.</>}
            </p>
          </Card>

          {/* The award you're closest to, big; three more after it. */}
          {next && (
            <Card title="Next award" action={`${earnedCount} of ${p.badges.length} earned`} onAction={() => go("badges")}>
              <button type="button" onClick={() => go("badges")} className="hover-surface -m-1 flex w-[calc(100%+8px)] items-center gap-4 rounded-[20px] p-1 text-left">
                <Medal id={next.id} tier={tierFor(next.bonus)} earned={false} progress={next.value / next.goal} size={84} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] font-semibold tracking-[-0.02em] text-foreground">{next.name}</span>
                  <span className="mt-0.5 block text-[13px] text-foreground-muted">{next.goal - next.value} more to go · {next.value} of {next.goal}</span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (next.value / next.goal) * 100)}%` }} />
                  </span>
                </span>
              </button>
              {others.length > 0 && (
                <ul className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--hairline)] pt-3">
                  {others.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => go("badges")} className="hover-surface flex w-full flex-col items-center gap-1.5 rounded-[16px] p-2 text-center">
                        <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={48} />
                        <span className="line-clamp-1 text-[12px] font-semibold text-foreground">{b.name}</span>
                        <span className="text-[11px] tabular-nums text-foreground-subtle">{b.value}/{b.goal}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {/* League: where you stand, with the people around the top. */}
          <Card title="League" action="Standings" onAction={() => go("league")}>
            {tier && league ? (
              <>
                <div className="flex items-center gap-3">
                  <LeagueBadge from={tier.from} to={tier.to} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-foreground">{league.tierName}</span>
                    <span className="block text-[13px] text-foreground-muted">#{league.rank} of {league.size} · {league.xp} XP this week</span>
                  </span>
                </div>
                {board.length > 1 && (
                  <ol className="mt-3 flex flex-col border-t border-[var(--hairline)] pt-2">
                    {board.map((x) => (
                      <li key={`${x.rank}-${x.name}`} className={cn("flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-[14px]", x.you && "bg-accent-soft")}>
                        <span className="w-5 text-right font-semibold tabular-nums text-foreground-subtle">{x.rank}</span>
                        <span className={cn("min-w-0 flex-1 truncate", x.you ? "font-semibold text-foreground" : "text-foreground")}>{x.you ? "You" : x.name}</span>
                        <span className="tabular-nums text-foreground-muted">{x.xp} XP</span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <div className="flex items-center gap-3">
                <LeagueBadge from={LEAGUES[2].from} to={LEAGUES[2].to} size={44} />
                <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">Compete with other students each week. Only confirmed work counts.</p>
              </div>
            )}
          </Card>

          {picks.length > 0 && (
            <Card title="Unlock next" action="Shop" onAction={() => go("shop")}>
              <ul className="grid grid-cols-4 gap-2">
                {picks.map(({ item, price }) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => go("shop")} className="hover-surface flex w-full flex-col items-center gap-1.5 rounded-[16px] p-2 active:scale-[0.97]" title={item.name}>
                      <span className="block size-11"><IconTile id={item.id} /></span>
                      <span className={cn("flex items-center gap-1 text-[12px] font-semibold tabular-nums", price <= r.balance ? "text-foreground" : "text-foreground-subtle")}><Gem className="size-3" />{price}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {recent.length > 0 && (
            <Card title="Recent XP" action="History" onAction={() => go("history")}>
              <ul className="flex flex-col">
                {recent.map((e, i) => (
                  <li key={i} className={cn("flex items-center gap-3 py-2 text-[14px]", i > 0 && "border-t border-[var(--hairline)]")}>
                    <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                    <span className="shrink-0 text-[12px] text-foreground-subtle">{e.day === p.today ? "Today" : DateTime.fromISO(e.day).toFormat("ccc")}</span>
                    <span className="w-10 shrink-0 text-right font-semibold tabular-nums text-foreground">+{e.xp}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="flex items-center justify-center gap-1 text-[13px]">
            <button type="button" onClick={() => setHowOpen(true)} className="flex h-9 items-center gap-1.5 rounded-full px-3 font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
              <HelpCircle className="size-4" /> How XP works
            </button>
            <button type="button" onClick={openPrefs} className="flex h-9 items-center gap-1.5 rounded-full px-3 font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
              <Settings className="size-4" /> Rewards settings
            </button>
          </div>
        </div>
      </div>

      <Dialog open={howOpen} onOpenChange={setHowOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>How XP works</DialogTitle>
          <DialogDescription>XP counts what you actually finish. Undoing something takes its XP back.</DialogDescription>
          <ul className="mt-3 flex flex-col">
            {[
              ["Finish an assignment", `${RULES.assignmentBase} XP, more for big ones`],
              ["Turn it in early", `Up to +${RULES.earlyThreeDays}, and +${RULES.turnedIn} for handing in`],
              ["Finish a task", `${RULES.taskBase} XP, more for steps and focus`],
              ["Keep a streak", "Bonus XP each day, up to +20"],
              ["Clear a day", `+${RULES.clearTheDay} when everything due is done`],
              ["Clean week", `+${RULES.cleanWeek} for a week with nothing missed`],
              ["Quests", `+${RULES.questXp} each, +${RULES.allQuestsXp} for all three`],
            ].map(([a, b], i) => (
              <li key={a} className={cn("flex items-baseline justify-between gap-4 py-2.5 text-[14px]", i > 0 && "border-t border-border")}>
                <span className="font-semibold text-foreground">{a}</span>
                <span className="text-right text-foreground-muted">{b}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-foreground-muted">Daily limits stop a quick burst running away with it. Gems are earned alongside XP and spent in the Shop.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
