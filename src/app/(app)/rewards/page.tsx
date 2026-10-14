"use client";

import { Suspense, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, Flame, Lock, Sparkles, Star } from "@/components/icons";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { IconTile, LevelRing, RewardAvatar } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { useTheme, SCENES } from "@/components/theme-provider";
import { SHOP, type ShopItem } from "@/lib/rewards/catalog";
import { RULES, type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "badges" | "shop" | "history";
const EASE = [0.22, 1, 0.36, 1] as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("overview");
  const initials = (me?.user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  if (r.shared) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-6">
        <PageHeading eyebrow="Rewards" title="Rewards" subtitle="Rewards are for your own workspace. Switch back to earn XP." />
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
        <div className="h-40 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
        <div className="h-64 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
      </div>
    );
  }
  const p = r.progress;
  const earnedBadges = p.badges.filter((b) => b.earned).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-6">
      {/* Hero */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }} className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5 sm:p-7" style={{ position: "relative" }}>
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full opacity-50 blur-3xl" style={{ background: "radial-gradient(circle, #8b5cf6, transparent 70%)" }} />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="relative">
            <LevelRing level={p.level} progress={p.levelProgress} size={96} stroke={8} />
            <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} className="size-9 ring-2 ring-[var(--background)]" style={{ position: "absolute", bottom: -6, right: -12 }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-foreground-subtle">{r.equipped.title ? SHOP.find((s) => s.id === r.equipped.title)?.name : "Your progress"}</p>
            <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.035em] text-foreground sm:text-[36px]">{p.levelTitle}</h1>
            <p className="mt-1 text-[13.5px] text-foreground-muted">
              <b className="tabular-nums text-foreground">{p.levelTo - p.earned}</b> XP to level {p.level + 1}
            </p>
          </div>
          <div className="flex gap-2.5">
            <div className="rounded-[var(--radius-lg)] bg-surface/70 px-4 py-2.5 text-center shadow-[inset_0_0_0_1px_var(--border)]">
              <p className="text-[22px] font-bold tabular-nums leading-none text-foreground"><AnimatedNumber value={r.balance} /></p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">XP to spend</p>
            </div>
            <div className="rounded-[var(--radius-lg)] bg-surface/70 px-4 py-2.5 text-center shadow-[inset_0_0_0_1px_var(--border)]">
              <p className="flex items-center justify-center gap-1 text-[22px] font-bold tabular-nums leading-none text-[#ea580c]"><Flame className="size-5" weight="bold" />{p.streak}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">Day streak</p>
            </div>
          </div>
        </div>
      </motion.section>

      <SlidingSegment
        value={tab}
        onChange={setTab}
        className="self-start"
        options={[
          { value: "overview", label: "Overview" },
          { value: "badges", label: `Badges ${earnedBadges}/${p.badges.length}` },
          { value: "shop", label: "Shop" },
          { value: "history", label: "History" },
        ]}
      />

      <div key={tab} className="flex flex-col gap-5">
        {tab === "overview" && <Overview r={r} />}
        {tab === "badges" && <Badges r={r} />}
        {tab === "shop" && <Shop r={r} initials={initials} />}
        {tab === "history" && <History r={r} />}
      </div>
    </div>
  );
}

type R = ReturnType<typeof useRewards>;

function Card({ title, hint, children, delay = 0 }: { title: string; hint?: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE, delay }} className="glass rounded-[var(--radius-xl)] p-5 sm:p-6" style={{ position: "relative" }}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
        {hint && <span className="text-[12px] text-foreground-subtle">{hint}</span>}
      </div>
      {children}
    </motion.section>
  );
}

