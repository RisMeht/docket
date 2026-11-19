"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { Check, ArrowRight, HelpCircle, Settings, ShoppingBag, TrendingUp, ShieldCheck, Star, Gift, Users } from "@/components/icons";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { InviteHub } from "@/components/rewards/invite-hub";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { RewardsSummary } from "@/components/rewards/summary";
import { Shop } from "@/components/rewards/shop";
import { Collection } from "@/components/rewards/collection";
import { PageHeading } from "@/components/page-heading";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "shop" | "locker" | "league" | "badges" | "invite" | "guide" | "history";
const MAIN_SECTIONS = [
  { value: "overview", label: "Summary", icon: TrendingUp },
  { value: "badges", label: "Awards", icon: Star },
  { value: "shop", label: "Shop", icon: ShoppingBag },
  { value: "locker", label: "Collection", icon: Gift },
  { value: "league", label: "League", icon: ShieldCheck },
  { value: "invite", label: "Invite friends", icon: Users },
  { value: "guide", label: "Docket Guides", icon: Star },
] as const;
const TABS: Tab[] = ["overview", "shop", "locker", "league", "badges", "invite", "guide", "history"];
type R = ReturnType<typeof useRewards>;
const EASE = CALM_EASE;
const SPRING = { ...CALM_TRANSITION } as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab: Tab = TABS.includes(asked as Tab) ? asked as Tab : "overview";
  const setTab = (value: Tab) => {
    window.history.pushState(null, "", value === "overview" ? "/rewards" : `/rewards?tab=${value}`);
    // Jump (not glide) back up only if you'd scrolled away: a smooth scroll
    // while the content swaps underneath is what made switching feel rough.
    const main = document.querySelector("main");
    if (main && main.scrollTop > 160) main.scrollTo({ top: 0 });
  };
  const [prefsOpen, setPrefsOpen] = useState(false);
  // History, Invite and Guides open from Summary, so Summary stays lit.
  const section: Tab = tab === "history" ? "overview" : tab;
  const initials = (me?.user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  if (r.error && !r.state) return <div className="px-4 py-6"><LoadError title="Rewards" retry={r.retry} /></div>;

  if (r.shared) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
        <PageHeading title="Rewards" subtitle="Rewards are for your own workspace. Switch back to earn XP." />
      </div>
    );
  }
  if (r.state && !r.enabled) {
    return (
      <div className="glass mx-4 mt-10 flex max-w-xl flex-col items-center gap-4 rounded-[var(--radius-xl)] p-8 text-center sm:mx-auto">
        <Gem className="size-14 opacity-60" />
        <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-foreground">Rewards are off</h1>
        <p className="text-[15px] leading-relaxed text-foreground-muted">XP, streaks and the shop are hidden everywhere. Your progress is saved, so nothing is lost if you turn them back on.</p>
        <button onClick={() => void r.setPrefs({ enabled: true })} className="glass-tint h-11 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">
          Turn Rewards on
        </button>
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pt-5 md:px-8 md:pt-7">
        <div className="h-52 animate-pulse rounded-[28px] bg-overlay-hover" />
        <div className="h-72 animate-pulse rounded-[28px] bg-overlay-hover" />
      </div>
    );
  }
  const p = r.progress;

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7">
      {/* One card answers the four questions a student has here: what this
          is, what I have, how close I am, where to go next. Six destinations
          sit inside it; Milestones and History live under Progress. */}
      {/* A slim bar: who you are, your gems, and five places to go. How
          today is going lives in Summary's rings, not up here. */}
      <header className="reward-glass overflow-hidden rounded-[26px]">
        <div className="flex items-center gap-3 px-4 pb-2 pt-4 sm:px-5">
          <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} className="size-10" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-bold leading-tight tracking-[-0.035em] text-foreground sm:text-[28px]">Rewards</h1>
            {/* Summary's card already says this, big; the other tabs keep it here. */}
            {section !== "overview" && <p className="truncate text-[13px] font-medium text-foreground-muted">Level {p.level} · {p.levelTitle} · {p.levelTo - p.earned} XP to level {p.level + 1}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => setTab("shop")} aria-label={`${r.balance} gems. Open the Shop`} className={cn("hover-surface flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3", section === "overview" && "md:hidden")}>
              <Gem className="size-[18px]" />
              <span className="text-[16px] font-semibold tabular-nums text-foreground"><AnimatedNumber value={r.balance} /></span>
            </button>
            <button type="button" onClick={() => openUi("rewards-tour")} aria-label="How Rewards works" title="How Rewards works" className="hover-surface hidden size-10 items-center justify-center rounded-full text-foreground-muted hover:text-foreground sm:flex"><HelpCircle className="size-[18px]" /></button>
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Rewards settings" className="hover-surface flex size-10 items-center justify-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-[18px]" /></button>
          </div>
        </div>
        <nav aria-label="Rewards sections" className="rewards-navigation pill-host flex gap-1 overflow-x-auto overscroll-x-contain px-2 pb-2 pt-1 [scrollbar-width:none] lg:grid lg:auto-cols-fr lg:grid-flow-col">
          <SlidingPill watch={section} className="rounded-[14px]" />
          {/* Everyone sees Docket Guides: non-Guides see their path to it. */}
          {MAIN_SECTIONS.map(({ value, label, icon: Icon }) => {
            const on = section === value;
            return <button key={value} type="button" onClick={() => setTab(value)} aria-current={on ? "page" : undefined} className={cn("nav-row flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[14px] px-3 text-[14px] font-semibold whitespace-nowrap lg:min-w-0 lg:px-2", on ? "text-foreground" : "text-foreground-muted hover:text-foreground")}>
              <Icon className={cn("size-[17px] shrink-0", on && "text-accent")} weight={on ? "bold" : "linear"} />
              <span>{label}</span>
            </button>;
          })}
        </nav>
      </header>
      {tab === "history" && (
        <button type="button" onClick={() => setTab("overview")} className="glass-lite -mb-1 flex h-9 w-fit items-center gap-1 rounded-full pl-2.5 pr-3.5 text-[14px] font-semibold text-accent">
          <ArrowRight className="size-4 rotate-180" /> Summary
        </button>
      )}
      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Rewards settings</DialogTitle>
          <DialogDescription>Choose how much of Rewards you see.</DialogDescription>
          <div className="mt-2">
            <RewardsSettings />
          </div>
          <button onClick={() => { setPrefsOpen(false); void r.setPrefs({ enabled: false }); }} className="mt-3 h-10 w-full rounded-full text-[14px] font-semibold text-danger transition-colors hover:bg-danger-soft">
            Turn off Rewards
          </button>
        </DialogContent>
      </Dialog>

      {/* Each card rises in on its own (ContentTransition). A fading wrapper
          switched off every card's blur until the fade ended, which showed
          as glass "loading in" on each tab switch. */}
      <ContentTransition key={tab} id={tab} className="flex flex-col gap-5">
          {tab === "overview" && <RewardsSummary r={r} initials={initials} go={setTab} openPrefs={() => setPrefsOpen(true)} />}
          {tab === "league" && <LeagueTab />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "shop" && <Shop r={r} initials={initials} />}
          {tab === "locker" && <Collection r={r} initials={initials} name={me?.user?.name ?? ""} goShop={() => setTab("shop")} />}
          {tab === "invite" && <InviteHub embedded />}
          {tab === "guide" && <GuideHub embedded />}
          {tab === "history" && <History r={r} />}
      </ContentTransition>
    </div>
  );
}

