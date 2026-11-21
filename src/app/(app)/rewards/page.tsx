"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { Check, ArrowRight, HelpCircle, Settings, ShoppingBag, TrendingUp, Star, Users } from "@/components/icons";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { RewardsSummary } from "@/components/rewards/summary";
import { Shop } from "@/components/rewards/shop";
import { PassTab } from "@/components/rewards/pass-tab";
import { Collection } from "@/components/rewards/collection";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { SHOP } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "pass" | "shop" | "locker" | "league" | "badges" | "invite" | "guide" | "history";
/** Four places, each with its own few views underneath. Old links
 * (?tab=badges, locker, league, ...) still land on the right view. */
type Group = "overview" | "progress" | "shop" | "friends";
const MAIN_SECTIONS = [
  { value: "overview", label: "Home", icon: TrendingUp },
  { value: "progress", label: "Progress", icon: Star },
  { value: "shop", label: "Shop", icon: ShoppingBag },
  { value: "friends", label: "Friends", icon: Users },
] as const;
const GROUP_OF: Record<Tab, Group> = { overview: "overview", guide: "overview", badges: "progress", pass: "progress", history: "progress", shop: "shop", locker: "shop", invite: "friends", league: "friends" };
/** Where each of the four opens. */
const GROUP_HOME: Record<Group, Tab> = { overview: "overview", progress: "badges", shop: "shop", friends: "invite" };
const PROGRESS_VIEWS = [
  { value: "badges", label: "Awards" },
  { value: "pass", label: "Pass" },
  { value: "history", label: "History" },
] as const;
const TABS: Tab[] = ["overview", "pass", "shop", "locker", "league", "badges", "invite", "guide", "history"];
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
  const section: Group = GROUP_OF[tab];
  // Keep the open tab in view when the bar scrolls (phones, narrow windows).
  const navRef = useRef<HTMLElement>(null);
  const ready = Boolean(r.progress && r.state);
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>("[aria-current='page']");
    if (!nav || !el || nav.scrollWidth <= nav.clientWidth) return;
    const left = el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2;
    nav.scrollTo({ left, behavior: "smooth" });
  }, [section, ready]);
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
            {/* Always takes its line, so the header (and the page under it) doesn't
                jump when you move between Summary and the other tabs. */}
            <p aria-hidden={section === "overview" || undefined} className={cn("truncate text-[13px] font-medium text-foreground-muted", section === "overview" && "invisible")}>Level {p.level} · {p.levelTitle} · {p.levelTo - p.earned} XP to level {p.level + 1}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => setTab("shop")} aria-label={`${r.balance} gems. Open the Shop`} className={cn("hover-surface flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3", section === "overview" && "md:invisible")}>
              <Gem className="size-[18px]" />
              <span className="text-[16px] font-semibold tabular-nums text-foreground"><AnimatedNumber value={r.balance} /></span>
            </button>
            <button type="button" onClick={() => openUi("rewards-tour")} aria-label="How Rewards works" title="How Rewards works" className="hover-surface hidden size-10 items-center justify-center rounded-full text-foreground-muted hover:text-foreground sm:flex"><HelpCircle className="size-[18px]" /></button>
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Rewards settings" className="hover-surface flex size-10 items-center justify-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-[18px]" /></button>
          </div>
        </div>
        <nav ref={navRef} aria-label="Rewards sections" className="rewards-navigation pill-host flex gap-1 overflow-x-auto overscroll-x-contain px-2 pb-2 pt-1 [scrollbar-width:none]">
          <SlidingPill watch={section} className="rounded-[14px]" />
          {MAIN_SECTIONS.map(({ value, label, icon: Icon }) => {
            const on = section === value;
            return <button key={value} type="button" onClick={() => setTab(GROUP_HOME[value])} aria-current={on ? "page" : undefined} className={cn("nav-row flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[14px] px-3 text-[14px] font-semibold whitespace-nowrap lg:flex-1 lg:px-2.5", on ? "text-foreground" : "text-foreground-muted hover:text-foreground")}>
              <Icon className={cn("size-[17px] shrink-0", on && "text-accent")} weight={on ? "bold" : "linear"} />
              <span>{label}</span>
            </button>;
          })}
        </nav>
      </header>
      {tab === "guide" && (
        <button type="button" onClick={() => setTab("overview")} className="glass-lite -mb-1 flex h-9 w-fit items-center gap-1 rounded-full pl-2.5 pr-3.5 text-[14px] font-semibold text-accent">
          <ArrowRight className="size-4 rotate-180" /> Home
        </button>
      )}
      {section === "progress" && (
        <SlidingSegment value={tab as (typeof PROGRESS_VIEWS)[number]["value"]} onChange={setTab} options={[...PROGRESS_VIEWS]} className="self-start" />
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
      <ContentTransition key={section === "shop" || section === "friends" ? section : tab} id={tab} className="flex flex-col gap-5">
          {tab === "overview" && <RewardsSummary r={r} initials={initials} go={setTab} openPrefs={() => setPrefsOpen(true)} />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "pass" && <PassTab r={r} initials={initials} />}
          {tab === "history" && <History r={r} />}
          {section === "shop" && <Shop r={r} initials={initials} start={tab === "locker" ? "mine" : "featured"} mine={<Collection r={r} initials={initials} name={me?.user?.name ?? ""} goShop={() => setTab("shop")} />} />}
          {section === "friends" && <FriendsTab start={tab === "league" ? "league" : "friends"} league={<LeagueTab />} />}
          {tab === "guide" && <GuideHub embedded />}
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
const TIER_NAME = { bronze: "Bronze", silver: "Silver", gold: "Gold", diamond: "Diamond" } as const;
const TIER_COLOR = { bronze: "#c2410c", silver: "#64748b", gold: "#d97706", diamond: "#6366f1" } as const;
/** The title an award unlocks in the shop, if any. */
const titleFor = (badgeId: string) => SHOP.find((i) => i.badge === badgeId) ?? null;

function Badges({ r }: { r: R }) {
  const [open, setOpen] = useState<BadgeStatus | null>(null);
  const [filter, setFilter] = useState<"all" | "earned" | "left">("all");
  // Keep the badge on screen while its window animates closed.
  const shownBadge = useLastDefined(open);
  const all = r.progress!.badges;
  const groups = useMemo(() => {
    const out = new Map<string, BadgeStatus[]>();
    for (const b of all) out.set(b.group, [...(out.get(b.group) ?? []), b]);
    return [...out];
  }, [all]);
  const earnedN = all.filter((b) => b.earned).length;
  const gems = all.filter((b) => b.earned).reduce((n, b) => n + b.bonus, 0);
  const close = all.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 3);
  const tiers = (["bronze", "silver", "gold", "diamond"] as const).map((t) => ({ t, have: all.filter((b) => b.earned && tierFor(b.bonus) === t).length, of: all.filter((b) => tierFor(b.bonus) === t).length }));
  const pct = earnedN / Math.max(1, all.length);
  return (
    <>
      {/* Trophy case */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[30px] p-5 sm:p-7" style={{ ["--hero" as string]: "#f59e0b" }}>
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="relative grid size-28 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
              <circle cx="50" cy="50" r="44" fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="8" />
              <motion.circle cx="50" cy="50" r="44" fill="none" stroke="#d97706" strokeWidth="8" strokeLinecap="round" strokeDasharray={2 * Math.PI * 44} initial={{ strokeDashoffset: 2 * Math.PI * 44 }} animate={{ strokeDashoffset: 2 * Math.PI * 44 * (1 - pct) }} transition={{ duration: 0.9, ease: EASE }} />
            </svg>
            <span className="text-center">
              <span className="block text-[30px] font-bold leading-none tabular-nums">{earnedN}</span>
              <span className="text-[12px] font-semibold text-foreground-muted">of {all.length}</span>
            </span>
          </div>
          <div className="min-w-[200px] flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">Trophy case</p>
            <h2 className="mt-1 text-[32px] font-bold leading-none tracking-[-0.04em]">Awards</h2>
            <p className="mt-2 max-w-[52ch] text-[15px] leading-snug text-foreground-muted">Earned you <span className="inline-flex items-center gap-1 whitespace-nowrap align-[-2px]"><Gem className="size-4" /><b className="text-foreground tabular-nums">{gems.toLocaleString()}</b></span> so far, and some unlock titles nobody can buy. Pin your best three to your profile.</p>
          </div>
          <ul className="grid grid-cols-4 gap-2">
            {tiers.map(({ t, have, of }) => (
              <li key={t} className="flex flex-col items-center gap-1 rounded-[16px] bg-overlay-hover px-3 py-2.5">
                <Medal id={`tier-${t}`} tier={t} earned={have > 0} progress={of ? have / of : 0} size={34} />
                <span className="text-[13px] font-bold tabular-nums">{have}/{of}</span>
                <span className="text-[11px] font-semibold text-foreground-muted">{TIER_NAME[t]}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {close.length > 0 && (
        <section className="reward-glass rounded-[26px] p-4 sm:p-5">
          <h2 className="mb-3 px-1 text-[18px] font-bold tracking-[-0.02em] text-foreground">Almost there</h2>
          <ul className="grid gap-2 sm:grid-cols-3">
            {close.map((b) => (
              <li key={b.id}>
                <button type="button" onClick={() => setOpen(b)} className="hover-surface flex w-full items-center gap-3 rounded-[20px] bg-overlay-hover p-3 text-left">
                  <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={56} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-foreground">{b.name}</span>
                    <span className="block text-[12px] tabular-nums text-foreground-muted">{b.goal - b.value} to go</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${Math.max(4, (b.value / b.goal) * 100)}%`, background: TIER_COLOR[tierFor(b.bonus)] }} /></span>
                    <span className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-foreground"><Gem className="size-3" />+{b.bonus}{titleFor(b.id) ? <span className="text-foreground-muted"> · unlocks a title</span> : null}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SlidingSegment className="w-fit" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "earned", label: "Earned" }, { value: "left", label: "Still to get" }]} />

      {groups.map(([group, badges]) => {
        const shown = badges.filter((b) => (filter === "earned" ? b.earned : filter === "left" ? !b.earned : true));
        if (!shown.length) return null;
        return (
          <Section key={group} title={group} hint={`${badges.filter((b) => b.earned).length} of ${badges.length}`}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {shown.map((b, i) => {
                const tier = tierFor(b.bonus);
                const title = titleFor(b.id);
                return (
                  <motion.li key={b.id} initial={false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: i * 0.03 }}>
                    <button onClick={() => setOpen(b)} className={cn("award-card group flex h-full w-full flex-col items-center gap-2 rounded-[22px] border px-3 pb-4 pt-5 text-center transition-[transform,border-color] duration-200 active:scale-[0.97]", b.earned ? "award-earned" : "border-border bg-surface/90")} style={{ ["--tier" as string]: TIER_COLOR[tier] }}>
                      <span className="flex items-center gap-1">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]", b.earned ? "text-white" : "bg-overlay-hover text-foreground-muted")} style={b.earned ? { background: TIER_COLOR[tier] } : undefined}>{TIER_NAME[tier]}</span>
                        {r.prefs.showcase?.includes(b.id) && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-accent-foreground">Pinned</span>}
                      </span>
                      <Medal id={b.id} tier={tier} earned={b.earned} progress={b.value / b.goal} size={72} />
                      <span className="block">
                        <span className="block text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.name}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-foreground-muted">{b.desc}</span>
                      </span>
                      {!b.earned && (
                        <span className="mt-auto block w-full">
                          <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${Math.max(3, (b.value / b.goal) * 100)}%`, background: TIER_COLOR[tier] }} /></span>
                          <span className="mt-1 block text-[11px] tabular-nums text-foreground-muted">{b.value} / {b.goal}</span>
                        </span>
                      )}
                      <span className={cn("flex items-center gap-1 text-[12px] font-semibold", b.earned ? "text-foreground" : "text-foreground-muted", b.earned && "mt-auto")}>
                        <Gem className="size-3.5" />+{b.bonus}
                        {title && <span className="ml-1 rounded-full bg-overlay-hover px-1.5 py-0.5 text-[10px] font-bold">+ title</span>}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </Section>
        );
      })}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-xs text-center">
          {shownBadge && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Medal id={shownBadge.id} tier={tierFor(shownBadge.bonus)} earned={shownBadge.earned} progress={shownBadge.value / shownBadge.goal} size={120} />
              <span className="mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white" style={{ background: TIER_COLOR[tierFor(shownBadge.bonus)] }}>{TIER_NAME[tierFor(shownBadge.bonus)]}</span>
              <DialogTitle className="mt-1 text-[24px]">{shownBadge.name}</DialogTitle>
              <DialogDescription>{shownBadge.desc}</DialogDescription>
              {shownBadge.earned ? (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <Check className="size-3.5" weight="bold" /> Earned
                  </span>
                  {(() => {
                    const pins = r.prefs.showcase ?? [];
                    const pinned = pins.includes(shownBadge.id);
                    return (
                      <button
                        type="button"
                        disabled={!pinned && pins.length >= 3}
                        onClick={() => void r.setShowcase(pinned ? pins.filter((x) => x !== shownBadge.id) : [...pins, shownBadge.id])}
                        className={cn("rounded-full px-3 py-1 text-[13px] font-semibold disabled:opacity-50", pinned ? "bg-accent-soft text-accent" : "glass-tint text-accent-foreground")}
                      >
                        {pinned ? "Pinned to your profile" : pins.length >= 3 ? "Showcase is full" : "Pin to your profile"}
                      </button>
                    );
                  })()}
                </div>
              ) : (
                <div className="mt-1 w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="origin-left block h-full rounded-full bg-accent" initial={false} animate={{ scaleX: Math.min(1, (shownBadge.value / shownBadge.goal)) }} transition={{ duration: 0.7, ease: EASE }} />
                  </div>
                  <p className="mt-1.5 text-[13px] tabular-nums text-foreground-muted">{shownBadge.value} of {shownBadge.goal}</p>
                </div>
              )}
              <div className="mt-2 w-full rounded-[16px] bg-overlay-hover p-3 text-left text-[13px]">
                <p className="flex items-center gap-1.5 font-semibold text-foreground"><Gem className="size-4" /> +{shownBadge.bonus} gems{shownBadge.earned ? " paid" : " when you earn it"}</p>
                {titleFor(shownBadge.id) && <p className="mt-1 text-foreground-muted">Also unlocks the <b className="text-foreground">{titleFor(shownBadge.id)!.name}</b> title. It can&apos;t be bought.</p>}
              </div>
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