function Overview({ r }: { r: R }) {
  const p = r.progress!;
  const weeks = 12;
  const start = DateTime.fromISO(p.today).startOf("week").minus({ weeks: weeks - 1 });
  const days = Array.from({ length: weeks * 7 }, (_, i) => start.plus({ days: i }).toISODate()!);
  const active = new Set(p.activeDays);
  const freezeDays = new Set(r.state!.frozenDays);
  return (
    <>
      <Card title="Today's quests" hint={`+${RULES.questXp} each, +${RULES.allQuestsXp} for all three`}>
        <ul className="flex flex-col gap-2.5">
          {p.quests.map((q) => (
            <li key={q.id} className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-surface/50 p-3.5">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", q.done ? "bg-success text-white" : "bg-overlay-hover text-foreground-subtle")}>
                {q.done ? <Check className="size-4" weight="bold" /> : <Star className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-foreground">{q.title}</span>
                <span className="block text-[12.5px] text-foreground-muted">{q.hint}</span>
              </span>
              <span className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-overlay-hover-strong">
                <span className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${q.progress * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Streak" hint={`Best: ${p.longestStreak} days`} delay={0.05}>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-14 items-center justify-center rounded-[18px] bg-[#f97316]/12 text-[#ea580c]">
              <Flame className={cn("size-8", p.streak > 0 && !p.streakAtRisk && "flame-live")} weight="bold" />
            </span>
            <span>
              <span className="block text-[30px] font-bold leading-none tabular-nums text-foreground">{p.streak}</span>
              <span className="text-[12.5px] text-foreground-muted">{p.streakAtRisk ? "Finish one thing to keep it" : "day streak"}</span>
            </span>
          </div>
          <div className="rounded-[var(--radius-lg)] bg-overlay-hover px-4 py-2.5 text-[12.5px] leading-snug text-foreground-muted">
            Weekends never break it. {r.state!.freezes} of {r.maxFreezes} streak freezes held.
          </div>
        </div>
        <div className="mt-5 grid grid-flow-col grid-rows-7 gap-[5px] overflow-x-auto pb-1" style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))" }}>
          {days.map((d) => (
            <span
              key={d}
              title={d}
              className={cn(
                "size-[15px] rounded-[4px]",
                d > p.today ? "opacity-0" : active.has(d) ? "bg-[#f97316]" : freezeDays.has(d) ? "bg-sky-400" : d < r.state!.startedAt.slice(0, 10) ? "bg-overlay-hover/60" : "bg-overlay-hover-strong"
              )}
            />
          ))}
        </div>
      </Card>

      <Card title="How XP works" delay={0.1}>
        <ul className="grid gap-x-8 gap-y-2.5 text-[13.5px] leading-snug text-foreground-muted sm:grid-cols-2">
          {[
            ["Finish an assignment", `${RULES.assignmentBase} XP, a little more for big ones`],
            ["Turn it in early", `Up to +${RULES.earlyThreeDays} XP, plus +${RULES.turnedIn} for handing it in`],
            ["Finish a task", `${RULES.taskBase} XP, more for steps and focus time`],
            ["Keep a streak", "Bonus XP every day, up to +20"],
            ["Clear a day", `+${RULES.clearTheDay} XP when everything due is done`],
            ["Clean week", `+${RULES.cleanWeek} XP for a week with nothing missed`],
          ].map(([a, b]) => (
            <li key={a}>
              <b className="text-foreground">{a}.</b> {b}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] text-foreground-subtle">XP counts what you actually finish. Undoing something takes its XP back, and there&apos;s a daily limit so a quick burst can&apos;t run away with it.</p>
      </Card>
    </>
  );
}

function Badges({ r }: { r: R }) {
  const groups = useMemo(() => {
    const out = new Map<string, BadgeStatus[]>();
    for (const b of r.progress!.badges) out.set(b.group, [...(out.get(b.group) ?? []), b]);
    return [...out];
  }, [r.progress]);
  return (
    <>
      {groups.map(([group, badges], gi) => (
        <Card key={group} title={group} hint={`${badges.filter((b) => b.earned).length}/${badges.length}`} delay={gi * 0.04}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {badges.map((b) => (
              <li key={b.id} className={cn("flex items-center gap-3.5 rounded-[var(--radius-lg)] border p-3.5", b.earned ? "border-accent/30 bg-accent-soft/60" : "border-border bg-surface/40")}>
                <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-[15px]", b.earned ? "text-white shadow-md" : "bg-overlay-hover text-foreground-subtle")} style={b.earned ? { background: "linear-gradient(135deg, #3b82f6, #8b5cf6)" } : undefined}>
                  {b.earned ? <Star className="size-6" weight="bold" /> : <Lock className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-foreground">{b.name}</span>
                  <span className="block text-[12.5px] leading-snug text-foreground-muted">{b.desc}</span>
                  {!b.earned && (
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${(b.value / b.goal) * 100}%` }} />
                      </span>
                      <span className="text-[11px] font-semibold tabular-nums text-foreground-subtle">{b.value}/{b.goal}</span>
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-accent">+{b.bonus}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

function Shop({ r, initials }: { r: R; initials: string }) {
  const { scene, setScene } = useTheme();
  const level = r.progress!.level;
  const earned = new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id));
  const sections: { title: string; hint: string; kinds: ShopItem["kind"][] }[] = [
    { title: "Profile icons", hint: "Shown in place of your initials", kinds: ["icon"] },
    { title: "Avatar frames", hint: "A ring around your icon", kinds: ["frame"] },
    { title: "Check-off effects", hint: "What happens when you finish something", kinds: ["effect"] },
    { title: "Themes", hint: "Cinematic backgrounds", kinds: ["theme"] },
    { title: "Titles", hint: "Earned with badges", kinds: ["title"] },
    { title: "Extras", hint: "Streak freeze", kinds: ["freeze"] },
  ];
  const slotOf = (k: ShopItem["kind"]) => ({ icon: "icon", frame: "frame", effect: "effect", title: "title" } as const)[k as "icon"];

  function preview(item: ShopItem) {
    if (item.kind === "icon") return <span className="block size-12"><IconTile id={item.id} /></span>;
    if (item.kind === "frame") return <RewardAvatar initials={initials} icon={null} frame={item.id} className="size-11" />;
    if (item.kind === "theme") {
      const id = item.id.replace("scene-", "");
      return <span className="block h-12 w-20 rounded-[12px] bg-cover bg-center shadow-[inset_0_0_0_1px_var(--border)]" style={{ backgroundImage: `url(/scenes/${id}-light.webp)` }} />;
    }
    return (
      <span className="flex size-12 items-center justify-center rounded-[15px] bg-overlay-hover text-accent">
        <Sparkles className="size-6" weight="bold" />
      </span>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] bg-accent-soft px-4 py-3 text-[13.5px] text-foreground">
        <Sparkles className="size-4 text-accent" weight="bold" />
        You have <b className="tabular-nums">{r.balance} XP</b> to spend. Spending never lowers your level.
      </div>
      {sections.map((sec, si) => (
        <Card key={sec.title} title={sec.title} hint={sec.hint} delay={si * 0.03}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SHOP.filter((i) => sec.kinds.includes(i.kind)).map((item) => {
              const sceneId = item.kind === "theme" ? item.id.replace("scene-", "") : null;
              const sceneLabel = sceneId ? SCENES.find((s) => s.id === sceneId)?.label : null;
              const owned = item.kind === "title" ? earned.has(item.badge!) : r.owns(item.id);
              const slot = item.kind === "freeze" || item.kind === "theme" ? null : slotOf(item.kind);
              const equipped = slot ? r.equipped[slot] === item.id : sceneId ? scene === sceneId : false;
              const levelLocked = !!item.minLevel && level < item.minLevel && !owned;
              const need = item.price - r.balance;
              return (
                <li key={item.id} className={cn("flex flex-col gap-3 rounded-[var(--radius-lg)] border p-3.5", equipped ? "border-accent bg-accent-soft/50" : "border-border bg-surface/40")}>
                  <div className="flex items-center gap-3">
                    {preview(item)}
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-foreground">{sceneLabel ?? item.name}</span>
                      <span className="block text-[12px] leading-snug text-foreground-muted">{item.desc}</span>
                    </span>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tabular-nums text-foreground-subtle">
                      {item.kind === "title" ? (owned ? "Earned" : "Locked") : item.kind === "freeze" ? `${r.state!.freezes}/${r.maxFreezes} held` : owned ? "Owned" : `${item.price} XP`}
                    </span>
                    {item.kind === "freeze" ? (
                      <ShopButton disabled={r.balance < item.price || r.state!.freezes >= r.maxFreezes} onClick={() => r.buy(item.id, item.name)} label={r.state!.freezes >= r.maxFreezes ? "Full" : `Buy · ${item.price}`} />
                    ) : owned ? (
                      <ShopButton
                        on={equipped}
                        onClick={() => {
                          if (sceneId) setScene(sceneId as Parameters<typeof setScene>[0]);
                          else if (slot) void r.equip(slot, equipped ? null : item.id);
                        }}
                        label={equipped ? (sceneId ? "In use" : "Equipped") : sceneId ? "Use" : "Equip"}
                      />
                    ) : item.kind === "title" ? (
                      <ShopButton disabled label="Locked" />
                    ) : levelLocked ? (
                      <ShopButton disabled label={`Level ${item.minLevel}`} />
                    ) : (
                      <ShopButton disabled={need > 0} onClick={() => r.buy(item.id, sceneLabel ?? item.name)} label={need > 0 ? `${need} more XP` : `Buy · ${item.price}`} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}

function ShopButton({ label, onClick, disabled, on }: { label: string; onClick?: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-8 shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold transition-[transform,filter] active:scale-95 disabled:opacity-50",
        on ? "bg-accent text-accent-foreground" : disabled ? "bg-overlay-hover text-foreground-muted" : "glass-tint text-accent-foreground hover:brightness-105"
      )}
    >
      {label}
    </button>
  );
}

function History({ r }: { r: R }) {
  const p = r.progress!;
  const rows = p.events.filter((e) => e.xp > 0).slice(0, 80);
  const groups = new Map<string, typeof rows>();
  for (const e of rows) groups.set(e.day, [...(groups.get(e.day) ?? []), e]);
  if (!rows.length) {
    return <Card title="History"><p className="py-6 text-center text-[13.5px] text-foreground-muted">Finish something and it shows up here.</p></Card>;
  }
  return (
    <Card title="XP history" hint={`${p.earned} XP earned in total`}>
      <div className="flex flex-col gap-5">
        {[...groups].map(([day, list]) => (
          <div key={day}>
            <p className="mb-1.5 flex justify-between text-[11.5px] font-semibold uppercase tracking-wide text-foreground-subtle">
              <span>{day === p.today ? "Today" : DateTime.fromISO(day).toFormat("cccc, LLL d")}</span>
              <span className="tabular-nums">+{list.reduce((n, e) => n + e.xp, 0)} XP</span>
            </p>
            <ul className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface/40">
              {list.map((e, i) => (
                <li key={i} className="flex items-center gap-3 px-3.5 py-2.5 text-[13.5px]">
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 font-bold tabular-nums text-accent">+{e.xp}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function RewardsPage() {
  return (
    <Suspense>
      <Rewards />
    </Suspense>
  );
}
