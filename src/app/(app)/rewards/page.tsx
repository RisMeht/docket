"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { Check, ArrowLeft, ArrowRight, Crown, Gift, Heart, HelpCircle, History as HistoryIcon, Layers, Palette, Settings, ShieldCheck, ShoppingBag, Sparkles, TrendingUp, Star, UserPlus, Users, Zap } from "@/components/icons";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { Advent, Cane, HolidayHero, WinterMarket } from "@/components/rewards/holiday-tab";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { RewardsSummary } from "@/components/rewards/summary";
import { Shop, type ShopView } from "@/components/rewards/shop";
import { PassTab } from "@/components/rewards/pass-tab";
import { Collection } from "@/components/rewards/collection";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { SHOP } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { useTurnOffRewards } from "@/lib/use-turn-off-rewards";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "advent" | "market" | "guide" | "badges" | "pass" | "history" | "shop" | "browse" | "sets" | "locker" | "invite" | "league" | "refer" | "profile" | "celebrate" | "background" | "pet" | "useful";

/**
 * Every place in Rewards, in one list: a sidebar on wide screens, tiles on
 * Home on phones. Nothing hides two levels deep (the old tab + sub-tab).
 * Shop categories are pages of their own, like the App Store's sidebar.
 */
type Page = { tab: Tab; label: string; icon: typeof Star; blurb: string };
type NavSection = { title: string | null; pages: Page[]; seasonal?: boolean };
const NAV: NavSection[] = [
  { title: null, pages: [{ tab: "overview", label: "Home", icon: TrendingUp, blurb: "How today is going and what's next." }] },
  {
    title: "Holidays",
    seasonal: true,
    pages: [
      { tab: "advent", label: "Advent calendar", icon: Gift, blurb: "A door a day until the 24th." },
      { tab: "market", label: "Winter Market", icon: Sparkles, blurb: "Holiday pieces for candy canes." },
    ],
  },
  {
    title: "Shop",
    pages: [
      { tab: "shop", label: "Featured", icon: ShoppingBag, blurb: "The drop, deals and what's new this week." },
      { tab: "profile", label: "Your profile", icon: Crown, blurb: "Icons, frames, banners, name styles, titles and flames." },
      { tab: "celebrate", label: "Celebrations", icon: Zap, blurb: "Effects and sounds for when you check something off." },
      { tab: "background", label: "Backgrounds", icon: Palette, blurb: "Theme scenes and glows behind everything." },
      { tab: "pet", label: "Companions", icon: Heart, blurb: "A pet that grows as you finish work." },
      { tab: "useful", label: "Useful", icon: ShieldCheck, blurb: "Streak freezes, perks and boosts." },
      { tab: "sets", label: "Sets", icon: Layers, blurb: "Matching looks. Finish one for a free title." },
    ],
  },
  {
    title: "You",
    pages: [
      { tab: "locker", label: "Your collection", icon: Gift, blurb: "Everything you own. Tap to wear it." },
      { tab: "badges", label: "Awards", icon: Star, blurb: "Earn them by getting work done." },
      { tab: "pass", label: "Docket Pass", icon: Sparkles, blurb: "This season's track of rewards." },
      { tab: "history", label: "XP history", icon: HistoryIcon, blurb: "Every bit of XP and where it came from." },
    ],
  },
  {
    title: "Together",
    pages: [
      { tab: "invite", label: "Friends", icon: Users, blurb: "Buddy streaks and cheering each other on." },
      { tab: "league", label: "League", icon: ShieldCheck, blurb: "A friendly weekly ranking. Only real work counts." },
      { tab: "refer", label: "Invite friends", icon: UserPlus, blurb: "You both get gems when they join." },
      { tab: "guide", label: "Docket Guides", icon: Star, blurb: "Help other students and get perks." },
    ],
  },
];
const ALL_PAGES = NAV.flatMap((s) => s.pages);
const TABS = [...ALL_PAGES.map((p) => p.tab), "browse"] as Tab[];
const SHOP_TABS = new Set<Tab>(["shop", "browse", "sets", "locker", "profile", "celebrate", "background", "pet", "useful"]);
const shopView = (t: Tab): ShopView => (t === "shop" ? "featured" : t === "locker" ? "mine" : (t as ShopView));
type R = ReturnType<typeof useRewards>;
const EASE = CALM_EASE;
const SPRING = { ...CALM_TRANSITION } as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab");
  const wanted: Tab = TABS.includes(asked as Tab) ? (asked as Tab) : "overview";
  const setTab = (value: Tab) => {
    window.history.pushState(null, "", value === "overview" ? "/rewards" : `/rewards?tab=${value}`);
    // Jump (not glide) back up only if you'd scrolled away: a smooth scroll
    // while the content swaps underneath is what made switching feel rough.
    const main = document.querySelector("main");
    if (main && main.scrollTop > 160) main.scrollTo({ top: 0 });
  };
  const [prefsOpen, setPrefsOpen] = useState(false);
  const turnOff = useTurnOffRewards();
  // Holiday pages only exist while the season is on.
  const nav = NAV.filter((sec) => !sec.seasonal || !!r.holiday);
  const tab: Tab = !r.holiday && (wanted === "advent" || wanted === "market") ? "overview" : wanted;
  const page = ALL_PAGES.find((p) => p.tab === tab) ?? (tab === "browse" ? { tab, label: "Browse all", icon: ShoppingBag, blurb: "Every piece in the shop." } : ALL_PAGES[0]);
  const section = nav.find((sec) => sec.pages.some((p) => p.tab === tab)) ?? null;
  const initials = (me?.user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const chipsRef = useRef<HTMLDivElement>(null);
  const ready = Boolean(r.progress && r.state);
  useEffect(() => {
    const el = chipsRef.current?.querySelector<HTMLElement>("[aria-current='page']");
    el?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab, ready]);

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
        <p className="text-[15px] leading-relaxed text-foreground-muted">XP, streaks and the shop are hidden everywhere, so Docket is just your planner. Your progress is saved if you ever want it back.</p>
        <button onClick={() => void r.setPrefs({ enabled: true })} className="glass-tint h-11 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">
          Turn Rewards on
        </button>
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] gap-5 px-4 pt-5 md:px-8 md:pt-7">
        <div className="hidden h-[560px] w-[232px] shrink-0 animate-pulse rounded-[26px] bg-overlay-hover lg:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="h-40 animate-pulse rounded-[26px] bg-overlay-hover" />
          <div className="h-72 animate-pulse rounded-[26px] bg-overlay-hover" />
        </div>
      </div>
    );
  }

  const wallet = (compact = false) => (
    <div className={cn("flex items-center gap-1.5", compact ? "" : "flex-wrap")}>
      <button type="button" onClick={() => setTab("shop")} aria-label={`${r.balance} gems. Open the Shop`} className="hover-surface flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3">
        <Gem className="size-4" />
        <span className="text-[15px] font-semibold tabular-nums text-foreground"><AnimatedNumber value={r.balance} /></span>
      </button>
      {r.holiday && (
        <button type="button" onClick={() => setTab("market")} aria-label={`${r.holiday.balance} candy canes. Open the Winter Market`} className="hover-surface flex h-9 items-center gap-1.5 rounded-full bg-rose-500/12 px-3">
          <Cane className="size-4" />
          <span className="text-[15px] font-semibold tabular-nums text-foreground">{r.holiday.balance}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-5 md:px-8 md:pt-7 lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-5">
      {/* The sidebar: every page, one click away. */}
      <aside className="reward-glass sticky top-4 hidden max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-[26px] lg:flex">
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <h1 className="text-[22px] font-bold tracking-[-0.035em] text-foreground">Rewards</h1>
          <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Rewards settings" className="hover-surface flex size-9 items-center justify-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-[18px]" /></button>
        </div>
        <div className="px-3 pb-2">{wallet()}</div>
        <nav aria-label="Rewards" className="flex-1 overflow-y-auto px-2 pb-3 [scrollbar-width:thin]">
          {nav.map((sec) => (
            <div key={sec.title ?? "home"} className="mt-2 first:mt-0">
              {sec.title && <p className={cn("px-2.5 pb-1 pt-2 text-[12px] font-semibold", sec.seasonal ? "text-rose-600 dark:text-rose-300" : "text-foreground-subtle")}>{sec.title}</p>}
              <ul className="flex flex-col gap-0.5">
                {sec.pages.map(({ tab: t, label, icon: Icon }) => {
                  const on = tab === t || (t === "shop" && tab === "browse");
                  const badge = t === "advent" ? r.holiday?.doors.filter((d) => d.state === "ready").length : 0;
                  return (
                    <li key={t}>
                      <button type="button" onClick={() => setTab(t)} aria-current={on ? "page" : undefined} className={cn("flex h-9 w-full items-center gap-2.5 rounded-[12px] px-2.5 text-left text-[14px] font-medium transition-colors", on ? "bg-accent-soft font-semibold text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}>
                        <Icon className={cn("size-[17px] shrink-0", on && "text-accent")} weight={on ? "bold" : "linear"} />
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {!!badge && <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{badge}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        {/* Page header. Phones get a back arrow and the pages next to this
            one; wide screens have the sidebar. */}
        <header className="reward-glass overflow-hidden rounded-[24px]">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            {tab !== "overview" && (
              <button type="button" onClick={() => setTab("overview")} aria-label="Back to Rewards home" className="hover-surface -ml-1 flex size-9 shrink-0 items-center justify-center rounded-full text-foreground lg:hidden"><ArrowLeft className="size-5" /></button>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[22px] font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-[26px]">{tab === "overview" ? <><span className="lg:hidden">Rewards</span><span className="max-lg:hidden">Home</span></> : page.label}</h2>
              <p className="truncate text-[14px] text-foreground-muted">{page.blurb}</p>
            </div>
            <div className="shrink-0 max-sm:hidden lg:hidden">{wallet(true)}</div>
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" className="hover-surface flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted hover:text-foreground lg:hidden"><Settings className="size-[18px]" /></button>
          </div>
          <div className="border-t border-[var(--hairline)] px-4 py-2 sm:hidden">{wallet(true)}</div>
          {section && section.title && section.pages.length > 1 && (
            <div ref={chipsRef} className="flex gap-1.5 overflow-x-auto border-t border-[var(--hairline)] px-3 py-2 [scrollbar-width:none] lg:hidden">
              {section.pages.map((p) => (
                <button key={p.tab} type="button" onClick={() => setTab(p.tab)} aria-current={tab === p.tab ? "page" : undefined} className={cn("flex h-8 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold", tab === p.tab ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}>{p.label}</button>
              ))}
            </div>
          )}
        </header>

        <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
          <DialogContent className="max-w-md">
            <DialogTitle>Rewards settings</DialogTitle>
            <DialogDescription>Rewards are optional. Turn them off and Docket is just your planner.</DialogDescription>
            <button onClick={() => { setPrefsOpen(false); turnOff(); }} className="mt-3 flex w-full items-center justify-between gap-3 rounded-[16px] bg-overlay-hover p-3.5 text-left hover:bg-overlay-hover-strong">
              <span>
                <span className="block text-[15px] font-semibold text-foreground">Turn off Rewards</span>
                <span className="block text-[13px] text-foreground-muted">Hides XP, streaks, gems and the shop everywhere. Your progress is kept.</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-foreground-muted" />
            </button>
            <div className="mt-1">
              <RewardsSettings hideMain />
            </div>
            <button type="button" onClick={() => { setPrefsOpen(false); openUi("rewards-tour"); }} className="mt-1 flex h-10 items-center gap-1.5 self-start rounded-full px-2 text-[14px] font-semibold text-foreground-muted hover:text-foreground">
              <HelpCircle className="size-4" /> How Rewards works
            </button>
          </DialogContent>
        </Dialog>

        {/* Each card rises in on its own (ContentTransition). A fading wrapper
            switched off every card's blur until the fade ended, which showed
            as glass "loading in" on each tab switch. */}
        <ContentTransition key={tab} id={tab} className="flex flex-col gap-4">
          {tab === "overview" && <RewardsSummary r={r} initials={initials} go={setTab} openPrefs={() => setPrefsOpen(true)} turnOff={turnOff} />}
          {tab === "overview" && <RewardsMap nav={nav} go={setTab} r={r} />}
          {(tab === "advent" || tab === "market") && r.holiday && <HolidayHero r={r} initials={initials} />}
          {tab === "advent" && r.holiday && <Advent r={r} />}
          {tab === "market" && r.holiday && <WinterMarket r={r} initials={initials} />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "pass" && <PassTab r={r} initials={initials} />}
          {tab === "history" && <History r={r} />}
          {SHOP_TABS.has(tab) && <Shop r={r} initials={initials} view={shopView(tab)} mine={<Collection r={r} initials={initials} name={me?.user?.name ?? ""} goShop={() => setTab("shop")} />} />}
          {(tab === "invite" || tab === "league" || tab === "refer") && <FriendsTab view={tab === "league" ? "league" : tab === "refer" ? "invite" : "friends"} league={<LeagueTab />} onInvite={() => setTab("refer")} />}
          {tab === "guide" && <GuideHub embedded />}
        </ContentTransition>
      </div>
    </div>
  );
}

/** Phones: every Rewards page as a tile, grouped, right on Home. */
function RewardsMap({ nav, go, r }: { nav: NavSection[]; go: (t: Tab) => void; r: R }) {
  return (
    <div className="flex flex-col gap-4 lg:hidden">
      {nav.filter((s) => s.title).map((sec) => (
        <section key={sec.title} className="reward-glass rounded-[24px] p-3">
          <h2 className={cn("px-1.5 pb-2 pt-1 text-[15px] font-semibold", sec.seasonal ? "text-rose-600 dark:text-rose-300" : "text-foreground")}>{sec.title}</h2>
          <ul className="grid grid-cols-2 gap-2">
            {sec.pages.map(({ tab, label, icon: Icon, blurb }) => {
              const badge = tab === "advent" ? r.holiday?.doors.filter((d) => d.state === "ready").length : 0;
              return (
                <li key={tab}>
                  <button type="button" onClick={() => go(tab)} className="hover-surface relative flex h-full w-full flex-col gap-1.5 rounded-[18px] bg-overlay-hover p-3 text-left">
                    <Icon className={cn("size-5", sec.seasonal ? "text-rose-500" : "text-accent")} weight="bold" />
                    <span className="text-[14px] font-semibold leading-tight text-foreground">{label}</span>
                    <span className="line-clamp-2 text-[12px] leading-snug text-foreground-muted">{blurb}</span>
                    {!!badge && <span className="absolute right-2.5 top-2.5 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{badge}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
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
  const pct = earnedN / Math.max(1, all.length);
  return (
    <>
      {/* One card: how many you have, the few you're closest to, and a
          filter for the list below. */}
      <section className="reward-glass rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[32px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{earnedN}<span className="text-[18px] text-foreground-muted"> of {all.length}</span></p>
            <p className="mt-1 text-[14px] text-foreground-muted">awards earned, worth <span className="inline-flex items-center gap-1 align-[-2px] font-semibold text-foreground"><Gem className="size-3.5" />{gems.toLocaleString()}</span> so far</p>
          </div>
          <SlidingSegment size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "earned", label: "Earned" }, { value: "left", label: "To get" }]} />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.span className="block h-full origin-left rounded-full bg-amber-500" initial={false} animate={{ scaleX: Math.max(0.02, pct) }} transition={{ duration: 0.7, ease: EASE }} />
        </div>
        {close.length > 0 && (
          <>
            <h2 className="mt-5 text-[15px] font-semibold text-foreground">Closest</h2>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {close.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => setOpen(b)} className="hover-surface flex w-full items-center gap-3 rounded-[18px] bg-overlay-hover p-3 text-left">
                    <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-foreground">{b.name}</span>
                      <span className="block text-[12px] tabular-nums text-foreground-muted">{b.goal - b.value} to go</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {groups.map(([group, badges]) => {
        const shown = badges.filter((b) => (filter === "earned" ? b.earned : filter === "left" ? !b.earned : true));
        if (!shown.length) return null;
        return (
          <Section key={group} title={group} hint={`${badges.filter((b) => b.earned).length} of ${badges.length}`}>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {shown.map((b, i) => {
                const tier = tierFor(b.bonus);
                return (
                  <motion.li key={b.id} initial={false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: i * 0.03 }}>
                    <button onClick={() => setOpen(b)} className={cn("award-card group flex h-full w-full flex-col items-center gap-2 rounded-[20px] border px-3 pb-3.5 pt-4 text-center transition-[transform,border-color] duration-200 active:scale-[0.97]", b.earned ? "award-earned" : "border-border bg-surface/90")} style={{ ["--tier" as string]: TIER_COLOR[tier] }}>
                      <Medal id={b.id} tier={tier} earned={b.earned} progress={b.value / b.goal} size={60} />
                      <span className="block text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.name}</span>
                      {b.earned ? (
                        <span className="mt-auto flex items-center gap-1 text-[12px] font-semibold text-foreground">
                          <Check className="size-3.5 text-success" weight="bold" /> Earned{r.prefs.showcase?.includes(b.id) ? " · pinned" : ""}
                        </span>
                      ) : (
                        <span className="mt-auto block w-full">
                          <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${Math.max(3, (b.value / b.goal) * 100)}%`, background: TIER_COLOR[tier] }} /></span>
                          <span className="mt-1 flex items-center justify-center gap-1 text-[11px] tabular-nums text-foreground-muted">{b.value} / {b.goal} · <Gem className="size-3" />{b.bonus}</span>
                        </span>
                      )}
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
