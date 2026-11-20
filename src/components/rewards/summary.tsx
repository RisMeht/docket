"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, HelpCircle, Settings } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { SHOP, currentDrop, dropEnd, itemById, priceFor } from "@/lib/rewards/catalog";
import { ArtFit, rarityClass, rarityName } from "@/components/rewards/item-art";
import { Pet } from "@/components/rewards/pet";
import { MOOD_LINE, moodFor, stageFor } from "@/lib/rewards/pets";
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

export function RewardsSummary({ r, initials, go, openPrefs }: { r: R; initials: string; go: (tab: "badges" | "shop" | "league" | "history" | "invite" | "guide" | "locker" | "pass") => void; openPrefs: () => void }) {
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

      <RushBanner r={r} />
      <div className="grid gap-4 md:grid-cols-2">
        <CompanionCard r={r} go={go} />
        <PassCard r={r} go={go} />
      </div>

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
                  {!q.done && q.progress > 0 && <span className="text-[12px] tabular-nums text-foreground-muted">{Math.round(q.progress * 100)}%</span>}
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
                        <span className="text-[11px] tabular-nums text-foreground-muted">{b.value}/{b.goal}</span>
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
                        <span className="w-5 text-right font-semibold tabular-nums text-foreground-muted">{x.rank}</span>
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

          <GemWallet r={r} go={go} picks={picks} initials={initials} />

          {recent.length > 0 && (
            <Card title="Recent XP" action="History" onAction={() => go("history")}>
              <ul className="flex flex-col">
                {recent.map((e, i) => (
                  <li key={i} className={cn("flex items-center gap-3 py-2 text-[14px]", i > 0 && "border-t border-[var(--hairline)]")}>
                    <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                    <span className="shrink-0 text-[12px] text-foreground-muted">{e.day === p.today ? "Today" : DateTime.fromISO(e.day).toFormat("ccc")}</span>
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

const SOURCE: Record<string, string> = { assignment: "Assignments", task: "Tasks", streak: "Streak", day: "Cleared days", week: "Clean weeks", quest: "Quests", badge: "Awards", gift: "Welcome gift" };
const SOURCE_COLOR: Record<string, string> = { assignment: "#2563eb", task: "#0d9488", streak: "#ea580c", day: "#16a34a", week: "#15803d", quest: "#7c3aed", badge: "#d97706", gift: "#94a3b8" };

/** Where your gems come from and where they're going: this week's earnings
 * by day and by source, what you're saving for, and the drop that's on. */
function GemWallet({ r, go, picks, initials }: { r: R; go: (tab: "shop") => void; picks: { item: (typeof SHOP)[number]; price: number }[]; initials: string }) {
  const p = r.progress!;
  const today = DateTime.fromISO(p.today);
  const days = Array.from({ length: 7 }, (_, i) => today.minus({ days: 6 - i }).toISODate()!);
  const recent = p.events.filter((e) => e.xp > 0 && e.day >= days[0]);
  const perDay = days.map((d) => recent.filter((e) => e.day === d).reduce((n, e) => n + e.xp, 0));
  const week = perDay.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...perDay);
  const bySource = Object.entries(recent.reduce<Record<string, number>>((m, e) => ({ ...m, [e.kind]: (m[e.kind] ?? 0) + e.xp }), {})).sort((a, b) => b[1] - a[1]);
  const saving = r.wishlist.map(itemById).filter((i): i is NonNullable<typeof i> => !!i && !r.owns(i.id));
  const target = saving[0] ?? picks[0]?.item ?? null;
  const targetPrice = target ? priceFor(target, p.today) : 0;
  const drop = currentDrop();
  // At this week's pace, how many days until the target.
  const pace = week / 7;
  const daysTo = target && pace > 0 ? Math.ceil(Math.max(0, targetPrice - r.balance) / pace) : null;

  return (
    <Card title="Gem wallet" action="Shop" onAction={() => go("shop")}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[30px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground"><Gem className="size-7" /><AnimatedNumber value={r.balance} /></p>
          <p className="mt-1 text-[13px] text-foreground-muted"><span className="font-semibold text-foreground">+{week.toLocaleString()}</span> in the last 7 days</p>
        </div>
        <ol className="flex h-14 items-end gap-1" aria-label="Gems earned each day this week">
          {perDay.map((n, i) => (
            <li key={days[i]} className="flex flex-col items-center gap-1">
              <motion.span className={cn("w-3.5 rounded-full", days[i] === p.today ? "bg-accent" : "bg-overlay-hover-strong")} initial={{ height: 3 }} animate={{ height: Math.max(3, (n / max) * 40) }} transition={{ duration: 0.5, ease: CALM_EASE, delay: i * 0.03 }} title={`${n} on ${DateTime.fromISO(days[i]).toFormat("ccc")}`} />
              <span className="text-[10px] font-semibold text-foreground-muted">{DateTime.fromISO(days[i]).toFormat("ccccc")}</span>
            </li>
          ))}
        </ol>
      </div>
      {bySource.length > 0 && (
        <>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full">
            {bySource.map(([k, n]) => <span key={k} style={{ width: `${(n / week) * 100}%`, background: SOURCE_COLOR[k] ?? "#94a3b8" }} />)}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-foreground-muted">
            {bySource.slice(0, 5).map(([k, n]) => (
              <li key={k} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: SOURCE_COLOR[k] ?? "#94a3b8" }} />{SOURCE[k] ?? k} <span className="font-semibold tabular-nums text-foreground">{n}</span></li>
            ))}
          </ul>
        </>
      )}
      {target && (
        <button type="button" onClick={() => go("shop")} className="hover-surface -mx-1 mt-4 flex w-[calc(100%+8px)] items-center gap-3 rounded-[18px] border-t border-[var(--hairline)] p-1 pt-4 text-left">
          <span className={cn("shop-card-stage relative grid size-14 shrink-0 place-items-center overflow-hidden !m-0", rarityClass(target))}>
            {target.kind === "title" ? <span className="px-1 text-center text-[9px] font-bold leading-tight text-foreground">{target.name}</span> : <ArtFit still scale="0.7" item={target} size="md" initials={initials} icon={r.equipped.icon} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold text-foreground-muted">{saving.length ? "Saving for" : "Something to save for"} · {rarityName(target)}</span>
            <span className="block truncate text-[15px] font-semibold text-foreground">{target.name}</span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (r.balance / Math.max(1, targetPrice)) * 100)}%` }} /></span>
            <span className="mt-1 block text-[12px] text-foreground-muted">{r.balance >= targetPrice ? "You can get it now" : `${(targetPrice - r.balance).toLocaleString()} to go${daysTo ? `, about ${daysTo} day${daysTo === 1 ? "" : "s"} at your pace` : ""}`}</span>
          </span>
        </button>
      )}
      {drop?.open && (
        <button type="button" onClick={() => go("shop")} className="hover-surface mt-3 flex w-full items-center gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3 text-left text-foreground">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-rose-600 dark:text-rose-300">Drop</span>
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{drop.drop.name} is on</span>
          <span className="text-[12px] tabular-nums text-foreground-muted">ends {DateTime.fromMillis(dropEnd(drop.drop)).toFormat("LLL d")}</span>
        </button>
      )}
    </Card>
  );
}

/** A live Gem Rush, front and center while it runs. */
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

/** Your companion: how grown it is and how it feels today. */
function CompanionCard({ r, go }: { r: R; go: (tab: "shop" | "locker") => void }) {
  const p = r.progress!;
  const { data: me } = useMe();
  const id = r.equipped.pet;
  if (!id) {
    return (
      <Card title="Companion" action="Adopt one" onAction={() => go("shop")}>
        <div className="flex items-center gap-4">
          <div className="flex -space-x-6">
            <Pet id="pet-sprout" stage="baby" className="size-16" />
            <Pet id="pet-mochi" stage="grown" className="size-20" />
            <Pet id="pet-fox" stage="kid" className="size-16" />
          </div>
          <p className="min-w-0 flex-1 text-[14px] leading-snug text-foreground-muted">Adopt an egg in the shop. It hatches and grows with every assignment you finish.</p>
        </div>
      </Card>
    );
  }
  const since = Math.max(0, p.earned - (r.prefs.pets?.[id] ?? p.earned));
  const st = stageFor(since);
  const mood = moodFor(p.streak, p.streakAtRisk);
  const name = itemById(id)?.name ?? "Your companion";
  return (
    <Card title="Companion" action="Change" onAction={() => go("locker")}>
      <div className="flex items-center gap-4">
        <Pet id={id} stage={st.stage} mood={mood} crown={me?.user?.guideTier === "og"} className="size-28 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-bold tracking-[-0.02em] text-foreground">{name}</p>
          <p className="text-[13px] font-semibold text-foreground-muted">{st.name}</p>
          <p className="mt-1 text-[13px] leading-snug text-foreground-muted">{st.stage === "egg" ? "Still in its egg. Everything you finish helps it hatch." : MOOD_LINE[mood]}</p>
          {st.next && (
            <>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                <motion.span className="origin-left block h-full rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, st.into) }} transition={{ duration: 0.6, ease: CALM_EASE }} />
              </div>
              <p className="mt-1 text-[12px] text-foreground-muted">{(st.next.at - since).toLocaleString()} XP until {st.stage === "egg" ? "it hatches" : st.next.name.toLowerCase()}</p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

/** Where you are on this season's Docket Pass. */
function PassCard({ r, go }: { r: R; go: (tab: "pass") => void }) {
  const p = r.progress!;
  const { data: me } = useMe();
  const st = passState(p.events, me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : null;
  const ready = SEASON.tiers.filter((t) => t.n <= st.tier && ((t.free && !mine?.free.includes(t.n)) || (mine?.premium && !mine.paid.includes(t.n)))).length;
  return (
    <Card title={`Docket Pass · ${SEASON.name}`} action={ready ? `${ready} to claim` : "Open"} onAction={() => go("pass")}>
      <button type="button" onClick={() => go("pass")} className="w-full text-left">
        <div className="flex items-end gap-3">
          <p className="text-[40px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{st.tier}<span className="text-[16px] text-foreground-muted">/{SEASON.tiers.length}</span></p>
          <p className="pb-1 text-[13px] text-foreground-muted">{mine?.premium ? "Premium" : "Free lane"}</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.span className="origin-left block h-full rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, st.into) }} transition={{ duration: 0.6, ease: CALM_EASE }} />
        </div>
        <p className="mt-1.5 text-[13px] text-foreground-muted">{st.tier >= SEASON.tiers.length ? "You finished the pass." : `${st.toNext} XP to tier ${st.tier + 1}`}</p>
        <div className="mt-3 flex gap-1">
          {SEASON.tiers.map((t) => <span key={t.n} className={cn("h-1.5 flex-1 rounded-full", t.n <= st.tier ? "bg-accent" : "bg-overlay-hover-strong")} />)}
        </div>
      </button>
    </Card>
  );
}
