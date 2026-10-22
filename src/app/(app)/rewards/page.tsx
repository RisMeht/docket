"use client";

import { useLastDefined } from "@/lib/use-last-defined";

import { Suspense, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, HelpCircle, Lock, Play, Settings } from "@/components/icons";
import { LeagueTab } from "@/components/rewards/league-tab";
import { InviteHub } from "@/components/rewards/invite-hub";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { playRewardSound } from "@/lib/rewards/sounds";
import { playFx } from "@/lib/rewards/fx";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { IconTile, LevelRing, RewardAvatar } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { useTheme, SCENES } from "@/components/theme-provider";
import { openUi } from "@/lib/ui-bus";
import { FLAME_SKINS, GLOWS, SHOP, SLOT_KIND, dealOfDay, itemById, priceFor, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { RULES, type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "shop" | "locker" | "league" | "badges" | "invite" | "guide" | "history";
const TABS: Tab[] = ["overview", "shop", "locker", "league", "badges", "invite", "guide", "history"];
type R = ReturnType<typeof useRewards>;
const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 380, damping: 30 } as const;

const rarityOf = (price: number) => (price <= 70 ? "common" : price <= 150 ? "rare" : price <= 260 ? "epic" : "legendary");
const tileRarity = (item: ShopItem) => (item.guideOnly ? "guide" : item.giftOnly ? "gift" : item.kind === "title" && item.badge ? "epic" : rarityOf(item.price));

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab");
  const [tab, setTab] = useState<Tab>(TABS.includes(asked as Tab) ? (asked as Tab) : "overview");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const initials = (me?.user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  if (r.shared) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-6">
        <PageHeading eyebrow="Rewards" title="Rewards" subtitle="Rewards are for your own workspace. Switch back to earn XP." />
      </div>
    );
  }
  if (r.state && !r.enabled) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 p-8 text-center">
        <Gem className="size-14 opacity-60" />
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-foreground">Rewards are off</h1>
        <p className="text-[14.5px] leading-relaxed text-foreground-muted">XP, streaks and the shop are hidden everywhere. Your progress is saved, so nothing is lost if you turn them back on.</p>
        <button onClick={() => void r.setPrefs({ enabled: true })} className="glass-tint h-11 rounded-full px-6 text-[14.5px] font-semibold text-accent-foreground">
          Turn Rewards on
        </button>
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4 md:p-6">
        <div className="h-52 animate-pulse rounded-[28px] bg-overlay-hover" />
        <div className="h-72 animate-pulse rounded-[28px] bg-overlay-hover" />
      </div>
    );
  }
  const p = r.progress;
  const earnedBadges = p.badges.filter((b) => b.earned).length;
  const flame = p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
      {/* ---------------------------------------------------------------- hero */}
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="reward-glass reward-hero-calm relative overflow-hidden rounded-[28px] p-5 sm:p-7" style={{ position: "relative" }}>
        <div className="relative flex flex-wrap items-center gap-x-8 gap-y-6 max-sm:flex-col max-sm:text-center">
          <div className="relative">
            <LevelRing level={p.level} progress={p.levelProgress} size={112} stroke={8}>
              <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} className="size-[56px]" />
            </LevelRing>
            <span
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 px-3 py-1 text-[12px] font-bold tabular-nums text-white shadow-[0_6px_14px_-6px_rgba(99,102,241,0.9)]"
              style={{ position: "absolute" }}
            >
              Level {p.level}
            </span>
          </div>

          <div className="min-w-[200px] flex-1 max-sm:w-full">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-foreground-subtle">
              {r.equipped.title ? SHOP.find((s) => s.id === r.equipped.title)?.name : "Your progress"}
            </p>
            <h1 className="mt-0.5 text-[32px] font-semibold leading-[1.05] tracking-[-0.04em] text-foreground sm:text-[38px]">{p.levelTitle}</h1>
            <div className="mx-auto mt-4 max-w-sm sm:mx-0">
              <div className="mb-1.5 flex items-baseline justify-between text-[12.5px] text-foreground-muted">
                <span className="font-semibold tabular-nums text-foreground">{p.earned - p.levelFrom} XP</span>
                <span className="tabular-nums">{p.levelTo - p.earned} to level {p.level + 1}</span>
              </div>
              <div className="reward-track h-2.5 overflow-hidden rounded-full">
                <motion.span
                  className="reward-fill bar-sheen block h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(3, p.levelProgress * 100)}%` }}
                  transition={{ duration: 1.1, ease: EASE, delay: 0.15 }}
                />
              </div>
            </div>
          </div>

          <div className="flex w-full gap-3 sm:w-auto">
            <div className="flex-1 reward-chip px-4 py-3 sm:min-w-[116px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">To spend</p>
              <p className="mt-1 flex items-center gap-1.5 text-[22px] font-bold leading-none tabular-nums tracking-tight text-foreground">
                <Gem className="size-5" />
                <AnimatedNumber value={r.balance} />
              </p>
            </div>
            <div className="flex-1 reward-chip px-4 py-3 sm:min-w-[116px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">Streak</p>
              <p className="mt-1 flex items-center gap-1 text-[22px] font-bold leading-none tabular-nums tracking-tight text-[#ea580c]">
                <Flame state={flame} className="h-6 w-[19px]" />
                <AnimatedNumber value={p.streak} />
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      <div className="flex items-center gap-2">
        {/* Everything Rewards in one row: it scrolls sideways on phones. */}
        <div className="scroll-fade-x -mx-1 min-w-0 flex-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&>*]:w-max [&_button]:whitespace-nowrap">
          <SlidingSegment
            value={tab}
            onChange={(v) => {
              setTab(v);
              window.history.replaceState(null, "", v === "overview" ? "/rewards" : `/rewards?tab=${v}`);
            }}
            options={[
              { value: "overview", label: "Overview" },
              { value: "shop", label: "Shop" },
              { value: "locker", label: "My stuff" },
              { value: "league", label: "League" },
              { value: "badges", label: `Badges ${earnedBadges}/${p.badges.length}` },
              { value: "invite", label: "Invite · 300 gems" },
              { value: "guide", label: me?.user?.isGuide ? "Guide" : "Guides" },
              { value: "history", label: "History" },
            ]}
          />
        </div>
        <button onClick={() => openUi("rewards-tour")} aria-label="How Rewards works" title="How it works" className="glass-control flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
          <HelpCircle className="size-4" />
        </button>
        <button onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Settings" className="glass-control flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
          <Settings className="size-4" />
        </button>
      </div>

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Rewards settings</DialogTitle>
          <DialogDescription>Choose how much of Rewards you see.</DialogDescription>
          <div className="mt-2">
            <RewardsSettings />
          </div>
          <button onClick={() => { setPrefsOpen(false); void r.setPrefs({ enabled: false }); }} className="mt-3 h-10 w-full rounded-full text-[13.5px] font-semibold text-danger transition-colors hover:bg-danger-soft">
            Turn off Rewards
          </button>
        </DialogContent>
      </Dialog>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.26, ease: EASE }} className="flex flex-col gap-6">
          {tab === "overview" && <Overview r={r} />}
          {tab === "league" && <LeagueTab />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "shop" && <Shop r={r} initials={initials} />}
          {tab === "locker" && <Locker r={r} initials={initials} name={me?.user?.name ?? ""} goShop={() => setTab("shop")} />}
          {tab === "invite" && <InviteHub embedded />}
          {tab === "guide" && <GuideHub embedded />}
          {tab === "history" && <History r={r} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="glass-text text-[16px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
        {hint && <span className="glass-text text-[12px] font-medium text-foreground-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------- overview
function Overview({ r }: { r: R }) {
  const p = r.progress!;
  const frozen = new Set(r.state!.frozenDays);
  const active = new Set(p.activeDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = DateTime.fromISO(p.today).startOf("week").plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccc"), on: active.has(key), ice: frozen.has(key), today: key === p.today, weekend: d.weekday >= 6, future: key > p.today };
  });
  const weeks = 14;
  const start = DateTime.fromISO(p.today).startOf("week").minus({ weeks: weeks - 1 });
  const days = Array.from({ length: weeks * 7 }, (_, i) => start.plus({ days: i }).toISODate()!);
  const questsDone = p.quests.filter((q) => q.done).length;

  return (
    <>
      {/* quests: a three step track that ends in a bonus */}
      <Section title="Today's quests" hint={`${questsDone} of 3`}>
        <div className="reward-glass rounded-[26px] p-4 sm:p-5" style={{ position: "relative" }}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {p.quests.map((q, i) => (
              <motion.li key={q.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.05 + i * 0.05 }} className={cn("relative overflow-hidden rounded-[18px] border p-4", q.done ? "border-emerald-500/35 bg-emerald-500/8" : "border-border bg-surface/60")}>
                <div className="flex items-center justify-between">
                  <span className={cn("flex size-9 items-center justify-center rounded-full", q.done ? "bg-emerald-500 text-white shadow-[0_6px_12px_-6px_rgba(16,185,129,0.9)]" : "bg-overlay-hover text-foreground-subtle")}>
                    <AnimatePresence initial={false} mode="wait">
                      {q.done ? (
                        <motion.span key="d" initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
                          <Check className="size-[18px]" weight="bold" />
                        </motion.span>
                      ) : (
                        <motion.span key="n" className="text-[13px] font-bold tabular-nums">{i + 1}</motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                  <GemAmount n={`+${RULES.questXp}`} size="sm" className="text-foreground-muted" />
                </div>
                <p className="mt-3 text-[14.5px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{q.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-foreground-muted">{q.hint}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                  <motion.span className="block h-full rounded-full bg-emerald-500" initial={{ width: 0 }} animate={{ width: `${q.progress * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
                </div>
              </motion.li>
            ))}
          </ul>
          <div className={cn("mt-3 flex items-center gap-3 rounded-[16px] px-4 py-2.5 text-[13px] transition-colors", questsDone === 3 ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : "bg-overlay-hover text-foreground-muted")}>
            <Gem className="size-5" />
            <span className="font-semibold">{questsDone === 3 ? `Bonus earned: +${RULES.allQuestsXp} XP` : `Finish all three for a +${RULES.allQuestsXp} XP bonus`}</span>
          </div>
        </div>
      </Section>

      {/* streak */}
      <Section title="Streak" hint={`Best: ${p.longestStreak} ${p.longestStreak === 1 ? "day" : "days"}`}>
        <div className="reward-glass rounded-[26px] p-5 sm:p-6" style={{ position: "relative" }}>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-3">
              <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-16 w-12" />
              <div>
                <p className="text-[40px] font-bold leading-none tabular-nums tracking-tight text-foreground">
                  <AnimatedNumber value={p.streak} />
                </p>
                <p className="mt-1 text-[13px] text-foreground-muted">{p.streak === 0 ? "Finish something to start" : p.streakAtRisk ? "Finish one thing to keep it" : "day streak"}</p>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2 rounded-[18px] bg-sky-400/12 px-3.5 py-2.5 text-[12.5px] font-semibold text-sky-700 dark:text-sky-300">
              <Crystal className="size-5" />
              {r.state!.freezes} of {r.maxFreezes} freezes
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-2">
            {week.map((d, i) => (
              <motion.div key={d.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.1 + i * 0.045 }} className="flex flex-col items-center gap-1.5">
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full sm:size-12",
                    d.on ? "bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-[0_8px_16px_-8px_rgba(249,115,22,0.9)]" : d.ice ? "bg-sky-400/20" : d.today ? "bg-overlay-hover-strong ring-2 ring-orange-400/70" : "bg-overlay-hover"
                  )}
                >
                  {d.on ? <Flame className="h-6 w-4.5" /> : d.ice ? <Crystal className="size-6" /> : d.weekend ? <span className="size-1.5 rounded-full bg-foreground-subtle/50" /> : d.future ? null : <span className="size-1.5 rounded-full bg-danger/50" />}
                </span>
                <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label}</span>
              </motion.div>
            ))}
          </div>

          <div className="mt-6 overflow-x-auto pb-1">
            <div className="grid grid-flow-col gap-[5px]" style={{ gridTemplateRows: "repeat(7, 14px)" }}>
              {days.map((d) => (
                <span key={d} title={d} className={cn("size-[14px] rounded-[4px]", d > p.today ? "opacity-0" : active.has(d) ? "bg-orange-500" : frozen.has(d) ? "bg-sky-400" : "bg-overlay-hover-strong")} />
              ))}
            </div>
          </div>
          <p className="glass-note mt-4 text-[12.5px] text-foreground-muted">Weekends never break your streak. Freezes cover a missed weekday for you.</p>
        </div>
      </Section>

      <Section title="How XP works">
        <div className="reward-glass rounded-[26px] p-2 sm:p-3" style={{ position: "relative" }}>
          <ul className="grid sm:grid-cols-2">
            {[
              ["Finish an assignment", `${RULES.assignmentBase} XP, more for big ones`],
              ["Turn it in early", `Up to +${RULES.earlyThreeDays}, and +${RULES.turnedIn} for handing in`],
              ["Finish a task", `${RULES.taskBase} XP, more for steps and focus`],
              ["Keep a streak", "Bonus XP each day, up to +20"],
              ["Clear a day", `+${RULES.clearTheDay} when everything due is done`],
              ["Clean week", `+${RULES.cleanWeek} for a week with nothing missed`],
            ].map(([a, b]) => (
              <li key={a} className="flex items-center gap-3 rounded-[16px] px-3.5 py-3">
                <Gem className="size-5 shrink-0" />
                <span className="text-[13.5px] leading-snug text-foreground-muted">
                  <b className="font-semibold text-foreground">{a}.</b> {b}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="glass-note mt-3 text-[12.5px] text-foreground-muted">XP counts what you actually finish. Undoing something takes its XP back, and daily limits stop a quick burst running away with it.</p>
      </Section>
    </>
  );
}

// ------------------------------------------------------------- badges
function Badges({ r }: { r: R }) {
  const [open, setOpen] = useState<BadgeStatus | null>(null);
  // Keep the badge on screen while its window animates closed.
  const shownBadge = useLastDefined(open);
  const groups = useMemo(() => {
    const out = new Map<string, BadgeStatus[]>();
    for (const b of r.progress!.badges) out.set(b.group, [...(out.get(b.group) ?? []), b]);
    return [...out];
  }, [r.progress]);
  return (
    <>
      {groups.map(([group, badges]) => (
        <Section key={group} title={group} hint={`${badges.filter((b) => b.earned).length} of ${badges.length}`}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {badges.map((b, i) => (
              <motion.li key={b.id} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: i * 0.035 }}>
                <button onClick={() => setOpen(b)} className={cn("group flex w-full flex-col items-center gap-2.5 rounded-[22px] border px-3 pb-4 pt-5 text-center transition-[transform,border-color,background-color] duration-200 active:scale-[0.97]", b.earned ? "border-amber-500/50 bg-[color-mix(in_srgb,var(--surface)_90%,#f59e0b_10%)] shadow-[0_10px_24px_-16px_rgba(245,158,11,0.6)]" : "border-border bg-surface/90")}>
                  <Medal id={b.id} tier={tierFor(b.bonus)} earned={b.earned} progress={b.value / b.goal} size={72} />
                  <span className="block">
                    <span className="block text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.name}</span>
                    <span className={cn("mt-0.5 block text-[12px] font-semibold tabular-nums", b.earned ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{b.earned ? `+${b.bonus} XP` : `${b.value} / ${b.goal}`}</span>
                  </span>
                </button>
              </motion.li>
            ))}
          </ul>
        </Section>
      ))}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-xs text-center">
          {shownBadge && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Medal id={shownBadge.id} tier={tierFor(shownBadge.bonus)} earned={shownBadge.earned} progress={shownBadge.value / shownBadge.goal} size={120} />
              <DialogTitle className="mt-2 text-[22px]">{shownBadge.name}</DialogTitle>
              <DialogDescription>{shownBadge.desc}</DialogDescription>
              {shownBadge.earned ? (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-[12.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" weight="bold" /> Earned
                </span>
              ) : (
                <div className="mt-1 w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="block h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${(shownBadge.value / shownBadge.goal) * 100}%` }} transition={{ duration: 0.7, ease: EASE }} />
                  </div>
                  <p className="mt-1.5 text-[12.5px] tabular-nums text-foreground-muted">{shownBadge.value} of {shownBadge.goal}</p>
                </div>
              )}
              <GemAmount n={`+${shownBadge.bonus} XP`} className="mt-1 text-foreground-muted" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ------------------------------------------------------------- shop
function EffectPreview({ id }: { id: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const play = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) playFx(id, r.left + r.width / 2, r.top + r.height / 2);
  };
  return (
    <button ref={ref} type="button" onClick={play} aria-label="Preview this effect" className="group relative grid size-12 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_8px_18px_-8px_rgba(16,185,129,0.9)] transition-transform active:scale-90">
      <Check className="size-6" weight="bold" />
      <span className="absolute -bottom-6 whitespace-nowrap text-[10.5px] font-semibold text-foreground-muted opacity-80">Tap to try</span>
    </button>
  );
}

function Shop({ r, initials }: { r: R; initials: string }) {
  const { scene, setScene } = useTheme();
  const level = r.progress!.level;
  const earned = new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id));
  const [flash, setFlash] = useState<string | null>(null);
  const router = useRouter();
  const [prize, setPrize] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [filter, setFilter] = useState<"all" | "afford" | "owned">("all");
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const { data: me } = useMe();
  const isGuide = !!me?.user?.isGuide;
  const today = DateTime.now().toISODate()!;
  const deal = dealOfDay(today);
  const dealItem = deal ? itemById(deal.id) : undefined;
  const ownsGift = SHOP.some((i) => i.giftOnly && !i.referral && r.owns(i.id));
  const sections: { id: string; title: string; hint: string; kinds: ShopItem["kind"][]; only?: "guide" | "gift" | "invite" }[] = [
    { id: "guide", title: "Guide shelf", hint: isGuide ? "Free for Docket Guides" : "Only Docket Guides can claim these", kinds: ["icon", "frame", "effect", "flame", "glow", "sound", "title"], only: "guide" },
    { id: "invite", title: "Invite rewards", hint: "Bring friends to unlock these", kinds: ["icon", "frame", "effect", "flame", "title"], only: "invite" },
    ...(ownsGift ? [{ id: "gift", title: "Gifts from Docket", hint: "Can't be bought, only given", kinds: ["icon", "frame", "effect", "flame", "title"] as ShopItem["kind"][], only: "gift" as const }] : []),
    { id: "perk", title: "Upgrades", hint: "Permanent perks", kinds: ["perk"] },
    { id: "flame", title: "Flame skins", hint: "Recolor your streak flame", kinds: ["flame"] },
    { id: "icon", title: "Profile icons", hint: "Replace your initials", kinds: ["icon"] },
    { id: "frame", title: "Frames", hint: "A ring around your icon", kinds: ["frame"] },
    { id: "effect", title: "Check-off effects", hint: "Tap one to preview", kinds: ["effect"] },
    { id: "glow", title: "Today glows", hint: "Color in the greeting card", kinds: ["glow"] },
    { id: "sound", title: "Sounds", hint: "Tap to hear", kinds: ["sound"] },
    { id: "theme", title: "Themes", hint: "Cinematic backgrounds", kinds: ["theme"] },
    { id: "title", title: "Titles", hint: "Shown under your name", kinds: ["title"] },
    { id: "freeze", title: "Extras", hint: "Streak freezes", kinds: ["freeze"] },
  ];
  const inSection = (i: ShopItem, sec: (typeof sections)[number]) =>
    sec.kinds.includes(i.kind) && (sec.only === "guide" ? !!i.guideOnly : sec.only === "invite" ? !!i.referral : sec.only === "gift" ? !!i.giftOnly && !i.referral : !i.guideOnly && !i.giftOnly);
  const passes = (i: ShopItem) => filter === "all" || (filter === "owned" ? r.owns(i.id) : !r.owns(i.id) && priceFor(i, today) <= r.balance && i.price > 0 && !i.guideOnly && !i.giftOnly && (!i.minLevel || i.minLevel <= level));

  async function openBox() {
    if (opening) return;
    setOpening(true);
    const got = await r.buy("mystery", "Mystery box");
    setTimeout(() => {
      setOpening(false);
      if (got) setPrize(got);
    }, 900);
  }
  const slotOf = (k: ShopItem["kind"]) => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;

  function preview(item: ShopItem) {
    if (item.kind === "icon") return <span className="block size-14"><IconTile id={item.id} /></span>;
    if (item.kind === "frame") return <RewardAvatar initials={initials} icon={r.equipped.icon} frame={item.id} className="size-12" />;
    if (item.kind === "effect") return <EffectPreview id={item.id} />;
    if (item.kind === "freeze") return <Crystal className="size-12" />;
    if (item.kind === "perk") return <span className="flex items-center gap-3"><Crystal className="size-12" /><span className="text-[13px] font-semibold text-foreground-muted">{item.id === "perk-weekly" ? "+1 every Monday" : item.id === "perk-vault" ? "+1 freeze slot" : "Hold 3 freezes"}</span></span>;
    if (item.kind === "flame") {
      const k = FLAME_SKINS[item.id];
      return <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-14 w-11" /></span>;
    }
    if (item.kind === "glow") return <span className="block h-full w-full rounded-[14px]" style={{ background: GLOWS[item.id], backgroundColor: "var(--surface)" }} />;
    if (item.kind === "sound") return <button onClick={() => playRewardSound(item.id)} aria-label="Play" className="grid size-12 place-items-center rounded-full bg-[var(--rar)] text-white shadow-md transition-transform active:scale-90"><Play className="size-5" weight="bold" /></button>;
    if (item.kind === "title") return <span className="rounded-full bg-overlay-hover-strong px-3 py-1 text-[12.5px] font-bold text-foreground">{item.name}</span>;
    const id = item.id.replace("scene-", "");
    return <span className="block h-full w-full rounded-[14px] bg-cover bg-center" style={{ backgroundImage: `url(/scenes/${id}-light.webp)` }} />;
  }

  return (
    <>
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-[20px] bg-surface/85 p-2 shadow-[inset_0_0_0_1px_var(--border),0_10px_24px_-16px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1.5">
          <Gem className="size-[18px]" />
          <span className="text-[14px] font-bold tabular-nums text-foreground"><AnimatedNumber value={r.balance} /></span>
          <span className="text-[12px] text-foreground-muted">to spend</span>
        </div>
        <div className="flex items-center rounded-full bg-overlay-hover p-0.5 text-[12px] font-semibold">
          {(["all", "afford", "owned"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full px-2.5 py-1 transition-colors", filter === f ? "bg-surface text-foreground shadow-sm" : "text-foreground-muted")}>
              {f === "all" ? "All" : f === "afford" ? "Can buy" : "Owned"}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
          {sections.map((s) => (
            <button key={s.id} onClick={() => refs.current[s.id]?.scrollIntoView({ behavior: "smooth", block: "start" })} className="shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              {s.title}
            </button>
          ))}
        </div>
      </div>

      {filter === "all" && (
        <div className="grid gap-3 md:grid-cols-2">
          {dealItem && deal && (
            <div className={cn("shop-feature flex items-center gap-4 p-4", `rarity-${tileRarity(dealItem)}`)}>
              <div className="shop-stage relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-[18px]">{preview(dealItem)}</div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rar)]">Deal of the day</p>
                <p className="truncate text-[17px] font-semibold tracking-tight text-foreground">{dealItem.name}</p>
                <p className="text-[12.5px] text-foreground-muted">
                  <span className="line-through">{dealItem.price}</span> <b className="text-foreground">{deal.price}</b> gems, 40% off until midnight
                </p>
                <div className="mt-2 w-36">
                  {r.owns(dealItem.id) ? (
                    <TileButton on label="Owned" disabled />
                  ) : dealItem.minLevel && level < dealItem.minLevel ? (
                    <TileButton disabled label={`Level ${dealItem.minLevel}`} />
                  ) : (
                    <TileButton disabled={r.balance < deal.price} price={deal.price} label={r.balance < deal.price ? `${deal.price - r.balance} more` : "Buy"} onClick={() => void r.buy(dealItem.id, dealItem.name)} />
                  )}
                </div>
              </div>
            </div>
          )}
          {(() => {
            const box = itemById("mystery")!;
            const locked = !!box.minLevel && level < box.minLevel;
            return (
              <div className="shop-feature rarity-epic flex items-center gap-4 p-4">
                <div className={cn("grid size-24 shrink-0 place-items-center rounded-[18px] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 text-[44px] shadow-[0_14px_30px_-14px_rgba(139,92,246,0.9)]", opening ? "mystery-open" : "mystery-box")}>
                  <span aria-hidden>🎁</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rar)]">Mystery box</p>
                  <p className="text-[17px] font-semibold tracking-tight text-foreground">Something you don&apos;t own yet</p>
                  <p className="text-[12.5px] text-foreground-muted">Icons, frames, flames, effects, sounds or titles. Could be legendary.</p>
                  <div className="mt-2 w-36">
                    {locked ? <TileButton disabled label={`Level ${box.minLevel}`} /> : <TileButton disabled={opening || r.balance < box.price} price={box.price} label={opening ? "Opening…" : r.balance < box.price ? `${box.price - r.balance} more` : "Buy"} onClick={() => void openBox()} />}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {sections.map((sec) => {
        const list = SHOP.filter((i) => inSection(i, sec) && passes(i));
        if (!list.length) return null;
        return (
        <section key={sec.id} ref={(el) => { refs.current[sec.id] = el; }} className="scroll-mt-20">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="glass-text text-[16px] font-semibold tracking-[-0.02em] text-foreground">{sec.title}</h2>
            <span className="glass-text text-[12px] font-medium text-foreground-muted">{sec.hint}</span>
          </div>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {list.map((item, idx) => {
              const sceneId = item.kind === "theme" ? item.id.replace("scene-", "") : null;
              const label = sceneId ? (SCENES.find((s) => s.id === sceneId)?.label ?? item.name) : item.name;
              const owned = item.kind === "title" && item.badge ? earned.has(item.badge) : r.owns(item.id);
              const slot = item.kind === "freeze" || item.kind === "theme" || item.kind === "perk" ? null : slotOf(item.kind);
              const equipped = slot ? r.equipped[slot] === item.id : sceneId ? scene === sceneId : false;
              const levelLocked = !!item.minLevel && level < item.minLevel && !owned;
              const price = priceFor(item, today);
              const need = price - r.balance;
              const rarity = tileRarity(item);
              const freezeFull = item.kind === "freeze" && r.state!.freezes >= r.maxFreezes;
              return (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "0px 0px -40px 0px" }}
                  transition={{ ...SPRING, delay: (idx % 3) * 0.05 }}
                  className={cn("shop-tile flex flex-col gap-3 p-3", `rarity-${rarity}`, flash === item.id && "buy-flash", item.kind === "perk" && "col-span-2")}
                  data-equipped={equipped || owned && item.kind === "perk" ? true : undefined}
                >
                  <div className={cn("shop-stage relative", (item.kind === "theme" || item.kind === "glow") && "!p-0 overflow-hidden", item.kind === "perk" && "perk-stage")}>
                    {preview(item)}
                    {levelLocked && (
                      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2" style={{ position: "absolute" }}>
                        <span className="flex items-center gap-1 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-bold text-foreground-muted shadow-sm"><Lock className="size-3" weight="bold" /> Level {item.minLevel}</span>
                      </span>
                    )}
                    {equipped && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--rar)] text-white" style={{ position: "absolute" }}><Check className="size-3" weight="bold" /></span>}
                  </div>
                  <div className="px-1">
                    <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground">{label}</p>
                    <p className="truncate text-[12px] text-foreground-muted">{item.desc}</p>
                  </div>
                  <div className="mt-auto">
                    {item.guideOnly && !owned ? (
                      isGuide ? <TileButton label="Claim free" onClick={() => { setFlash(item.id); void r.buy(item.id, item.name); setTimeout(() => setFlash(null), 800); }} /> : <TileButton disabled label="Guides only" />
                    ) : item.referral && !owned ? (
                      <TileButton label={`Invite ${item.referral} friend${item.referral === 1 ? "" : "s"}`} onClick={() => router.push("/invite")} />
                    ) : item.giftOnly && !owned ? (
                      <TileButton disabled label="Given by Docket" />
                    ) : item.kind === "perk" ? (
                      owned ? <TileButton on label="Active" disabled /> : levelLocked ? <TileButton disabled label={`Level ${item.minLevel}`} /> : <TileButton disabled={need > 0} price={price} label={need > 0 ? `${need} more` : "Buy"} onClick={() => { setFlash(item.id); void r.buy(item.id, item.name); setTimeout(() => setFlash(null), 800); }} />
                    ) : item.kind === "title" && item.badge && !owned ? (
                      <TileButton disabled label="Earn the badge" />
                    ) : item.kind === "freeze" ? (
                      <TileButton disabled={freezeFull || r.balance < price} price={freezeFull ? undefined : price} label={freezeFull ? `${r.state!.freezes}/${r.maxFreezes} held` : "Buy"} onClick={() => { setFlash(item.id); void r.buy(item.id, item.name); }} />
                    ) : owned ? (
                      <TileButton
                        on={equipped}
                        label={equipped ? (sceneId ? "In use" : "Equipped") : sceneId ? "Use" : "Equip"}
                        onClick={() => {
                          if (sceneId) setScene(sceneId as Parameters<typeof setScene>[0]);
                          else if (slot) void r.equip(slot, equipped ? null : item.id);
                        }}
                      />
                    ) : levelLocked ? (
                      <TileButton disabled label={`Level ${item.minLevel}`} />
                    ) : (
                      <TileButton disabled={need > 0} price={price} label={need > 0 ? `${need} more` : "Buy"} onClick={() => { setFlash(item.id); void r.buy(item.id, label); setTimeout(() => setFlash(null), 800); }} />
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </section>
        );
      })}

      <Dialog open={!!prize} onOpenChange={(v) => !v && setPrize(null)}>
        <DialogContent className="max-w-xs text-center">
          {(() => {
            const item = prize ? itemById(prize) : undefined;
            if (!item) return null;
            const slot = slotOf(item.kind);
            return (
              <div className={cn("flex flex-col items-center gap-3 pt-2", `rarity-${tileRarity(item)}`)}>
                <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[var(--rar)]">{tileRarity(item)}</p>
                <motion.div initial={{ scale: 0.4, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="shop-stage grid size-32 place-items-center rounded-[22px]">
                  {preview(item)}
                </motion.div>
                <DialogTitle className="text-[22px]">{item.name}</DialogTitle>
                <DialogDescription>{item.desc}</DialogDescription>
                {slot && (
                  <button
                    onClick={() => {
                      void r.equip(slot, item.id);
                      setPrize(null);
                    }}
                    className="glass-tint mt-1 h-11 w-full rounded-full text-[14px] font-semibold text-accent-foreground"
                  >
                    Use it now
                  </button>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TileButton({ label, onClick, disabled, on, price }: { label: string; onClick?: () => void; disabled?: boolean; on?: boolean; price?: number }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-9 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-[transform,filter,background-color] active:scale-[0.96] disabled:cursor-default",
        on ? "bg-[var(--rar)] text-white" : disabled ? "bg-overlay-hover text-foreground-muted" : "glass-tint text-accent-foreground hover:brightness-105"
      )}
    >
      {price !== undefined && <Gem className="size-4" />}
      {price !== undefined ? <span className="tabular-nums">{price}</span> : null}
      {label !== "Buy" && <span className={price !== undefined ? "opacity-80" : ""}>{label}</span>}
    </button>
  );
}

// ------------------------------------------------------------- history
function History({ r }: { r: R }) {
  const p = r.progress!;
  const rows = p.events.filter((e) => e.xp > 0).slice(0, 100);
  const groups = new Map<string, typeof rows>();
  for (const e of rows) groups.set(e.day, [...(groups.get(e.day) ?? []), e]);
  if (!rows.length) {
    return (
      <div className="glass rounded-[24px] p-10 text-center" style={{ position: "relative" }}>
        <Gem className="mx-auto size-10" />
        <p className="mt-3 text-[15px] font-semibold text-foreground">Nothing yet</p>
        <p className="mt-1 text-[13px] text-foreground-muted">Finish something and it shows up here.</p>
      </div>
    );
  }
  return (
    <Section title="XP history" hint={<GemAmount n={`${p.earned} total`} size="sm" />}>
      <div className="flex flex-col gap-5">
        {[...groups].map(([day, list]) => (
          <div key={day}>
            <p className="mb-2 flex justify-between px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground-subtle">
              <span>{day === p.today ? "Today" : DateTime.fromISO(day).toFormat("cccc, LLL d")}</span>
              <span className="tabular-nums">+{list.reduce((n, e) => n + e.xp, 0)} XP</span>
            </p>
            <ul className="reward-glass overflow-hidden rounded-[22px]" style={{ position: "relative" }}>
              {list.map((e, i) => (
                <li key={i} className={cn("flex items-center gap-3 px-4 py-3 text-[13.5px]", i > 0 && "border-t border-border")}>
                  <Gem className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 font-bold tabular-nums text-indigo-600 dark:text-indigo-300">+{e.xp}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function RewardsPage() {
  return (
    <Suspense>
      <Rewards />
    </Suspense>
  );
}

// ------------------------------------------------------------- locker
/** Everything you own, by slot, one tap to wear it, with a live preview of
 * how you look on the league board. */
function Locker({ r, initials, name, goShop }: { r: R; initials: string; name: string; goShop: () => void }) {
  const earned = new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id));
  const owns = (i: ShopItem) => (i.kind === "title" && i.badge ? earned.has(i.badge) : r.owns(i.id));
  const slots: { slot: Slot; title: string; hint: string }[] = [
    { slot: "icon", title: "Profile icon", hint: "Shown on your avatar and the league board" },
    { slot: "frame", title: "Frame", hint: "A ring around your avatar" },
    { slot: "title", title: "Title", hint: "Under your name on the league board" },
    { slot: "effect", title: "Check-off effect", hint: "Plays every time you finish something" },
    { slot: "flame", title: "Flame", hint: "Your streak flame, everywhere" },
    { slot: "glow", title: "Today glow", hint: "Color on your greeting card" },
    { slot: "sound", title: "Sound", hint: "Plays when you finish something" },
  ];
  const eq = r.equipped;
  const titleName = eq.title ? itemById(eq.title)?.name : null;
  const flame = eq.flame ? FLAME_SKINS[eq.flame] : null;

  function chip(item: ShopItem, slot: Slot) {
    const on = eq[slot] === item.id;
    const preview =
      slot === "icon" ? <span className="block size-9"><IconTile id={item.id} /></span>
      : slot === "frame" ? <RewardAvatar initials={initials} icon={eq.icon} frame={item.id} className="size-9 text-[12px]" />
      : slot === "flame" ? <span style={{ ["--fl-c" as string]: FLAME_SKINS[item.id].c, ["--fl-b" as string]: FLAME_SKINS[item.id].b, ["--fl-a" as string]: FLAME_SKINS[item.id].a, ["--fl-end" as string]: FLAME_SKINS[item.id].end }}><Flame className="h-9 w-7" /></span>
      : slot === "glow" ? <span className="block size-9 rounded-full" style={{ background: GLOWS[item.id], backgroundColor: "var(--surface)" }} />
      : slot === "effect" ? <span className="grid size-9 place-items-center rounded-full bg-emerald-500 text-white"><Check className="size-4" weight="bold" /></span>
      : slot === "sound" ? <span className="grid size-9 place-items-center rounded-full bg-indigo-500 text-white"><Play className="size-4" weight="bold" /></span>
      : null;
    return (
      <button
        key={item.id}
        onClick={(e) => {
          if (slot === "effect") {
            const b = e.currentTarget.getBoundingClientRect();
            playFx(item.id, b.left + b.width / 2, b.top + b.height / 2);
          }
          if (slot === "sound") playRewardSound(item.id);
          void r.equip(slot, on ? null : item.id);
        }}
        className={cn("flex shrink-0 items-center gap-2.5 rounded-[16px] py-2 pl-2 pr-3.5 text-left transition-[background-color,box-shadow] duration-200", on ? "bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-overlay-hover hover:bg-overlay-hover-strong")}
      >
        {preview ?? <span className="rounded-full bg-surface px-2 py-1 text-[11px] font-bold text-foreground">Aa</span>}
        <span className="max-w-[140px]">
          <span className="block truncate text-[13px] font-semibold text-foreground">{item.name}</span>
          <span className={cn("block text-[11px] font-semibold", on ? "text-accent" : "text-foreground-subtle")}>{on ? "Wearing" : "Tap to wear"}</span>
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="reward-glass relative overflow-hidden rounded-[26px] p-5 sm:p-6">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-foreground-subtle">How you look on the league board</p>
        <div className="mt-3 flex items-center gap-4">
          <RewardAvatar initials={initials} icon={eq.icon} frame={eq.frame} className="size-16 text-[20px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[20px] font-semibold tracking-tight text-foreground">{name.split(" ")[0] || "You"}</p>
            <p className="truncate text-[13px] font-semibold text-foreground-muted">{titleName ?? "No title yet"}</p>
          </div>
          <span style={flame ? { ["--fl-c" as string]: flame.c, ["--fl-b" as string]: flame.b, ["--fl-a" as string]: flame.a, ["--fl-end" as string]: flame.end } : undefined}>
            <Flame className="h-12 w-9" />
          </span>
        </div>
      </section>

      {slots.map(({ slot, title, hint }) => {
        const items = SHOP.filter((i) => i.kind === SLOT_KIND[slot] && owns(i));
        if (items.length === 0) return null;
        return (
          <section key={slot} className="reward-glass rounded-[24px] p-4">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
                <p className="text-[12px] text-foreground-muted">{hint}</p>
              </div>
              {eq[slot] && (
                <button onClick={() => void r.equip(slot, null)} className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                  Take off
                </button>
              )}
            </div>
            <div className="scroll-fade-x -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">{items.map((i) => chip(i, slot))}</div>
          </section>
        );
      })}
      {(() => {
        const empty = slots.filter(({ slot }) => !SHOP.some((i) => i.kind === SLOT_KIND[slot] && owns(i)));
        if (empty.length === 0) return null;
        return (
          <section className="reward-glass flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-4">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{empty.length === slots.length ? "Your locker is empty" : "Still empty"}</h3>
              <p className="text-[12.5px] text-foreground-muted">{empty.map((e) => e.title).join(", ")}</p>
            </div>
            <button onClick={goShop} className="h-9 shrink-0 rounded-full bg-accent px-4 text-[13px] font-semibold text-white transition-transform active:scale-95">
              Go to the shop
            </button>
          </section>
        );
      })()}
    </div>
  );
}
