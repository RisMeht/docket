"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { tierRank } from "@/lib/guide-tiers";

import { useLastDefined } from "@/lib/use-last-defined";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DateTime } from "luxon";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { Check, Lock, Play, Search, ArrowRight, HelpCircle, Settings, ShoppingBag, TrendingUp, ShieldCheck, Star, Gift, Users } from "@/components/icons";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { InviteHub } from "@/components/rewards/invite-hub";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { RewardsSummary } from "@/components/rewards/summary";
import { playRewardSound } from "@/lib/rewards/sounds";
import { playFx } from "@/lib/rewards/fx";
import { PageHeading } from "@/components/page-heading";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { sceneAsset, RETIRED_SCENES } from "@/lib/theme-scenes";
import { useTheme, SCENES } from "@/components/theme-provider";
import { openUi } from "@/lib/ui-bus";
import { FLAME_SKINS, GLOWS, MYSTERY_ODDS, RARITY, SHOP, SLOT_KIND, RETIRED_SHOP_ITEMS, availability, dropEnd, dropStart, itemById, priceFor, rarityOf, rotates, weekOf, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { TIERS } from "@/lib/guide-tiers";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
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

const tileRarity = (item: ShopItem) => rarityOf(item);
const rarityLabel = (item: ShopItem) => {
  const r = rarityOf(item);
  return r === "guide" ? "Guide" : r === "gift" ? "Gift" : RARITY[r].label;
};

type Market = {
  drop: { id: string; name: string; tagline: string; starts: string; ends: string; open: boolean; early: boolean } | null;
  earlyHours: number;
  supply: Record<string, number>;
  editions: Record<string, number>;
  collectors: { name: string; score: number; items: number; you: boolean }[];
  me: { score: number; rank: number | null; of: number };
};

/** "3d 4h", "5h 12m", "8m". */
function timeLeft(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`;
}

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
          {tab === "locker" && <Locker r={r} initials={initials} name={me?.user?.name ?? ""} goShop={() => setTab("shop")} />}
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

// ------------------------------------------------------------- shop
function EffectPreview({ id }: { id: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const play = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) playFx(id, r.left + r.width / 2, r.top + r.height / 2);
  };
  return (
    <button ref={ref} type="button" onClick={play} aria-label="Preview this effect" className="group relative grid size-12 place-items-center rounded-full bg-emerald-500 text-white transition-transform active:scale-90">
      <Check className="size-6" weight="bold" />
      <span className="absolute -bottom-6 whitespace-nowrap text-[11px] font-semibold text-foreground-muted opacity-80">Tap to try</span>
    </button>
  );
}

function Shop({ r, initials }: { r: R; initials: string }) {
  const { scene, setScene, theme } = useTheme();
  const level = r.progress!.level;
  const earned = new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id));
  const [flash, setFlash] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [inspect, setInspect] = useState<ShopItem | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const purchasePending = useRef(false);
  async function purchaseItem(item: ShopItem) {
    if (purchasePending.current) return;
    purchasePending.current = true; setBuying(item.id);
    try { if (await r.purchase(item.id, item.name)) { setFlash(item.id); setTimeout(() => setFlash(null), 900); if (item.supply) void refreshMarket(); } }
    finally { purchasePending.current = false; setBuying(null); }
  }
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [filter, setFilter] = useState<"all" | "afford" | "owned">("all");

  const today = DateTime.now().toISODate()!;
  const { data: me } = useMe();
  const isGuide = !!me?.user?.isGuide;
  const myTier = isGuide ? (me?.user?.guideTier ?? "guide") : null;
  const { data: market, mutate: refreshMarket } = useSWR<Market>("/api/rewards/market", fetcher, { revalidateOnFocus: true, refreshInterval: 60_000 });
  const earlyHours = myTier ? TIERS[myTier as keyof typeof TIERS].early : 0;
  // A clock for drop countdowns, ticking every 30 seconds.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const open = (i: ShopItem) => availability(i, today, { earlyHours, guide: isGuide, now });
  const left = (i: ShopItem) => (i.supply ? (market?.supply[i.id] ?? i.supply) : null);
  const soldOut = (i: ShopItem) => !!i.supply && left(i) === 0 && !r.owns(i.id);
  const buyableNow = (i: ShopItem) => open(i).ok && !soldOut(i);
  const nextMonday = DateTime.fromISO(weekOf(today)).plus({ weeks: 1 });
  const canClaim = (item: ShopItem) => tierRank(myTier) >= tierRank(item.guideTier ?? "guide");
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
    { id: "theme", title: "Themes", hint: "A place to make your own", kinds: ["theme"] },
    { id: "title", title: "Titles", hint: "Shown under your name", kinds: ["title"] },
    { id: "freeze", title: "Extras", hint: "Streak freezes", kinds: ["freeze"] },
  ];
  sections.sort((a,b) => ["icon","frame","theme","effect","flame","glow","sound","title","freeze","perk","invite","gift","guide"].indexOf(a.id) - ["icon","frame","theme","effect","flame","glow","sound","title","freeze","perk","invite","gift","guide"].indexOf(b.id));
  const inSection = (i: ShopItem, sec: (typeof sections)[number]) =>
    sec.kinds.includes(i.kind) && (sec.only === "guide" ? !!i.guideOnly : sec.only === "invite" ? !!i.referral : sec.only === "gift" ? !!i.giftOnly && !i.referral : !i.guideOnly && !i.giftOnly && !i.drop);
  const passes = (i: ShopItem) =>
    (!RETIRED_SHOP_ITEMS.has(i.id) || r.owns(i.id)) &&
    (!RETIRED_SCENES.has(i.id.replace("scene-", "")) || r.owns(i.id)) &&
    `${i.name} ${i.desc} ${i.kind}`.toLowerCase().includes(query.toLowerCase()) &&
    (filter === "all" || (filter === "owned" ? (i.badge ? earned.has(i.badge) : r.owns(i.id)) : !r.owns(i.id) && buyableNow(i) && priceFor(i, today) <= r.balance && i.price > 0 && !i.guideOnly && !i.giftOnly && (!i.minLevel || i.minLevel <= level)));

  const shownSections = sections.filter(section => section.id !== "guide" || isGuide);
  // One item up top: the best thing you can afford right now, or the next
  // thing to save for. Same pick all day so it doesn't jump around.
  const buyable = SHOP.filter((i) => i.price > 0 && !i.drop && buyableNow(i) && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && i.kind !== "freeze" && i.kind !== "perk" && !r.owns(i.id) && !RETIRED_SHOP_ITEMS.has(i.id) && !RETIRED_SCENES.has(i.id.replace("scene-", "")) && (!i.minLevel || i.minLevel <= level));
  const affordable = buyable.filter((i) => priceFor(i, today) <= r.balance).sort((a, b) => priceFor(b, today) - priceFor(a, today));
  const dayIndex = Number(today.replace(/-/g, "")) % Math.max(1, Math.min(3, affordable.length));
  const featured: ShopItem | null = affordable[dayIndex] ?? [...buyable].sort((a, b) => priceFor(a, today) - priceFor(b, today))[0] ?? null;
  const featuredAffordable = !!featured && priceFor(featured, today) <= r.balance;
  const slotOf = (k: ShopItem["kind"]) => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;
  async function applyItem(item: ShopItem) {
    if (purchasePending.current) return;
    if (item.kind === "theme") {
      setScene(item.id.replace("scene-", "") as Parameters<typeof setScene>[0]);
      setInspect(null);
      return;
    }
    const slot = slotOf(item.kind);
    if (!slot) return;
    purchasePending.current = true;
    setApplying(item.id);
    try {
      if (await r.equip(slot, item.id)) setInspect((current) => current?.id === item.id ? null : current);
    } finally {
      purchasePending.current = false;
      setApplying(null);
    }
  }

  function preview(item: ShopItem) {
    if (item.kind === "icon") return <span className="block size-20"><IconTile id={item.id} /></span>;
    if (item.kind === "frame") return <RewardAvatar initials={initials} icon={r.equipped.icon} frame={item.id} className="size-16" />;
    if (item.kind === "effect") return <EffectPreview id={item.id} />;
    if (item.kind === "freeze") return <Crystal className="size-12" />;
    if (item.kind === "perk") return <span className="flex items-center gap-3"><Crystal className="size-12" /><span className="text-[13px] font-semibold text-foreground-muted">{item.id === "perk-weekly" ? "+1 every Monday" : item.id === "perk-vault" ? "+1 freeze slot" : "Hold 3 freezes"}</span></span>;
    if (item.kind === "flame") {
      const k = FLAME_SKINS[item.id];
      return <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-20 w-16" /></span>;
    }
    if (item.kind === "glow") return <span className="block h-full w-full rounded-[14px]" style={{ background: GLOWS[item.id], backgroundColor: "var(--surface)" }} />;
    if (item.kind === "sound") return <button onClick={() => playRewardSound(item.id)} aria-label="Play" className="grid size-12 place-items-center rounded-full bg-[var(--rar)] text-white shadow-md transition-transform active:scale-90"><Play className="size-5" weight="bold" /></button>;
    if (item.kind === "title") return <span className="rounded-full bg-overlay-hover-strong px-3 py-1 text-[13px] font-semibold text-foreground">{item.name}</span>;
    const id = item.id.replace("scene-", "");
    return <span className="block h-full w-full rounded-[14px] bg-cover bg-center" style={{ backgroundImage: `url(${sceneAsset(id, theme)})` }} />;
  }

  // One shop tile. On a shelf it has a fixed width and snaps as you swipe.
  const tile = (item: ShopItem, shelfClass?: string) => {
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
                <li
                  key={item.id}
                  className={cn("shop-tile flex flex-col gap-3 p-3", `rarity-${rarity}`, flash === item.id && "buy-flash", item.kind === "perk" && "col-span-2", shelfClass && (item.kind === "perk" ? "w-[320px] shrink-0 snap-start" : shelfClass))}
                  data-equipped={equipped || owned && item.kind === "perk" ? true : undefined}
                >
                  <div className={cn("shop-stage relative", (item.kind === "theme" || item.kind === "glow") && "!p-0 overflow-hidden", item.kind === "perk" && "perk-stage")}>
                    {item.kind !== "sound" && item.kind !== "effect" && <button type="button" onClick={() => setInspect(item)} aria-label={`Preview ${label}`} className="absolute inset-0 z-[1] rounded-[inherit]" style={{ position: "absolute" }} />}
                    {preview(item)}
                    {levelLocked && (
                      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2" style={{ position: "absolute" }}>
                        <span className="flex items-center gap-1 whitespace-nowrap rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-foreground-muted shadow-sm"><Lock className="size-3" weight="bold" /> Level {item.minLevel}</span>
                      </span>
                    )}
                    {equipped && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--rar)] text-white" style={{ position: "absolute" }}><Check className="size-3" weight="bold" /></span>}
                  </div>
                  <div className="px-1">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => setInspect(item)} className="min-w-0 break-words text-left text-[14px] font-semibold leading-snug tracking-[-0.01em] text-foreground hover:underline">{label}</button>
                      {owned ? <span className="shrink-0 text-[12px] font-semibold text-accent">{item.supply && market?.editions[item.id] ? `#${market.editions[item.id]}` : "Owned"}</span> : price > 0 && !item.guideOnly && !item.giftOnly && !item.referral ? <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold tabular-nums text-foreground"><Gem className="size-3.5" />{price.toLocaleString()}</span> : null}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold">
                      <span style={{ color: "var(--rar)" }}>{rarityLabel(item)}</span>
                      {item.supply ? <span className="text-foreground-muted">· {owned ? `#${market?.editions[item.id] ?? "?"} of ${item.supply}` : soldOut(item) ? "Sold out" : `${left(item)} of ${item.supply} left`}</span>
                        : rotates(item) && !owned ? <span className="text-foreground-muted">· {open(item).ok ? `Leaves ${nextMonday.toFormat("ccc")}` : "Not this week"}</span> : null}
                    </p>
                  </div>
                  <div className="mt-auto">
                    {buying === item.id ? <TileButton disabled label="Unlocking…" /> : !owned && item.price > 0 && !item.guideOnly && !item.giftOnly && (!open(item).ok || soldOut(item)) ? (
                      <TileButton disabled label={soldOut(item) ? "Sold out" : (open(item) as { reason: string }).reason} />
                    ) : item.guideOnly && !owned ? (
                      canClaim(item) ? <TileButton label="Claim free" onClick={() => { void purchaseItem(item); }} /> : <TileButton disabled label={isGuide ? "At Docket Guide" : "Guides only"} />
                    ) : item.referral && !owned ? (
                      <TileButton label={`Invite ${item.referral} friend${item.referral === 1 ? "" : "s"}`} onClick={() => router.push("/rewards?tab=invite")} />
                    ) : item.giftOnly && !owned ? (
                      <TileButton disabled label="Given by Docket" />
                    ) : item.kind === "perk" ? (
                      owned ? <TileButton on label="Active" disabled /> : levelLocked ? <TileButton disabled label={`Level ${item.minLevel}`} /> : <TileButton disabled={need > 0} label={need > 0 ? `Need ${need} more gems` : "Unlock"} onClick={() => { void purchaseItem(item); }} />
                    ) : item.kind === "title" && item.badge && !owned ? (
                      <TileButton disabled label="Earn the badge" />
                    ) : item.kind === "freeze" ? (
                      <TileButton disabled={freezeFull || r.balance < price} price={freezeFull ? undefined : price} label={freezeFull ? `${r.state!.freezes}/${r.maxFreezes} held` : "Buy"} onClick={() => { void purchaseItem(item); }} />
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
                      <TileButton disabled={need > 0} label={need > 0 ? `Need ${need} more gems` : "Unlock"} onClick={() => { void purchaseItem(item); }} />
                    )}
                  </div>
                </li>
              );
  };
  // Browsing (no search, filter or collection picked): App Store-style
  // shelves, ten items each with "See all". Otherwise a grid of just what
  // you asked for. Shelves also keep the first render light.
  const browsing = !query && filter === "all" && category === "all";
  const shelfOrder = (list: ShopItem[]) => {
    const rank = (i: ShopItem) => (i.badge ? earned.has(i.badge) : r.owns(i.id)) ? 3 : !buyableNow(i) ? 2 : priceFor(i, today) <= r.balance ? 0 : 1;
    return [...list].sort((a, b) => rank(a) - rank(b));
  };

  return (
    <>
      {/* Browse: search, a plain status switch, and every collection as a
          visible chip (a dropdown hid what the Shop even contains). */}
      <div className="reward-glass flex flex-col gap-2.5 rounded-[22px] p-2.5">
        <p className="px-2 pt-1 text-[13px] leading-relaxed text-foreground-muted"><span className="font-semibold text-foreground">Spend the gems you earn.</span> Tap anything to preview it, then unlock it. Everything you own is in My collection.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="glass-field flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-2 rounded-full px-3.5"><Search className="size-4 shrink-0 text-foreground-subtle" /><input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search the shop" aria-label="Search the shop" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" /></label>
          <div role="radiogroup" aria-label="Show" className="flex items-center rounded-full bg-overlay-hover p-1 text-[13px] font-semibold">
            {(["all", "afford", "owned"] as const).map((f) => (
              <button key={f} role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} className={cn("min-h-9 whitespace-nowrap rounded-full px-3.5", filter === f ? "glass-pill text-foreground" : "text-foreground-muted hover:text-foreground")}>
                {f === "all" ? "All" : f === "afford" ? "Can unlock now" : "Owned"}
              </button>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label="Jump to a collection" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {[{ id: "all", title: "Everything" }, ...shownSections].map(section => {
            const count = section.id === "all" ? null : SHOP.filter(i => inSection(i, section as (typeof sections)[number]) && passes(i)).length;
            if (count === 0 && category !== section.id) return null;
            const on = category === section.id;
            return <button key={section.id} role="radio" aria-checked={on} onClick={() => setCategory(section.id)} className={cn("flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold", on ? "bg-accent-soft text-accent" : "hover-surface text-foreground-muted hover:text-foreground")}>
              {section.title}{count !== null && <span className={cn("tabular-nums text-[12px] font-medium", on ? "text-accent/80" : "text-foreground-subtle")}>{count}</span>}
            </button>;
          })}
        </div>
      </div>

      {/* One way to move around: the collection chips above. The items get
          the full width. */}
      <div>
        <div className="flex min-w-0 flex-col gap-5">
      {!SHOP.some(i=>passes(i) && sections.some(sec=>(sec.id!=="guide" || isGuide) && inSection(i,sec))) && <div className="glass relative rounded-[22px] p-6 text-center"><p className="text-[15px] font-semibold">No items match yet</p><p className="mt-1 text-[13px] text-foreground-muted">Try another search or browse the full collection.</p><button onClick={()=>{setQuery("");setFilter("all");setCategory("all")}} className="mt-3 rounded-full bg-overlay-hover px-4 py-2 text-[13px] font-medium">Show all items</button></div>}

      {market?.drop && !query && filter === "all" && category === "all" && (() => {
        const d = market.drop;
        const items = SHOP.filter((i) => i.drop === d.id);
        const opensIn = dropStart(d) - earlyHours * 3_600_000 - now;
        return (
          <section className="drop-hero reward-glass relative overflow-hidden rounded-[26px] p-4 sm:p-5">
            <span aria-hidden className="drop-hero-glow pointer-events-none absolute inset-0" />
            <div className="relative mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#e11d48]">{d.open ? (d.early ? "Guide early access" : "Limited drop") : "Next drop"}</p>
                <h2 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">{d.name}</h2>
                <p className="text-[14px] text-foreground-muted">{d.tagline}. Numbered pieces, and everything leaves for good when it ends.</p>
              </div>
              <div className="rounded-[16px] bg-overlay-hover px-4 py-2 text-right">
                <p className="text-[12px] font-semibold text-foreground-muted">{d.open ? "Ends in" : "Opens in"}</p>
                <p className="text-[20px] font-bold tabular-nums tracking-tight text-foreground">{timeLeft(d.open ? dropEnd(d) - now : opensIn)}</p>
              </div>
            </div>
            {!d.open && earlyHours > 0 && <p className="relative mb-3 px-1 text-[13px] font-semibold text-foreground">As a Guide, it opens for you {earlyHours} hours before everyone else.</p>}
            {d.open && d.early && <p className="relative mb-3 px-1 text-[13px] font-semibold text-foreground">You&apos;re in early. Everyone else gets in in {timeLeft(dropStart(d) - now)}.</p>}
            <ul className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5">
              {items.map((item) => tile(item, "w-[176px] shrink-0 snap-start"))}
            </ul>
          </section>
        );
      })()}

      {market && !query && filter === "all" && category === "all" && (
        <section className="reward-glass grid gap-4 rounded-[26px] p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:p-5">
          <div className="flex flex-col justify-center gap-1 px-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Your collection score</p>
            <p className="text-[38px] font-bold leading-none tabular-nums tracking-[-0.035em] text-foreground">{market.me.score.toLocaleString()}</p>
            <p className="text-[13px] text-foreground-muted">{market.me.rank ? `#${market.me.rank} of ${market.me.of} collectors on Docket` : "Unlock something to get on the board"}</p>
            <p className="mt-2 flex flex-wrap gap-x-2 text-[12px] text-foreground-subtle">
              {(["rare", "epic", "legendary", "mythic"] as const).map((k) => <span key={k}><span style={{ color: RARITY[k].color }} className="font-semibold">{RARITY[k].label}</span> {RARITY[k].points}</span>)}
            </p>
          </div>
          <ol className="flex flex-col gap-1">
            {market.collectors.slice(0, 5).map((c, i) => (
              <li key={i} className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2", c.you ? "bg-accent-soft" : "bg-overlay-hover")}>
                <span className="w-5 text-center text-[13px] font-bold tabular-nums text-foreground-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{c.you ? "You" : c.name}</span>
                <span className="text-[12px] tabular-nums text-foreground-muted">{c.items} items</span>
                <span className="w-14 text-right text-[14px] font-bold tabular-nums text-foreground">{c.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {featured && !query && filter === "all" && (
        <section className={cn("reward-glass flex flex-col gap-4 overflow-hidden rounded-[26px] p-3 sm:flex-row sm:items-stretch sm:p-4")}>
          <button type="button" onClick={() => setInspect(featured)} aria-label={`Preview ${featured.name}`} className={cn("shop-stage shop-detail-stage relative min-h-[180px] shrink-0 overflow-hidden rounded-[20px] sm:w-[46%]", `rarity-${tileRarity(featured)}`, (featured.kind === "theme" || featured.kind === "glow") && "!p-0")}>
            {featured.kind === "theme" || featured.kind === "glow" ? preview(featured) : <span className="inline-block scale-[1.7]">{preview(featured)}</span>}
          </button>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 px-1 pb-1 sm:py-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">{featuredAffordable ? "Picked for you" : "Something to save for"}</p>
            <h2 className="break-words text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">{SCENES.find((x) => `scene-${x.id}` === featured.id)?.label ?? featured.name}</h2>
            <p className="text-[14px] leading-relaxed text-foreground-muted">{featured.desc}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div className="min-w-[160px]">
                {buying === featured.id ? <TileButton disabled label="Unlocking…" /> : <TileButton price={priceFor(featured, today)} disabled={r.balance < priceFor(featured, today)} label={r.balance < priceFor(featured, today) ? `${priceFor(featured, today) - r.balance} more gems` : "Unlock"} onClick={() => { void purchaseItem(featured); }} />}
              </div>
              <button type="button" onClick={() => setInspect(featured)} className="inline-flex min-h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">Preview</button>
            </div>
          </div>
        </section>
      )}

      {shownSections.filter((sec) => category === "all" || sec.id === category).map((sec) => {
        const matching = SHOP.filter((i) => inSection(i, sec) && passes(i));
        if (!matching.length) return null;
        const list = browsing ? shelfOrder(matching).slice(0, 10) : matching;
        return (
        <section key={sec.id} id={`shop-${sec.id}`} className="reward-section reward-glass scroll-mt-24 overflow-hidden rounded-[26px] p-3 sm:p-4">
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">{sec.title}</h2>
              <p className="mt-0.5 text-[13px] text-foreground-muted">{sec.hint}</p>
            </div>
            {browsing && matching.length > list.length ? (
              <button type="button" onClick={() => { setCategory(sec.id); document.querySelector("main")?.scrollTo({ top: 0 }); }} className="hover-surface -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">See all {matching.length}<ArrowRight className="size-3.5" /></button>
            ) : (
              <span className="shrink-0 text-[12px] font-medium tabular-nums text-foreground-subtle">{matching.length} item{matching.length === 1 ? "" : "s"}</span>
            )}
          </div>
          {browsing ? (
            <ul className="-mx-3 flex snap-x snap-mandatory scroll-px-3 gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:scroll-px-4 sm:px-4">
              {list.map((item) => tile(item, "w-[168px] shrink-0 snap-start"))}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {list.map((item) => tile(item))}
            </ul>
          )}
        </section>
        );
      })}

        </div>
      </div>

      <Dialog open={!!inspect} onOpenChange={(open)=>!open && setInspect(null)}>
        <DialogContent className="max-w-md">
          {inspect && <>
            <div className={cn("shop-detail-stage shop-stage mb-5 overflow-hidden rounded-[22px]", `rarity-${tileRarity(inspect)}`)}>{preview(inspect)}</div>
            <DialogTitle>{SCENES.find(s=>`scene-${s.id}`===inspect.id)?.label ?? inspect.name}</DialogTitle>
            <DialogDescription className="mt-2">{inspect.desc}</DialogDescription>
            <p className="mt-2 text-[12px] font-semibold" style={{ color: RARITY[inspect.rarity ?? "common"].color }}>{rarityLabel(inspect)}{inspect.supply ? ` · ${r.owns(inspect.id) ? `Yours is #${market?.editions[inspect.id] ?? "?"}` : `${left(inspect)} of ${inspect.supply} left`}, numbered` : ""}{inspect.drop ? " · Limited drop, gone for good when it ends" : rotates(inspect) ? " · Only in the shop some weeks" : ""}</p>
            {inspect.kind === "mystery" && (
              <ul className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                {Object.entries(MYSTERY_ODDS).map(([k, v]) => (
                  <li key={k} className="rounded-[12px] bg-overlay-hover px-1 py-2">
                    <span className="block text-[15px] font-semibold tabular-nums" style={{ color: RARITY[k as keyof typeof RARITY].color }}>{v}%</span>
                    <span className="block text-[11px] text-foreground-muted">{RARITY[k as keyof typeof RARITY].label}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[13px] text-foreground-muted">{inspect.kind==='icon' || inspect.kind==='frame' ? 'Appears on your profile across Docket.' : inspect.kind==='theme' ? 'Changes your workspace background. Includes light and dark versions.' : inspect.kind==='flame' ? 'Changes the streak flame everywhere you see it.' : inspect.kind==='effect' ? 'Plays when you finish an assignment or task. Tap the check above to try it.' : inspect.kind==='sound' ? 'Plays when you finish work. Tap play above to listen.' : inspect.kind==='glow' ? 'Adds a wash of colour to your Today greeting.' : 'Part of your personal Rewards collection.'}</p>
            <div className="mt-5 border-t border-border pt-4">
              {applying===inspect.id ? <TileButton disabled label="Applying…" /> : buying===inspect.id ? <TileButton disabled label="Unlocking…" /> : (inspect.badge ? earned.has(inspect.badge) : r.owns(inspect.id)) ? <TileButton label={inspect.kind==='theme' ? 'Use theme' : slotOf(inspect.kind) ? 'Equip' : 'Owned'} disabled={!slotOf(inspect.kind) && inspect.kind!=='theme'} onClick={()=>void applyItem(inspect)} /> : inspect.giftOnly || inspect.guideOnly || inspect.badge ? <TileButton disabled label={inspect.guideOnly?'For Docket Guides':inspect.badge?'Earn its badge to unlock':'Earn or receive this item'} /> : !open(inspect).ok || soldOut(inspect) ? <TileButton disabled label={soldOut(inspect) ? "Sold out" : (open(inspect) as { reason: string }).reason} /> : inspect.minLevel && level<inspect.minLevel ? <TileButton disabled label={`Unlocks at level ${inspect.minLevel}`} /> : <TileButton price={priceFor(inspect,today)} disabled={r.balance<priceFor(inspect,today)} label={r.balance<priceFor(inspect,today)?`${priceFor(inspect,today)-r.balance} more gems needed`:'Unlock'} onClick={()=>void purchaseItem(inspect)} />}
              <p className="mt-2 text-center text-[12px] text-foreground-subtle">Your balance: {r.balance.toLocaleString()} gems</p>
            </div>
          </>}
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
        "flex min-h-9 w-full flex-wrap items-center justify-center gap-1.5 rounded-full px-2 py-2 text-[12px] font-semibold leading-snug transition-[scale,filter,background-color] active:scale-[0.98] disabled:cursor-default",
        on ? "bg-[var(--rar)] text-white" : disabled ? "bg-overlay-hover text-foreground-muted" : "glass-tint text-accent-foreground hover:brightness-105"
      )}
    >
      <span>{label === "Buy" ? "Unlock" : label}</span>
      {price !== undefined && <Gem className="size-3.5 shrink-0" />}
      {price !== undefined ? <span className="tabular-nums">{price}</span> : null}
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
        className={cn("flex shrink-0 items-center gap-2.5 rounded-[16px] py-2 pl-2 pr-3.5 text-left transition-[background-color,box-shadow] duration-200", on ? "bg-accent-soft" : "bg-overlay-hover hover-surface-strong")}
      >
        {preview ?? <span className="rounded-full bg-surface px-2 py-1 text-[11px] font-semibold text-foreground">Aa</span>}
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
        <p className="text-[12px] font-semibold text-foreground-subtle">How you look on the league board</p>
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
                <button onClick={() => void r.equip(slot, null)} className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-foreground-muted hover-surface">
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
              <p className="text-[13px] text-foreground-muted">{empty.map((e) => e.title).join(", ")}</p>
            </div>
            <button onClick={goShop} className="h-9 shrink-0 rounded-full bg-accent px-4 text-[13px] font-semibold text-accent-foreground transition-transform active:scale-95">
              Go to the shop
            </button>
          </section>
        );
      })()}
    </div>
  );
}
