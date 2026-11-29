"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { Check, ArrowRight, ChevronLeft, HelpCircle, Settings, ShoppingBag, Star, Target, UserRound } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { Advent, Cane, HolidayHero, WinterMarket } from "@/components/rewards/holiday-tab";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { HowXp, RailFooter, YouPage } from "@/components/rewards/home";
import { ProgressPage } from "@/components/rewards/progress";
import { Compete } from "@/components/rewards/compete";
import { FriendQuests } from "@/components/rewards/friend-quests";
import { Shop, type ShopView } from "@/components/rewards/shop";
import { PassTab } from "@/components/rewards/pass-tab";
import { ArtWearerProvider } from "@/components/rewards/item-art";
import "@/styles/rewards.css";
import { Collection } from "@/components/rewards/collection";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Flame, Gem, GemAmount, LevelShield, Medal, tierFor } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { SHOP } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { useTurnOffRewards } from "@/lib/use-turn-off-rewards";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "pass" | "league" | "shop" | "avatar" | "compete" | "profile" | "celebrate" | "background" | "workspace" | "pet" | "useful" | "sets" | "browse" | "me" | "locker" | "badges" | "history" | "invite" | "refer" | "guide" | "advent" | "market";

/**
 * Rewards is three places: Progress (how you're doing), Shop (what you can
 * get) and You (what you have). Each is one calm scroll of cards, and
 * everything else is a page you open from a card and leave with Back, the
 * way Apple Fitness and iOS Settings work. There is never a second row of
 * chips. URLs stay `?tab=<page>` so old links keep working, and a page
 * opened from another remembers it in `&from=` so Back goes home again.
 */