/** One card per section, its heading inside the glass. Cards nested in it
 * lose their own surface (see .reward-section in globals.css). */
function Section({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="reward-section reward-glass rounded-[var(--radius-lg)]">
      <div className="flex min-h-11 items-center justify-between gap-3 px-5 pb-1 pt-4">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {hint && <span className="text-[13px] font-medium text-foreground-muted">{hint}</span>}
      </div>
      <div className="px-2 pb-3 sm:px-3">{children}</div>
    </section>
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
  const all = r.progress!.badges;
  const earnedN = all.filter((b) => b.earned).length;
  const next = all.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
  return (
    <>
      <section className="reward-glass flex flex-wrap items-center gap-5 rounded-[26px] p-5 sm:p-6" style={{ position: "relative" }}>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-foreground-muted">Awards earned</p>
          <p className="text-[34px] font-bold leading-none tabular-nums tracking-[-0.035em] text-foreground">{earnedN}<span className="text-[18px] text-foreground-muted"> of {all.length}</span></p>
          <div className="reward-track mt-3 h-2 max-w-[360px] overflow-hidden rounded-full">
            <motion.span className="block h-full origin-left rounded-full bg-gradient-to-r from-amber-300 to-amber-500" initial={{ scaleX: 0 }} animate={{ scaleX: earnedN / Math.max(1, all.length) }} transition={{ type: "spring", stiffness: 70, damping: 18 }} />
          </div>
        </div>
        {next && (
          <button type="button" onClick={() => setOpen(next)} className="hover-surface flex items-center gap-3 rounded-[20px] p-2 pr-4 text-left">
            <Medal id={next.id} tier={tierFor(next.bonus)} earned={false} progress={next.value / next.goal} size={56} />
            <span>
              <span className="block text-[12px] font-semibold text-foreground-muted">Up next</span>
              <span className="block text-[15px] font-semibold text-foreground">{next.name}</span>
              <span className="block text-[12px] tabular-nums text-foreground-muted">{next.value} / {next.goal}</span>
            </span>
          </button>
        )}
      </section>
      {groups.map(([group, badges]) => (
        <Section key={group} title={group} hint={`${badges.filter((b) => b.earned).length} of ${badges.length}`}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {badges.map((b, i) => (
              <motion.li key={b.id} initial={false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: i * 0.035 }}>
                <button onClick={() => setOpen(b)} className={cn("group flex w-full flex-col items-center gap-2.5 rounded-[22px] border px-3 pb-4 pt-5 text-center transition-[transform,border-color,background-color] duration-200 active:scale-[0.97]", b.earned ? "border-amber-500/50 bg-[color-mix(in_srgb,var(--surface)_90%,#f59e0b_10%)]" : "border-border bg-surface/90")}>
                  <Medal id={b.id} tier={tierFor(b.bonus)} earned={b.earned} progress={b.value / b.goal} size={72} />
                  <span className="block">
                    <span className="block text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.name}</span>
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
              <DialogTitle className="mt-2 text-[24px]">{shownBadge.name}</DialogTitle>
              <DialogDescription>{shownBadge.desc}</DialogDescription>
              {shownBadge.earned ? (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" weight="bold" /> Earned
                </span>
              ) : (
                <div className="mt-1 w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: `${(shownBadge.value / shownBadge.goal) * 100}%` }} transition={{ duration: 0.7, ease: EASE }} />
                  </div>
                  <p className="mt-1.5 text-[13px] tabular-nums text-foreground-muted">{shownBadge.value} of {shownBadge.goal}</p>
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
            <p className="mb-2 flex justify-between px-1 text-[12px] font-semibold text-foreground-subtle">
              <span>{day === p.today ? "Today" : DateTime.fromISO(day).toFormat("cccc, LLL d")}</span>
              <span className="tabular-nums">+{list.reduce((n, e) => n + e.xp, 0)} XP</span>
            </p>
            <ul className="reward-glass overflow-hidden rounded-[22px]" style={{ position: "relative" }}>
              {list.map((e, i) => (
                <li key={i} className={cn("flex items-center gap-3 px-4 py-3 text-[14px]", i > 0 && "border-t border-border")}>
                  <Gem className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-accent">+{e.xp}</span>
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
