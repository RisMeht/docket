"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { Check, ArrowRight, Crown, Gift, HelpCircle, Settings, ShoppingBag, Star, Target, UserRound, Users } from "@/components/icons";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { Advent, HolidayHero, WinterMarket } from "@/components/rewards/holiday-tab";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { HowXp, InviteCard, LeagueCard, ProfilePage, QuestsCard, QuestsPage, RailFooter, StatsBar } from "@/components/rewards/home";
import { Shop, type ShopView } from "@/components/rewards/shop";
import { PassTab } from "@/components/rewards/pass-tab";
import { Collection } from "@/components/rewards/collection";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { SHOP } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { useTurnOffRewards } from "@/lib/use-turn-off-rewards";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "pass" | "league" | "shop" | "avatar" | "compete" | "profile" | "celebrate" | "background" | "pet" | "useful" | "sets" | "browse" | "me" | "locker" | "badges" | "history" | "invite" | "refer" | "guide" | "advent" | "market";

/**
 * Rewards is laid out like Duolingo: five places across the top (Quests,
 * League, Shop, Profile, Friends; Holidays joins in season), the pages of
 * each as one row of chips, and a rail on the right with your numbers,
 * league and quests. URLs stay `?tab=<page>` so old links keep working.
 */
/** `also`: older tabs that open this page (they stay valid links). */
type Page = { tab: Tab; label: string; also?: Tab[] };
type SectionId = "quests" | "league" | "shop" | "profile" | "friends" | "holidays";
type NavSection = { id: SectionId; label: string; icon: typeof Star; color: string; pages: Page[]; seasonal?: boolean };
const NAV: NavSection[] = [
  { id: "quests", label: "Quests", icon: Target, color: "#f59e0b", pages: [{ tab: "overview", label: "Today" }, { tab: "pass", label: "Docket Pass" }] },
  { id: "league", label: "League", icon: Crown, color: "#eab308", pages: [{ tab: "league", label: "League" }] },
  {
    id: "shop",
    label: "Shop",
    icon: ShoppingBag,
    color: "#ef4444",
    pages: [
      { tab: "shop", label: "Home" },
      { tab: "avatar", label: "Avatar" },
      { tab: "profile", label: "Looks", also: ["celebrate", "background", "pet"] },
      { tab: "useful", label: "Power-ups" },
      { tab: "sets", label: "Collections" },
      { tab: "compete", label: "Compete" },
      { tab: "browse", label: "Everything" },
    ],
  },
  { id: "profile", label: "Profile", icon: UserRound, color: "#0ea5e9", pages: [{ tab: "me", label: "Overview" }, { tab: "locker", label: "Collection" }, { tab: "badges", label: "Awards" }, { tab: "history", label: "XP history" }] },
  { id: "friends", label: "Friends", icon: Users, color: "#8b5cf6", pages: [{ tab: "invite", label: "Friends" }, { tab: "refer", label: "Invite" }, { tab: "guide", label: "Docket Guides" }] },
  { id: "holidays", label: "Holidays", icon: Gift, color: "#dc2626", seasonal: true, pages: [{ tab: "advent", label: "Advent calendar" }, { tab: "market", label: "Winter Market" }] },
];
const TABS = NAV.flatMap((s) => s.pages.flatMap((p) => [p.tab, ...(p.also ?? [])]));
const SHOP_TABS = new Set<Tab>(["shop", "avatar", "compete", "browse", "sets", "profile", "celebrate", "background", "pet", "useful"]);
const shopView = (t: Tab): ShopView => (t === "shop" ? "featured" : (t as ShopView));
const sectionOf = (t: Tab) => NAV.find((s) => s.pages.some((p) => p.tab === t || p.also?.includes(t))) ?? NAV[0];
/** The chip that is on for a tab (an older tab lights up its page). */
const chipOf = (t: Tab) => NAV.flatMap((s) => s.pages).find((p) => p.also?.includes(t))?.tab ?? t;
const LAST_KEY = "docket-rewards-last";
type R = ReturnType<typeof useRewards>;
const EASE = CALM_EASE;
const SPRING = { ...CALM_TRANSITION } as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab");
  const wanted: Tab = TABS.includes(asked as Tab) ? (asked as Tab) : "overview";
  const setTab = (value: string) => {
    const t = (TABS.includes(value as Tab) ? value : "overview") as Tab;
    window.history.pushState(null, "", t === "overview" ? "/rewards" : `/rewards?tab=${t}`);
    try {
      const last = JSON.parse(sessionStorage.getItem(LAST_KEY) ?? "{}");
      sessionStorage.setItem(LAST_KEY, JSON.stringify({ ...last, [sectionOf(t).id]: t }));
    } catch {}
    // Jump (not glide) back up only if you'd scrolled away.
    const main = document.querySelector("main");
    if (main && main.scrollTop > 160) main.scrollTo({ top: 0 });
  };
  /** A top tab opens the page you were last on inside it. */
  const openSection = (sec: NavSection) => {
    let t: Tab = sec.pages[0].tab;
    try {
      const last = JSON.parse(sessionStorage.getItem(LAST_KEY) ?? "{}")[sec.id];
      if (sec.pages.some((p) => p.tab === last) && sectionOf(tab).id !== sec.id) t = last;
    } catch {}
    setTab(t);
  };
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const turnOff = useTurnOffRewards();
  const nav = NAV.filter((sec) => !sec.seasonal || !!r.holiday);
  const tab: Tab = !r.holiday && (wanted === "advent" || wanted === "market") ? "overview" : wanted;
  const section = sectionOf(tab);
  const name = me?.user?.name ?? "";
  const initials = (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const chipsRef = useRef<HTMLDivElement>(null);
  const ready = Boolean(r.progress && r.state);
  useEffect(() => {
    const el = chipsRef.current?.querySelector<HTMLElement>("[aria-checked='true']");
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
      <div className="glass rw-card mx-4 mt-10 flex max-w-xl flex-col items-center gap-4 p-8 text-center sm:mx-auto">
        <Gem className="size-14 opacity-60" />
        <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-foreground">Rewards are off</h1>
        <p className="text-[15px] leading-relaxed text-foreground-muted">XP, streaks and the shop are hidden everywhere, so Docket is just your planner. Your progress is saved if you ever want it back.</p>
        <button onClick={() => void r.setPrefs({ enabled: true })} className="rw-btn">Turn Rewards on</button>
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-4 pt-5 md:px-8 md:pt-7 @container/rw">
        <div className="flex gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="h-[72px] animate-pulse rounded-[22px] bg-overlay-hover" />
            <div className="h-44 animate-pulse rounded-[22px] bg-overlay-hover" />
            <div className="h-72 animate-pulse rounded-[22px] bg-overlay-hover" />
          </div>
          <div className="hidden w-[340px] shrink-0 flex-col gap-4 @min-[60rem]/rw:flex">
            <div className="h-12 animate-pulse rounded-[18px] bg-overlay-hover" />
            <div className="h-40 animate-pulse rounded-[22px] bg-overlay-hover" />
          </div>
        </div>
      </div>
    );
  }

  const badgeFor = (id: SectionId) => (id === "holidays" ? (r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0) : 0);

  return (
    <div className="rw-root @container/rw mx-auto w-full max-w-[1160px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {/* The top: your numbers (until the rail has room), then the five
              places as one sliding glass control, then the pages inside the
              one you're in. Every label sits on glass. */}
          <header className="glass rw-card flex flex-col gap-2 p-2">
            <div className="flex items-center justify-between gap-2 @min-[60rem]/rw:hidden">
              <StatsBar r={r} go={setTab} />
              <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" className="hover-surface grid size-10 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-5" /></button>
            </div>
            <div className="@container/rwtabs">
              <SlidingSegment
                fill
                label="Rewards"
                value={section.id}
                onChange={(id) => openSection(nav.find((s) => s.id === id)!)}
                className="w-full p-1"
                itemClassName="px-1 py-1.5 @min-[54rem]/rwtabs:px-3 @min-[54rem]/rwtabs:py-2"
                options={nav.map((sec) => {
                  const Icon = sec.icon;
                  const n = badgeFor(sec.id);
                  const on = sec.id === section.id;
                  return {
                    value: sec.id,
                    label: (
                      <span className="relative flex min-w-0 flex-col items-center gap-1 @min-[54rem]/rwtabs:flex-row @min-[54rem]/rwtabs:gap-2">
                        <Icon className="size-5 shrink-0" weight={on ? "bold" : "linear"} style={on ? { color: sec.color } : undefined} />
                        <span className="max-w-full truncate text-[11px] font-semibold @min-[54rem]/rwtabs:text-[14px]">{sec.label}</span>
                        {n > 0 && <span className="absolute -right-2 -top-1.5 grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[18px] text-white @min-[54rem]/rwtabs:static">{n}</span>}
                      </span>
                    ),
                  };
                })}
              />
            </div>
            {section.pages.length > 1 && (
              <div ref={chipsRef} className="-mx-2 overflow-x-auto px-2 [scrollbar-width:none]">
                <SlidingSegment
                  label={section.label}
                  value={chipOf(tab)}
                  onChange={(t) => setTab(t)}
                  itemClassName="whitespace-nowrap px-3.5 py-1.5 text-[14px]"
                  options={section.pages.map((p) => ({ value: p.tab, label: p.label }))}
                />
              </div>
            )}
          </header>

          <ContentTransition key={tab} id={tab} className="flex flex-col gap-4">
            {tab === "overview" && <QuestsPage r={r} go={setTab} name={name} />}
            {tab === "me" && <ProfilePage r={r} go={setTab} name={name} initials={initials} />}
            {(tab === "advent" || tab === "market") && r.holiday && <HolidayHero r={r} initials={initials} />}
            {tab === "advent" && r.holiday && <Advent r={r} />}
            {tab === "market" && r.holiday && <WinterMarket r={r} initials={initials} />}
            {tab === "badges" && <Badges r={r} />}
            {tab === "pass" && <PassTab r={r} initials={initials} />}
            {tab === "history" && <History r={r} />}
            {tab === "locker" && <Collection r={r} initials={initials} name={name} goShop={() => setTab("shop")} />}
            {SHOP_TABS.has(tab) && <Shop r={r} initials={initials} name={name} go={setTab} view={shopView(tab)} />}
            {tab === "league" && <LeagueTab />}
            {(tab === "invite" || tab === "refer") && <FriendsTab view={tab === "refer" ? "invite" : "friends"} onInvite={() => setTab("refer")} />}
            {tab === "guide" && <GuideHub embedded />}
          </ContentTransition>

          <div className="pt-2 @min-[60rem]/rw:hidden">
            <RailFooter openHow={() => setHowOpen(true)} openPrefs={() => setPrefsOpen(true)} turnOff={turnOff} go={setTab} />
          </div>
        </div>

        {/* The rail: always there on wide screens. */}
        <aside aria-label="Your progress" className="sticky top-4 hidden w-[340px] shrink-0 flex-col gap-4 @min-[60rem]/rw:flex">
          <div className="glass rw-card flex items-center justify-between gap-1 p-2">
            <StatsBar r={r} go={setTab} />
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Rewards settings" className="hover-surface grid size-10 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground"><Settings className="size-5" /></button>
          </div>
          {tab !== "league" && <LeagueCard go={setTab} />}
          {tab !== "overview" && <QuestsCard r={r} go={setTab} />}
          {tab !== "refer" && <InviteCard go={setTab} />}
          <RailFooter openHow={() => setHowOpen(true)} openPrefs={() => setPrefsOpen(true)} turnOff={turnOff} go={setTab} />
        </aside>
      </div>

      <HowXp open={howOpen} onOpenChange={setHowOpen} />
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
              <span className="mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white" style={{ background: TIER_COLOR[tierFor(shownBadge.bonus)] }}>{TIER_NAME[tierFor(shownBadge.bonus)]}</span>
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