type Page = { tab: Tab; label: string; also?: Tab[] };
type PlaceId = "progress" | "shop" | "you";
type Place = { id: PlaceId; label: string; icon: typeof Star; color: string; root: Tab; pages: Page[] };
const PLACES: Place[] = [
  {
    id: "progress",
    label: "Progress",
    icon: Target,
    color: "#f59e0b",
    root: "overview",
    pages: [
      { tab: "pass", label: "Docket Pass" },
      { tab: "league", label: "Weekly League" },
      { tab: "invite", label: "Friends" },
      { tab: "refer", label: "Invite friends" },
      { tab: "compete", label: "Style contest" },
      { tab: "badges", label: "Awards" },
      { tab: "history", label: "XP history" },
      { tab: "guide", label: "Docket Guides" },
      { tab: "advent", label: "Advent calendar" },
      { tab: "market", label: "Winter Market" },
    ],
  },
  {
    id: "shop",
    label: "Shop",
    icon: ShoppingBag,
    color: "#ef4444",
    root: "shop",
    pages: [
      { tab: "avatar", label: "Avatar" },
      { tab: "profile", label: "Profile" },
      { tab: "workspace", label: "Your Docket", also: ["celebrate", "background"] },
      { tab: "pet", label: "Companions" },
      { tab: "useful", label: "Power-ups" },
      { tab: "sets", label: "Collections" },
      { tab: "browse", label: "Search the shop" },
    ],
  },
  { id: "you", label: "You", icon: UserRound, color: "#0ea5e9", root: "me", pages: [{ tab: "locker", label: "Collection" }] },
];
const TABS: Tab[] = PLACES.flatMap((p) => [p.root, ...p.pages.flatMap((v) => [v.tab, ...(v.also ?? [])])]);
const SHOP_TABS = new Set<Tab>(["shop", "avatar", "browse", "sets", "profile", "celebrate", "background", "workspace", "pet", "useful"]);
const shopView = (t: Tab): ShopView => (t === "shop" ? "featured" : t === "celebrate" || t === "background" ? "workspace" : (t as ShopView));
const placeOf = (t: Tab) => PLACES.find((p) => p.root === t || p.pages.some((v) => v.tab === t || v.also?.includes(t))) ?? PLACES[0];
const pageOf = (t: Tab) => PLACES.flatMap((p) => p.pages).find((v) => v.tab === t || v.also?.includes(t)) ?? null;
const isTab = (t: string | null): t is Tab => !!t && TABS.includes(t as Tab);
type R = ReturnType<typeof useRewards>;
const EASE = CALM_EASE;
const SPRING = { ...CALM_TRANSITION } as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab");
  const wanted: Tab = isTab(asked) ? asked : "overview";
  const fromParam = params.get("from");
  const tab: Tab = !r.holiday && (wanted === "advent" || wanted === "market") ? "overview" : wanted;
  const page = pageOf(tab);
  // Where this page was opened from: a place's root (never another page).
  const from: Tab | null = page && isTab(fromParam) && !pageOf(fromParam) ? fromParam : null;
  const home = from ?? placeOf(tab).root;
  const place = placeOf(home);
  const setTab = (value: string) => {
    const t: Tab = isTab(value) ? value : "overview";
    // A page remembers the place it was opened from, so Back (and the
    // place lit up top) take you home again.
    const q = new URLSearchParams();
    if (t !== "overview") q.set("tab", t);
    if (pageOf(t) && home !== placeOf(t).root) q.set("from", home);
    window.history.pushState(null, "", q.size ? `/rewards?${q}` : "/rewards");
    // Jump (not glide) back up only if you'd scrolled away.
    const main = document.querySelector("main");
    if (main && main.scrollTop > 160) main.scrollTo({ top: 0 });
  };
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const turnOff = useTurnOffRewards();
  const name = me?.user?.name ?? "";
  const initials = (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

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
      <div className="mx-auto w-full max-w-[1080px] px-4 pt-5 md:px-8 md:pt-7 @container/rw">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="h-[60px] animate-pulse rounded-[26px] bg-overlay-hover" />
          <div className="h-72 animate-pulse rounded-[26px] bg-overlay-hover" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-48 animate-pulse rounded-[26px] bg-overlay-hover" />
            <div className="h-48 animate-pulse rounded-[26px] bg-overlay-hover" />
          </div>
        </div>
      </div>
    );
  }

  const p = r.progress;
  const doors = r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0;
  const backLabel = PLACES.find((pl) => pl.root === home)?.label ?? place.label;
  const stat = "flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[15px] font-semibold tabular-nums text-foreground transition-colors hover:bg-overlay-hover";

  return (
    <div className="rw-root @container/rw mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <div className="flex min-w-0 flex-col gap-4">
        {/* One bar: the three places, and your numbers. */}
        <header className="glass rw-card flex flex-wrap items-center gap-x-3 gap-y-1.5 p-1.5">
          <SlidingSegment
            fill
            label="Rewards"
            value={place.id}
            onChange={(id) => setTab(PLACES.find((pl) => pl.id === id)!.root)}
            className="min-w-0 flex-1 basis-[300px] p-1 @min-[44rem]/rw:max-w-[440px]"
            itemClassName="px-2 py-2"
            options={PLACES.map((pl) => {
              const Icon = pl.icon;
              const on = pl.id === place.id;
              const n = pl.id === "progress" ? doors : 0;
              return {
                value: pl.id,
                label: (
                  <span className="relative flex min-w-0 items-center justify-center gap-1.5">
                    <Icon className="size-[18px] shrink-0 transition-colors duration-300" weight={on ? "bold" : "linear"} style={on ? { color: pl.color } : undefined} />
                    <span className="truncate text-[14px] font-semibold">{pl.label}</span>
                    {n > 0 && <span className="grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[18px] text-white" aria-label={`${n} ready`}>{n}</span>}
                  </span>
                ),
              };
            })}
          />
          <div className="ml-auto flex items-center gap-0.5 max-[420px]:w-full max-[420px]:justify-between">
            <button type="button" onClick={() => setTab("overview")} className={stat} aria-label={`${p.streak} day streak`} title="Day streak">
              <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-5 w-[15px]" />
              <AnimatedNumber value={p.streak} />
            </button>
            <button type="button" onClick={() => setTab("shop")} className={stat} aria-label={`${r.balance} gems`} title="Gems">
              <Gem className="size-[18px]" />
              <AnimatedNumber value={r.balance} />
            </button>
            {r.holiday && (
              <button type="button" onClick={() => setTab("market")} className={stat} aria-label={`${r.holiday.balance} candy canes`} title="Candy canes">
                <Cane className="size-[18px]" />
                {r.holiday.balance}
              </button>
            )}
            <button type="button" onClick={() => setTab("me")} className={stat} aria-label={`Level ${p.level}`} title={`Level ${p.level}, ${p.levelTitle}`}>
              <LevelShield level={p.level} size={20} />
              {p.level}
            </button>
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" className="grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
              <Settings className="size-[18px]" />
            </button>
          </div>
        </header>

        {/* A page you opened: Back, and its name. */}
        {page && (
          <div className="flex min-h-11 items-center gap-2">
            <button type="button" onClick={() => setTab(home)} className="glass-control flex h-10 items-center gap-1 rounded-full pl-2.5 pr-4 text-[14px] font-semibold text-accent transition-transform active:scale-[0.97]">
              <ChevronLeft className="size-4" weight="bold" />
              {backLabel}
            </button>
            <h1 className="glass-lite min-w-0 truncate rounded-full px-4 py-2 text-[17px] font-semibold tracking-[-0.02em] text-foreground">{page.label}</h1>
          </div>
        )}

        <ArtWearerProvider value={{ name, avatar: r.avatar, streak: r.progress.streak }}>
        <ContentTransition key={tab} id={tab} className="flex flex-col gap-4">
          {tab === "overview" && <ProgressPage r={r} go={setTab} name={name} />}
          {tab === "me" && <YouPage r={r} go={setTab} name={name} initials={initials} />}
          {(tab === "advent" || tab === "market") && r.holiday && <HolidayHero r={r} initials={initials} />}
          {tab === "advent" && r.holiday && <Advent r={r} />}
          {tab === "market" && r.holiday && <WinterMarket r={r} initials={initials} />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "pass" && <PassTab r={r} initials={initials} />}
          {tab === "history" && <History r={r} />}
          {tab === "locker" && <Collection r={r} initials={initials} name={name} goShop={() => setTab("shop")} />}
          {SHOP_TABS.has(tab) && <Shop r={r} initials={initials} name={name} go={setTab} view={shopView(tab)} />}
          {tab === "compete" && <Compete r={r} go={setTab} initials={initials} />}
          {tab === "league" && <LeagueTab />}
          {tab === "invite" && <FriendQuests onInvite={() => setTab("refer")} />}
          {(tab === "invite" || tab === "refer") && <FriendsTab view={tab === "refer" ? "invite" : "friends"} onInvite={() => setTab("refer")} />}
          {tab === "guide" && <GuideHub embedded />}
        </ContentTransition>
        </ArtWearerProvider>

        <div className="pt-2">
          <RailFooter openHow={() => setHowOpen(true)} openPrefs={() => setPrefsOpen(true)} turnOff={turnOff} go={setTab} />
        </div>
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
