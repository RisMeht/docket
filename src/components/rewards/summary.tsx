"use client";

import { useId, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronRight, HelpCircle, Settings } from "@/components/icons";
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

const RINGS = {
  level: { from: "#c4b5fd", to: "#7c3aed", label: "Level" },
  quests: { from: "#86efac", to: "#16a34a", label: "Quests" },
  week: { from: "#fdba74", to: "#ea580c", label: "This week" },
} as const;

/** Concentric rings that draw themselves in, Activity style. */
export function ActivityRings({ rings, size = 176 }: { rings: { key: keyof typeof RINGS; value: number }[]; size?: number }) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const stroke = size * 0.105;
  const gap = size * 0.02;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 overflow-visible" aria-hidden>
      <defs>
        {rings.map(({ key }) => (
          <linearGradient key={key} id={`${uid}-${key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={RINGS[key].from} />
            <stop offset="100%" stopColor={RINGS[key].to} />
          </linearGradient>
        ))}
      </defs>
      {rings.map(({ key, value }, i) => {
        const r = size / 2 - stroke / 2 - i * (stroke + gap);
        const v = Math.max(0, Math.min(1, value));
        return (
          <g key={key} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={RINGS[key].to} strokeOpacity={0.16} strokeWidth={stroke} />
            {v > 0 && (
              <motion.circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={`url(#${uid}-${key})`}
                strokeWidth={stroke}
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0.001 }}
                animate={{ pathLength: Math.max(0.001, v) }}
                transition={{ type: "spring", stiffness: 60, damping: 18, mass: 1, delay: 0.15 + i * 0.12 }}
                style={v >= 1 ? { filter: `drop-shadow(0 0 ${stroke * 0.5}px ${RINGS[key].to}66)` } : undefined}
              />
            )}
          </g>
        );
      })}
    </svg>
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
  const weekDays = week.filter((d) => !d.weekend && (d.on || d.ice)).length;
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

  return (
    <div className="flex flex-col gap-4">
      {/* Today, at a glance */}
      <Card className="overflow-hidden p-5 sm:p-7">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-9">
          <div className="relative">
            <ActivityRings
              size={184}
              rings={[
                { key: "level", value: p.levelProgress },
                { key: "quests", value: questsDone / 3 },
                { key: "week", value: weekDays / 5 },
              ]}
            />
            <span className="absolute inset-0 grid place-items-center">
              <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} className="size-[58px]" />
            </span>
          </div>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
            <div className="max-sm:text-center">
              <p className="text-[13px] font-semibold text-foreground-muted">Level {p.level}</p>
              <p className="text-[28px] font-bold leading-tight tracking-[-0.035em] text-foreground">{p.levelTitle}</p>
              <p className="mt-0.5 text-[14px] text-foreground-muted">{p.levelTo - p.earned} XP to level {p.level + 1}{p.streakAtRisk ? " · finish one thing to keep your streak" : ""}</p>
            </div>
            <dl className="grid grid-cols-3 gap-3 max-sm:text-center sm:max-w-[340px] sm:grid-cols-1 sm:gap-2.5 refined:sm:max-w-[520px] refined:sm:grid-cols-3 refined:sm:gap-0">
              {[
                { key: "level" as const, value: <><AnimatedNumber value={p.earned - p.levelFrom} /><span className="text-[15px] font-semibold opacity-70">/{p.levelTo - p.levelFrom} XP</span></> },
                { key: "quests" as const, value: <>{questsDone}<span className="text-[15px] font-semibold opacity-70">/3 done</span></> },
                { key: "week" as const, value: <>{weekDays}<span className="text-[15px] font-semibold opacity-70">/5 days</span></> },
              ].map(({ key, value }) => (
                <div key={key} className="min-w-0 sm:flex sm:items-baseline sm:justify-between sm:gap-4 refined:sm:block refined:sm:pl-4 refined:sm:shadow-[inset_1px_0_0_var(--refined-line)] refined:sm:first:pl-0 refined:sm:first:shadow-none">
                  <dt className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground-muted max-sm:justify-center"><span aria-hidden className="hidden size-2 shrink-0 rounded-full refined:inline-block" style={{ background: RINGS[key].to }} />{RINGS[key].label}</dt>
                  <dd className="text-[22px] font-bold tabular-nums leading-tight tracking-[-0.02em] refined:!text-foreground" style={{ color: RINGS[key].to }}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Quests */}
        <Card title="Today's quests" action={`${questsDone} of 3`}>
          <ul className="flex flex-col gap-1">
            {p.quests.map((q) => (
              <li key={q.id} className="flex items-center gap-3 rounded-[16px] px-1 py-2">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300", q.done ? "border-transparent bg-[#16a34a] text-white" : "border-border-strong")}>
                  {q.done && (
                    <motion.svg viewBox="0 0 16 16" className="size-3.5" initial={false}>
                      <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease: CALM_EASE }} />
                    </motion.svg>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-semibold leading-tight", q.done ? "text-foreground-muted" : "text-foreground")}>{q.title}</p>
                  {!q.done && (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                      <motion.span className="block h-full origin-left rounded-full bg-[#16a34a]" initial={false} animate={{ scaleX: Math.max(0.02, q.progress) }} transition={{ duration: 0.7, ease: CALM_EASE }} />
                    </div>
                  )}
                </div>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">+{RULES.questXp}</span>
              </li>
            ))}
          </ul>
          <p className={cn("mt-2 rounded-[14px] px-3 py-2 text-[13px] font-semibold", questsDone === 3 ? "bg-[#16a34a]/12 text-[#15803d] dark:text-[#4ade80]" : "bg-overlay-hover text-foreground-muted")}>
            {questsDone === 3 ? `All three done. +${RULES.allQuestsXp} XP bonus earned` : `Finish all three for a +${RULES.allQuestsXp} XP bonus`}
          </p>
        </Card>

        {/* Streak */}
        <Card title="Streak" action={`Best ${p.longestStreak}`} onAction={() => go("history")}>
          <div className="flex items-center gap-3">
            <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-11 w-8" />
            <div className="min-w-0 flex-1">
              <p className="text-[30px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground"><AnimatedNumber value={p.streak} /> <span className="text-[15px] font-semibold text-foreground-muted">{p.streak === 1 ? "day" : "days"}</span></p>
              <p className="mt-1 text-[13px] text-foreground-muted">{p.streak === 0 ? "Finish anything to start one" : p.streakAtRisk ? "Finish one thing today to keep it" : "Weekends never break it"}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-sky-400/14 px-2.5 py-1.5 text-[12px] font-semibold text-sky-700 dark:text-sky-300" title="Freezes cover a missed weekday">
              <Crystal className="size-4" />
              {r.state!.freezes}/{r.maxFreezes}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {week.map((d, i) => (
              <div key={d.key} className="flex flex-col items-center gap-1.5">
                <motion.span
                  initial={false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className={cn(
                    "grid size-9 place-items-center rounded-full sm:size-10",
                    d.on ? "bg-gradient-to-b from-[#fb923c] to-[#ea580c] text-white shadow-[0_4px_12px_-4px_#ea580c]" : d.ice ? "bg-sky-400/20" : d.today ? "ring-2 ring-[#fb923c]/70 ring-offset-0" : "bg-overlay-hover"
                  )}
                >
                  {d.on ? <Check className="size-4" weight="bold" /> : d.ice ? <Crystal className="size-5" /> : null}
                </motion.span>
                <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Awards */}
      <Card title="Awards" action={`${earnedCount} of ${p.badges.length} · See all`} onAction={() => go("badges")}>
        <p className="-mt-2 mb-3 text-[13px] text-foreground-muted">Closest to earning</p>
        <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {nextUp.map((b) => (
            <li key={b.id} className="w-[124px] shrink-0 snap-start">
              <button type="button" onClick={() => go("badges")} className="hover-surface flex w-full flex-col items-center gap-2 rounded-[20px] px-2 pb-3 pt-3 text-center active:scale-[0.97]">
                <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={72} />
                <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground">{b.name}</span>
                <span className="text-[12px] font-semibold tabular-nums text-foreground-muted">{b.value} / {b.goal}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* League */}
        <Card title="League" action="Standings" onAction={() => go("league")}>
          {tier && league ? (
            <button type="button" onClick={() => go("league")} className="hover-surface -m-1 flex w-[calc(100%+8px)] items-center gap-4 rounded-[20px] p-1 text-left">
              <LeagueBadge from={tier.from} to={tier.to} size={60} />
              <div className="min-w-0 flex-1">
                <p className="text-[19px] font-bold tracking-[-0.02em] text-foreground">{league.tierName}</p>
                <p className="text-[13px] text-foreground-muted">
                  You&apos;re <b className="font-semibold text-foreground">#{league.rank}</b> of {league.size} · {league.xp} XP this week
                </p>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-4">
              <LeagueBadge from={LEAGUES[2].from} to={LEAGUES[2].to} size={60} />
              <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">Compete with other students each week. Only confirmed work counts.</p>
            </div>
          )}
        </Card>

        {/* Shop */}
        <Card title="Spend your gems" action="Shop" onAction={() => go("shop")}>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[26px] font-bold tabular-nums tracking-[-0.03em] text-foreground">
              <Gem className="size-6" />
              <AnimatedNumber value={r.balance} />
            </span>
            <span className="text-[13px] text-foreground-muted">{affordable ? `${affordable} things you can unlock now` : "Keep finishing work to earn more"}</span>
          </div>
          {picks.length > 0 && (
            <ul className="mt-3 grid grid-cols-4 gap-2">
              {picks.map(({ item, price }) => (
                <li key={item.id}>
                  <button type="button" onClick={() => go("shop")} className="hover-surface flex w-full flex-col items-center gap-1.5 rounded-[18px] p-2 active:scale-[0.97]" title={item.name}>
                    <span className="block size-12"><IconTile id={item.id} /></span>
                    <span className="flex items-center gap-1 text-[12px] font-semibold tabular-nums text-foreground-muted"><Gem className="size-3" />{price}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent XP */}
      {recent.length > 0 && (
        <Card title="Recent XP" action="History" onAction={() => go("history")}>
          <ul className="flex flex-col">
            {recent.map((e, i) => (
              <li key={i} className={cn("flex items-center gap-3 py-2.5 text-[14px]", i > 0 && "border-t border-border")}>
                <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                <span className="shrink-0 text-[12px] text-foreground-subtle">{e.day === p.today ? "Today" : DateTime.fromISO(e.day).toFormat("ccc")}</span>
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums" style={{ color: RINGS.level.to }}>+{e.xp}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Everything else, as plain rows */}
      <Card className="p-1.5 sm:p-2">
        <ul className="flex flex-col">
          {[
            { icon: HelpCircle, tint: "#8b5cf6", label: "How XP works", hint: "What earns what", onClick: () => setHowOpen(true) },
            { icon: Settings, tint: "#64748b", label: "Rewards settings", hint: "Sounds, effects, or turn it off", onClick: openPrefs },
          ].map(({ icon: Icon, tint, label, hint, onClick }, i) => (
            <li key={label}>
              <button type="button" onClick={onClick} className={cn("hover-surface flex w-full items-center gap-3 rounded-[18px] px-3 py-2.5 text-left")}>
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] text-white" style={{ background: tint }}>
                  <Icon className="size-[17px]" weight="bold" />
                </span>
                <span className={cn("min-w-0 flex-1", i > 0 && "")}>
                  <span className="block text-[15px] font-semibold text-foreground">{label}</span>
                  <span className="block text-[13px] text-foreground-muted">{hint}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-foreground-subtle" />
              </button>
            </li>
          ))}
        </ul>
      </Card>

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
