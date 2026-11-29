"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, Crown, Gift, Heart, Layers, Lock, Play, Search, Sparkles, Star, Zap } from "@/components/icons";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { Flame, Gem } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { AvatarStudio } from "@/components/rewards/avatar-studio";
import { CollectionsStrip, ShopHome } from "@/components/rewards/shop-home";
import { ClassCollections } from "@/components/rewards/class-collections";
import { DEFAULT_AVATAR } from "@/lib/rewards/avatar";
import { Collapse } from "@/components/motion/presence";
import { ArtFit, ItemArt, fillsStage, flameVars, nameStyle, rarityClass, rarityName } from "@/components/rewards/item-art";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { useTheme, SCENES } from "@/components/theme-provider";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLastDefined } from "@/lib/use-last-defined";
import { CALM_EASE } from "@/lib/motion";
import { TIERS, tierRank } from "@/lib/guide-tiers";
import { RETIRED_SCENES } from "@/lib/theme-scenes";
import {
  BANNERS,
  BUNDLE_LEVEL,
  BUNDLE_OFF,
  MYSTERY_ODDS,
  RARITIES,
  RARITY,
  RETIRED_SHOP_ITEMS,
  SETS,
  SHOP,
  SLOT_KIND,
  availability,
  bundlePrice,
  dealOfDay,
  dropEnd,
  dropStart,
  featuredSet,
  itemById,
  offersFor,
  priceFor,
  rarityOf,
  rotates,
  setById,
  setPieces,
  weekOf,
  type Rarity,
  type ShopItem,
  type Slot,
  currentDrop,
} from "@/lib/rewards/catalog";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;
import { perkFor } from "@/lib/rewards/pets";

export type Market = {
  drop: { id: string; name: string; tagline: string; starts: string; ends: string; open: boolean; early: boolean } | null;
  earlyHours: number;
  supply: Record<string, number>;
  editions: Record<string, number>;
  collectors: { name: string; score: number; items: number; you: boolean }[];
  me: { score: number; rank: number | null; of: number };
};

/** "3d 4h", "5h 12m", "8m". */
export function timeLeft(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`;
}

/** 16 kinds of things, shown as 5 groups that say where each one shows up. */
const KINDS: { id: string; label: string; hint: string; kinds: ShopItem["kind"][] }[] = [
  { id: "all", label: "Everything", hint: "", kinds: [] },
  { id: "avatar", label: "Avatar", hint: "Hair, hats, extras and backgrounds for your avatar. Some can only be earned.", kinds: ["avatar"] },
  { id: "profile", label: "Profile", hint: "How friends and your League see you: your icon and frame, a banner behind your row, your name's color, a title and your streak flame.", kinds: ["frame", "icon", "banner", "namestyle", "title", "flame"] },
  { id: "workspace", label: "Your Docket", hint: "What you see while you work: the light on your Today card, a scene behind everything, and what plays when you check something off.", kinds: ["glow", "theme", "effect", "sound"] },
  { id: "pet", label: "Companions", hint: "A companion grows as you finish work and pays a real gem perk while it's out with you.", kinds: ["pet"] },
  { id: "useful", label: "Power-ups", hint: "Streak freezes, perks and boosts. The only things here that do more than look nice.", kinds: ["freeze", "perk", "boost", "mystery"] },
];
/** What each kind is, in a line, for the section headers. */
const KIND_HINTS: Partial<Record<ShopItem["kind"], string>> = {
  frame: "A ring around your avatar",
  icon: "Shows when your avatar can't",
  banner: "Behind your row in the League",
  namestyle: "Your name, in color",
  title: "A line under your name",
  flame: "Your streak flame's color",
  glow: "Light across your Today card",
  theme: "The scene behind Docket",
  effect: "Plays when you check something off",
  sound: "Plays when you check something off",
  pet: "Out with you on Today",
};
const KIND_NAMES: Record<ShopItem["kind"], string> = { avatar: "Avatar", icon: "Icons", frame: "Frames", banner: "Banners", namestyle: "Name styles", title: "Titles", flame: "Streak flames", effect: "Effects", sound: "Sounds", theme: "Themes", glow: "Glows", pet: "Companions", freeze: "Freezes", perk: "Perks", boost: "Boosts", mystery: "Mystery box" };
const SORTS = { featured: "Featured", rarity: "Rarest first", low: "Price: low to high", high: "Price: high to low" } as const;

/** One clock for every countdown on the page. */
function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

export type ShopView = "featured" | "avatar" | "browse" | "sets" | "mine" | "profile" | "workspace" | "pet" | "useful";
export function Shop({ r, initials, name = "", go, view, mine }: { r: R; initials: string; name?: string; go?: (tab: string) => void; view: ShopView; mine?: React.ReactNode }) {
  const router = useRouter();
  const { scene, setScene, theme } = useTheme();
  const { data: me } = useMe();
  const userId = me?.user?.id ?? null;
  const isGuide = !!me?.user?.isGuide;
  const tier = isGuide ? (me?.user?.guideTier ?? "guide") : null;
  const earlyHours = tier ? TIERS[tier].early : 0;
  const { data: market, mutate: refreshMarket } = useSWR<Market>("/api/rewards/market", fetcher, { revalidateOnFocus: true, refreshInterval: 5 * 60_000 });
  const now = useNow();
  const today = DateTime.now().toISODate()!;
  const level = r.progress!.level;
  const earned = useMemo(() => new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id)), [r.progress]);

  const [inspect, setInspect] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // The gems explainer is open until you close it once.
  const [guide, setGuideState] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const setGuide = (v: boolean) => {
    setGuideState(v);
    try {
      if (!v) localStorage.setItem(GUIDE_KEY, "1");
    } catch {}
  };

  const owns = (i: ShopItem) => (i.kind === "title" && i.badge ? earned.has(i.badge) : r.owns(i.id));
  const open = (i: ShopItem) => availability(i, today, { earlyHours, guide: isGuide, now, userId });
  const left = (i: ShopItem) => (i.supply ? (market?.supply[i.id] ?? i.supply) : null);
  const soldOut = (i: ShopItem) => !!i.supply && left(i) === 0 && !owns(i);
  const price = (i: ShopItem) => priceFor(i, today, userId);
  const offers = userId ? offersFor(userId, today) : [];
  const nextMonday = DateTime.fromISO(weekOf(today)).plus({ weeks: 1 });
  const wish = r.wishlist;

  async function buy(item: ShopItem) {
    if (busy) return;
    setBusy(item.id);
    try {
      if (item.kind === "mystery") {
        const prize = await r.buy(item.id, item.name);
        if (prize) setInspect(itemById(prize) ?? null);
      } else if (await r.purchase(item.id, item.name)) {
        if (item.supply) void refreshMarket();
        if (wish.includes(item.id)) void r.setWishlist(wish.filter((x) => x !== item.id));
      }
    } finally {
      setBusy(null);
    }
  }
  function toggleWish(item: ShopItem) {
    void r.setWishlist(wish.includes(item.id) ? wish.filter((x) => x !== item.id) : [...wish, item.id].slice(-12));
  }
  const slotOf = (k: ShopItem["kind"]) => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;
  function wear(item: ShopItem) {
    if (item.kind === "avatar" && item.part) {
      const cur = { ...DEFAULT_AVATAR, ...(r.avatar ?? {}) };
      const on = cur[item.part] === item.id;
      const fallback = item.part === "hat" || item.part === "acc" ? null : DEFAULT_AVATAR[item.part];
      return void r.saveAvatar({ ...cur, [item.part]: on ? fallback : item.id }, r.avatar ? undefined : true);
    }
    if (item.kind === "theme") return setScene(item.id.replace("scene-", "") as Parameters<typeof setScene>[0]);
    const slot = slotOf(item.kind);
    if (slot) void r.equip(slot, r.equipped[slot] === item.id ? null : item.id);
  }
  const wearing = (i: ShopItem) => (i.kind === "avatar" ? !!i.part && r.avatar?.[i.part] === i.id : i.kind === "theme" ? scene === i.id.replace("scene-", "") : (() => { const s = slotOf(i.kind); return !!s && r.equipped[s] === i.id; })());

  // What the student can see in the shop at all.
  const listed = (i: ShopItem) =>
    (!RETIRED_SHOP_ITEMS.has(i.id) || owns(i)) &&
    (!RETIRED_SCENES.has(i.id.replace("scene-", "")) || owns(i)) &&
    (!i.giftOnly || owns(i) || !!i.referral) &&
    (!i.guideOnly || isGuide || owns(i)) &&
    (!i.pass || owns(i)) &&
    (!i.holiday || owns(i));

  const tileProps = { owns, open, left, soldOut, price, wearing, wish, editions: market?.editions ?? {}, nextMonday, initials, icon: r.equipped.icon, theme, onOpen: setInspect };

  return (
    <div className="flex flex-col gap-4">
      {view === "featured" && (
        <>
          <button type="button" onClick={() => go?.("browse")} className="glass-field flex h-12 w-full items-center gap-2.5 rounded-full px-4 text-left text-[15px] text-foreground-muted transition-colors hover:text-foreground">
            <Search className="size-[18px] shrink-0" />
            Search {SHOP.filter(listed).length} pieces
          </button>
          <Aisles r={r} listed={listed} owns={owns} initials={initials} go={(t) => go?.(t)} />
        </>
      )}
      {view === "featured" && (
        <ShopHome
          r={r}
          name={name}
          initials={initials}
          userId={userId}
          go={(t) => go?.(t)}
          onOpen={setInspect}
          rest={
            <>
              <Featured r={r} market={market} now={now} today={today} earlyHours={earlyHours} tile={tileProps} />
              <AnimatePresence initial={false}>{guide && <GemsGuide key="guide" onClose={() => setGuide(false)} />}</AnimatePresence>
            </>
          }
        />
      )}
      {view === "avatar" && <AvatarStudio r={r} name={name} />}
      {view === "avatar" && <CollectionsStrip r={r} go={(t) => go?.(t)} />}
      {view === "mine" && mine}
      {view === "useful" && <PowerUps r={r} tile={tileProps} now={now} busy={busy} level={level} onBuy={(i) => void buy(i)} />}
      {(view === "profile" || view === "workspace" || view === "pet") && <Category key={view} group={view} listed={listed} tile={tileProps} price={price} open={open} soldOut={soldOut} owns={owns} balance={r.balance} level={level} />}
      {view === "browse" && <Browse listed={listed} tile={tileProps} price={price} open={open} soldOut={soldOut} owns={owns} balance={r.balance} level={level} />}
      {view === "sets" && <ClassCollections r={r} onOpen={setInspect} />}
      {view === "sets" && (
        <SetsView
          r={r}
          market={market}
          owns={owns}
          tile={tileProps}
          today={today}
          level={level}
          onClaim={(item) => void buy(item)}
          busy={busy}
          onBundle={async (id, name) => {
            setBusy(`bundle-${id}`);
            try {
              await r.buyBundle(id, name);
            } finally {
              setBusy(null);
            }
          }}
        />
      )}

      <ItemSheet
        item={inspect}
        onClose={() => setInspect(null)}
        r={r}
        initials={initials}
        theme={theme}
        level={level}
        isGuide={isGuide}
        canClaimGuide={(i) => tierRank(tier) >= tierRank(i.guideTier ?? "guide")}
        owns={owns}
        open={open}
        left={left}
        soldOut={soldOut}
        price={price}
        offers={offers}
        today={today}
        wearing={wearing}
        wish={wish}
        editions={market?.editions ?? {}}
        busy={busy}
        onBuy={(i) => void buy(i)}
        onWear={wear}
        onWish={toggleWish}
        onInvite={() => router.push("/rewards?tab=invite")}
        onGift={async (i, to, who) => {
          setBusy(i.id);
          try {
            return await r.gift(i.id, to, i.name, who);
          } finally {
            setBusy(null);
          }
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------ Aisles */

/** Where to find things: every part of the shop as a card on its front
 * page, with a peek at what's inside and how much of it you own. */
const AISLES: { tab: string; group: string; title: string; line: string }[] = [
  { tab: "avatar", group: "avatar", title: "Avatar", line: "Hair, hats, outfits and backgrounds" },
  { tab: "profile", group: "profile", title: "Profile", line: "How friends and your League see you" },
  { tab: "workspace", group: "workspace", title: "Your Docket", line: "Scenes, glows and check-off effects" },
  { tab: "pet", group: "pet", title: "Companions", line: "A friend that grows and pays a perk" },
  { tab: "useful", group: "useful", title: "Power-ups", line: "Streak freezes and double gems" },
  { tab: "sets", group: "sets", title: "Collections", line: "Finish a set and its title is free" },
];
/** Two avatar pieces to dress the Avatar card's peek in. */
const AVATAR_PEEK = { hat: SHOP.find((i) => i.kind === "avatar" && i.part === "hat" && i.price > 0)?.id ?? null, acc: SHOP.find((i) => i.kind === "avatar" && i.part === "acc" && i.price > 0)?.id ?? null };
const RAR_RANK = (i: ShopItem) => (i.rarity ? RARITIES.indexOf(i.rarity) : 0);
function Aisles({ r, listed, owns, initials, go }: { r: R; listed: (i: ShopItem) => boolean; owns: (i: ShopItem) => boolean; initials: string; go: (tab: string) => void }) {
  const aisles = useMemo(() => {
    const sale = SHOP.filter(listed);
    return AISLES.map((a) => {
      const kinds = a.group === "sets" ? [] : KINDS.find((k) => k.id === a.group)?.kinds ?? [];
      const items = a.group === "sets" ? SETS.flatMap((x) => setPieces(x.id)) : sale.filter((i) => kinds.includes(i.kind));
      // A peek: the rarest piece of each kind (or one from each set), so a
      // card shows its range at a glance.
      const pool = [...items].filter((i) => i.price > 0 || a.group === "sets").sort((x, y) => RAR_RANK(y) - RAR_RANK(x) || y.price - x.price);
      const peek: ShopItem[] =
        a.group === "sets"
          ? SETS.slice(0, 3).map((x) => setPieces(x.id).find((i) => i.kind === "icon" || i.kind === "frame") ?? setPieces(x.id)[0]).filter((i): i is ShopItem => !!i)
          : [];
      for (const k of kinds) {
        const hit = pool.find((i) => i.kind === k && !peek.includes(i));
        if (hit && peek.length < 3) peek.push(hit);
      }
      for (const i of pool) if (peek.length < 3 && !peek.includes(i)) peek.push(i);
      return { ...a, peek: peek.slice(0, 3), have: items.filter(owns).length, total: items.length };
    });
  }, [listed, owns]);
  return (
    <section aria-label="Shop sections" className="grid grid-cols-2 gap-3 @min-[40rem]/rw:grid-cols-3">
      {aisles.map((a) => (
        <button key={a.tab} type="button" onClick={() => go(a.tab)} className="glass rw-card group flex flex-col overflow-hidden p-1.5 text-left">
          <span className="flex h-[76px] items-center justify-center gap-2 rounded-[20px] bg-[var(--lg-fill-platter)] px-2 sm:h-[92px] sm:gap-2.5">
            {a.group === "avatar"
              ? [null, "hat", "acc"].map((part, n) => (
                  <span key={n} className="relative size-12 shrink-0 overflow-hidden rounded-[14px] bg-[var(--lg-fill-well)] shadow-[inset_0_0_0_.5px_var(--lg-hairline)] transition-transform duration-500 [transition-timing-function:var(--m-spring)] group-hover:-translate-y-0.5 sm:size-[60px] sm:rounded-[16px]" style={{ transitionDelay: `${n * 30}ms` }}>
                    <AvatarArt config={part ? { ...(r.avatar ?? {}), [part]: AVATAR_PEEK[part as "hat" | "acc"] } : r.avatar} bust className="size-full" />
                  </span>
                ))
              : a.peek.map((i, n) => (
                  <span key={i.id} className={cn("relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[var(--lg-fill-well)] shadow-[inset_0_0_0_.5px_var(--lg-hairline)] transition-transform duration-500 [transition-timing-function:var(--m-spring)] group-hover:-translate-y-0.5 sm:size-[60px] sm:rounded-[16px]", rarityClass(i))} style={{ transitionDelay: `${n * 30}ms` }}>
                    <ArtFit still scale="0.5" item={i} size="md" initials={initials} icon={r.equipped.icon} />
                  </span>
                ))}
          </span>
          <span className="flex flex-col gap-0.5 px-2.5 pb-2 pt-2.5">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">{a.title}</span>
              {a.group !== "useful" && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{a.have}/{a.total}</span>}
            </span>
            <span className="line-clamp-2 text-[12px] leading-snug text-foreground-muted">{a.line}</span>
          </span>
        </button>
      ))}
    </section>
  );
}

const GUIDE_KEY = "docket-gems-guide-seen";

/** What gems are, how you get them and why you'd spend them, in three lines. */
function GemsGuide({ onClose }: { onClose: () => void }) {
  const steps = [
    { icon: Check, title: "Earn by finishing work", body: "Every assignment you check off pays gems, a little more when it's early. Streaks, buddy streaks and invites add more." },
    { icon: Sparkles, title: "Spend on your look", body: "Gems only change how Docket looks: your icon, banner and name that friends and your League see, plus your background and celebrations." },
    { icon: Zap, title: "Or keep your streak safe", body: "A streak freeze covers a school day you miss, so one sick day doesn't reset it." },
  ];
  return (
    <Collapse>
      <section className="glass rw-card @container relative p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.03em] text-foreground">How gems work</h2>
            <p className="text-[13px] text-foreground-muted">All of this is optional. Nothing in the shop changes your grades or League XP.</p>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded-full bg-overlay-hover px-3.5 py-1.5 text-[13px] font-semibold text-foreground hover:bg-overlay-hover-strong">Got it</button>
        </div>
        <ol className="mt-4 grid gap-2.5 @min-[46rem]:grid-cols-3">
          {steps.map((x, i) => (
            <li key={x.title} className="flex gap-3 rounded-[18px] bg-overlay-hover p-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-bold text-accent">{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-foreground">{x.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{x.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </Collapse>
  );
}

/* ------------------------------------------------------------- Tiles */

type TileCtx = {
  owns: (i: ShopItem) => boolean;
  open: (i: ShopItem) => { ok: true } | { ok: false; reason: string };
  left: (i: ShopItem) => number | null;
  soldOut: (i: ShopItem) => boolean;
  price: (i: ShopItem) => number;
  wearing: (i: ShopItem) => boolean;
  wish: string[];
  editions: Record<string, number>;
  nextMonday: DateTime;
  initials: string;
  icon: string | null;
  theme: "light" | "dark";
  onOpen: (i: ShopItem) => void;
};

function Tile({ item, ctx, className, big }: { item: ShopItem; ctx: TileCtx; className?: string; big?: boolean }) {
  const owned = ctx.owns(item);
  const p = ctx.price(item);
  const cut = !owned && p < item.price;
  const status = owned
    ? item.supply ? `#${ctx.editions[item.id] ?? "?"} of ${item.supply}` : ctx.wearing(item) ? "Wearing" : "Owned"
    : ctx.soldOut(item) ? "Sold out"
    : item.supply ? `${ctx.left(item)} of ${item.supply} left`
    : !ctx.open(item).ok ? (ctx.open(item) as { reason: string }).reason
    : rotates(item) ? `Leaves ${ctx.nextMonday.toFormat("ccc")}`
    : null;
  const label = item.kind === "theme" ? (SCENES.find((s) => `scene-${s.id}` === item.id)?.label ?? item.name) : item.name;
  return (
    <li className={cn("shop-card", rarityClass(item), className)}>
      <button type="button" onClick={() => ctx.onOpen(item)} className="flex h-full w-full flex-col text-left" aria-label={`${label}, ${rarityName(item)}`}>
        <span className={cn("shop-card-stage relative grid place-items-center overflow-hidden", big ? "h-44" : "h-32", fillsStage(item) && "p-0")}>
          <ItemArt still item={item} size={big ? "lg" : "md"} initials={ctx.initials} icon={ctx.icon} theme={ctx.theme} />
          {ctx.wish.includes(item.id) && !owned && <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-surface/90 text-rose-500 shadow-sm"><Heart className="size-3.5" weight="bold" /></span>}
          {cut && <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">-{Math.round((1 - p / item.price) * 100)}%</span>}
          {owned && ctx.wearing(item) && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-[var(--rar)] text-white"><Check className="size-3.5" weight="bold" /></span>}
        </span>
        <span className="flex flex-1 flex-col gap-0.5 px-3 pb-3 pt-2.5">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground">{label}</span>
            {!owned && item.price > 0 && !item.guideOnly && !item.giftOnly && (
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold tabular-nums text-foreground">
                <Gem className="size-3.5" />
                {p.toLocaleString()}
              </span>
            )}
          </span>
          <span className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5" style={{ color: "var(--rar)" }}>
              <span className="size-1.5 rounded-full bg-[var(--rar)]" />
              {rarityName(item)}
            </span>
            {status && <span className={cn("truncate", owned ? "text-accent" : "text-foreground-muted")}>{status}</span>}
          </span>
          {item.kind === "pet" && perkFor(item.id) && <span className="truncate text-[11px] font-semibold text-foreground-muted">Perk: {perkFor(item.id)!.name}</span>}
        </span>
      </button>
    </li>
  );
}

function Rail({ title, hint, action, onAction, children }: { title: string; hint?: React.ReactNode; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <section className="reward-glass overflow-hidden rounded-[26px] p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-foreground-muted">{hint}</p>}
        </div>
        {action && (
          <button type="button" onClick={onAction} className="hover-surface -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

const railList = "-mx-3 flex snap-x snap-mandatory scroll-px-3 gap-2.5 overflow-x-auto overscroll-x-contain px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:scroll-px-4 sm:px-4";

/* ---------------------------------------------------------- Featured */

function Featured({ r, market, now, today, earlyHours, tile }: {
  r: R;
  market: Market | undefined;
  now: number;
  today: string;
  earlyHours: number;
  tile: TileCtx;
}) {
  // Work out the drop on this device too, so the hero is there on the first
  // frame. Waiting for the market call made the whole page jump down.
  const local = currentDrop(now, earlyHours);
  const d = market?.drop ?? (local ? { ...local.drop, open: local.open, early: local.early } : null);
  const rotation = SHOP.filter((i) => rotates(i) && tile.open(i).ok && !tile.owns(i)).sort((a, b) => RARITIES.indexOf(b.rarity!) - RARITIES.indexOf(a.rarity!) || b.price - a.price);
  const wishItems = tile.wish.map(itemById).filter((i): i is ShopItem => !!i && !tile.owns(i));
  const weekEnds = DateTime.fromISO(weekOf(today)).plus({ weeks: 1 }).toMillis();

  return (
    <>
      {/* The drop */}
      {d && (
        <section className="glass rw-card reward-hero @container relative overflow-hidden p-5 sm:p-6" style={{ ["--hero" as string]: "#38bdf8" }}>
          <div className="relative grid gap-5 @min-[52rem]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] @min-[52rem]:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-bold text-foreground">
                <Sparkles className="size-3.5" weight="bold" />
                {d.open ? (d.early ? "Guide early access" : "Limited drop") : "Next drop"}
              </span>
              <h2 className="mt-3 text-[38px] font-bold leading-[0.95] tracking-[-0.04em] text-foreground sm:text-[52px]">{d.name}</h2>
              <p className="mt-2 max-w-[38ch] text-[15px] leading-snug text-foreground-muted">{d.tagline}. Only here for a short time, then it&apos;s gone for good.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-[14px] bg-overlay-hover px-3.5 py-2 text-foreground">
                  <span className="block text-[11px] font-semibold text-foreground-muted">{d.open ? "Ends in" : "Opens in"}</span>
                  <span className="block text-[20px] font-bold tabular-nums">{timeLeft(d.open ? dropEnd(d) - now : dropStart(d) - earlyHours * 3_600_000 - now)}</span>
                </span>
                {earlyHours > 0 && (
                  <span className="rounded-[14px] bg-overlay-hover px-3.5 py-2 text-foreground">
                    <span className="block text-[11px] font-semibold text-foreground-muted">Guide access</span>
                    <span className="block text-[20px] font-bold tabular-nums">{earlyHours}h early</span>
                  </span>
                )}
              </div>
            </div>
            <ul className={railList}>
              {SHOP.filter((i) => i.drop === d.id).map((i) => (
                <Tile key={i.id} item={i} ctx={tile} className="w-[190px] shrink-0 snap-start" />
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* This week's rotation */}
      {rotation.length > 0 && (
        <Rail title="New this week" hint={<span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" /> These change every Monday. They leave in {timeLeft(weekEnds - now)}.</span>}>
          <ul className={railList}>
            {rotation.slice(0, 14).map((i) => <Tile key={i.id} item={i} ctx={tile} className="w-[176px] shrink-0 snap-start" />)}
          </ul>
        </Rail>
      )}

      {/* Only once you've hearted something */}
      {wishItems.length > 0 && (
        <section className="reward-glass rounded-[26px] p-4 sm:p-5">
          <h2 className="flex items-center gap-1.5 text-[18px] font-bold tracking-[-0.02em] text-foreground"><Heart className="size-4" /> Saving for</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {wishItems.slice(0, 4).map((i) => {
              const p = tile.price(i);
              const pct = Math.min(1, r.balance / p);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => tile.onOpen(i)} className="w-full text-left">
                    <span className="flex items-center justify-between text-[13px] font-semibold text-foreground">
                      <span className="truncate">{i.name}</span>
                      <span className="tabular-nums text-foreground-muted">{pct >= 1 ? "Ready" : `${(p - r.balance).toLocaleString()} to go`}</span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                      <motion.span className={cn("origin-left block h-full rounded-full", pct >= 1 ? "bg-success" : "bg-accent")} initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, pct) }} transition={{ duration: 0.6, ease: CALM_EASE }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

/** Power-ups as Duolingo shop rows: art, what it does, a chunky price button. */
const POWER_UPS: { title: string; ids: string[] }[] = [
  { title: "Streak savers", ids: ["freeze", "freeze-3", "perk-stash", "perk-vault", "perk-weekly"] },
  { title: "Boosts", ids: ["boost-hour", "boost-rush", "boost-marathon", "mystery"] },
];
function PowerUps({ r, tile, now, busy, level, onBuy }: { r: R; tile: TileCtx; now: number; busy: string | null; level: number; onBuy: (i: ShopItem) => void }) {
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  const freezes = r.state!.freezes;
  return (
    <>
      {POWER_UPS.map((group) => (
        <section key={group.title} className="glass rw-card p-4 sm:p-5">
          <h2 className="mb-1 text-[17px] font-semibold tracking-[-0.02em] text-foreground">{group.title}</h2>
          <ul className="flex flex-col">
            {group.ids.map((id, n) => {
              const i = itemById(id);
              if (!i) return null;
              const p = tile.price(i);
              const owned = i.kind === "perk" && tile.owns(i);
              const full = i.kind === "freeze" && freezes + (i.qty ?? 1) > r.maxFreezes;
              const locked = (i.minLevel ?? 0) > level;
              const on = i.id === "boost-rush" && !!active;
              const why = owned ? "Owned" : on ? `On, ${timeLeft(Date.parse(active!.end) - now)} left` : locked ? `Level ${i.minLevel}` : full ? `${freezes}/${r.maxFreezes} held` : null;
              return (
                <li key={id} className={cn("flex items-center gap-4 py-4", n > 0 && "border-t border-[var(--hairline)]")}>
                  <button type="button" onClick={() => tile.onOpen(i)} className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-overlay-hover sm:size-16 sm:rounded-[16px]" aria-label={`About ${i.name}`}>
                    <ItemArt item={i} size="sm" />
                  </button>
                  <button type="button" onClick={() => tile.onOpen(i)} className="min-w-0 flex-1 text-left">
                    <span className="block text-[15px] font-semibold text-foreground">{i.name}</span>
                    <span className="block text-[14px] leading-snug text-foreground-muted">{i.kind === "freeze" ? `${i.desc}. You have ${freezes} of ${r.maxFreezes}.` : i.desc}</span>
                  </button>
                  {why ? (
                    <span className="rw-btn rw-btn-muted shrink-0 px-3.5 text-[14px] sm:min-w-[132px]" aria-disabled>{locked && !owned && <Lock className="size-4" />}{why}</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === i.id || p > r.balance}
                      onClick={() => (i.kind === "mystery" ? tile.onOpen(i) : onBuy(i))}
                      className="rw-btn shrink-0 px-3.5 text-[14px] sm:min-w-[132px]"
                    >
                      <span className="max-sm:hidden">Get for</span> <Gem className="size-4" /> <span className="tabular-nums">{p.toLocaleString()}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Collectors({ market, limit = 5 }: { market: Market; limit?: number }) {
  return (
    <section className="reward-glass grid gap-4 rounded-[26px] p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:p-5">
      <div className="flex flex-col justify-center gap-1 px-1">
        <p className="flex items-center gap-1.5 text-[12px] font-bold text-foreground-muted"><Crown className="size-3.5" /> Collection score</p>
        <p className="text-[42px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{market.me.score.toLocaleString()}</p>
        <p className="text-[13px] text-foreground-muted">{market.me.rank ? `#${market.me.rank} of ${market.me.of} collectors on Docket` : "Unlock something to get on the board"}</p>
        <p className="mt-2 flex flex-wrap gap-x-2.5 text-[12px] text-foreground-muted">
          {(["common", "rare", "epic", "legendary", "mythic"] as const).map((k) => (
            <span key={k}><span style={{ color: RARITY[k].color }} className="font-semibold">{RARITY[k].label}</span> {RARITY[k].points}</span>
          ))}
        </p>
      </div>
      <ol className="flex flex-col gap-1">
        {market.collectors.slice(0, limit).map((c, i) => (
          <li key={i} className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2", c.you ? "bg-accent-soft" : "bg-overlay-hover")}>
            <span className={cn("grid size-6 place-items-center rounded-full text-[12px] font-bold tabular-nums", i === 0 ? "bg-amber-400 text-black" : i === 1 ? "bg-slate-300 text-black" : i === 2 ? "bg-amber-700 text-white" : "text-foreground-muted")}>{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{c.you ? "You" : c.name}</span>
            <span className="text-[12px] tabular-nums text-foreground-muted">{c.items} {c.items === 1 ? "piece" : "pieces"}</span>
            <span className="w-14 text-right text-[14px] font-bold tabular-nums text-foreground">{c.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------- Category */

const SHELF = 12;
/**
 * One shop category: a line on what it's for, one filter, then a shelf per
 * kind of piece. Each shelf starts with what you can get next (cheapest
 * first, the way you'd actually save up) and shows twelve until you ask for
 * the rest, so a category never turns into a wall of 150 tiles.
 */
function Category({ group, listed, tile, price, open, soldOut, owns, balance, level }: { group: string; listed: (i: ShopItem) => boolean; tile: TileCtx; price: (i: ShopItem) => number; open: TileCtx["open"]; soldOut: TileCtx["soldOut"]; owns: TileCtx["owns"]; balance: number; level: number }) {
  const g = KINDS.find((k) => k.id === group)!;
  const [show, setShow] = useState<"all" | "afford" | "owned">("all");
  const [more, setMore] = useState<Set<string>>(new Set());
  const buyable = (i: ShopItem) => !owns(i) && open(i).ok && !soldOut(i) && i.price > 0 && !i.giftOnly && !i.guideOnly && (i.minLevel ?? 0) <= level;
  const order = (i: ShopItem) => (owns(i) ? 3 : buyable(i) ? 0 : i.giftOnly || i.guideOnly || soldOut(i) || !open(i).ok ? 2 : 1);
  const shelves = g.kinds.map((kind) => {
    const all = SHOP.filter(listed).filter((i) => i.kind === kind);
    const items = all
      .filter((i) => (show === "owned" ? owns(i) : show === "afford" ? buyable(i) && price(i) <= balance : true))
      .sort((a, b) => order(a) - order(b) || price(a) - price(b));
    return { kind, all, items };
  });
  const empty = shelves.every((sh) => !sh.items.length);
  return (
    <>
      <div className="glass rw-notice flex flex-wrap items-center justify-between gap-3 py-2.5 pl-4 pr-2.5">
        <p className="min-w-0 max-w-[60ch] flex-1 basis-64 text-[14px] leading-snug text-foreground-muted">{g.hint}</p>
        <SlidingSegment size="sm" value={show} onChange={setShow} options={[{ value: "all", label: "All" }, { value: "afford", label: "Can buy" }, { value: "owned", label: "Owned" }]} />
      </div>
      {empty && (
        <div className="glass rw-card p-8 text-center">
          <p className="text-[15px] font-semibold text-foreground">{show === "owned" ? "Nothing here yet" : "Nothing you can buy right now"}</p>
          <p className="mt-1 text-[13px] text-foreground-muted">{show === "owned" ? "Pieces you get show up here." : "Finish a few things to earn more gems."}</p>
          <button onClick={() => setShow("all")} className="rw-btn rw-btn-ghost mt-4 h-10 text-[14px]">Show everything</button>
        </div>
      )}
      {shelves.map(({ kind, all, items }) => {
        if (!items.length) return null;
        const open = more.has(kind);
        const shown = open ? items : items.slice(0, SHELF);
        const have = all.filter(owns).length;
        return (
          <section key={kind} className="glass rw-card p-3 sm:p-4" aria-labelledby={`shelf-${kind}`}>
            <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 id={`shelf-${kind}`} className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">{KIND_NAMES[kind]}</h2>
                {KIND_HINTS[kind] && <p className="text-[13px] text-foreground-muted">{KIND_HINTS[kind]}</p>}
              </div>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">{have} of {all.length} owned</span>
            </div>
            <ul className="grid grid-cols-2 gap-2.5 @min-[30rem]/rw:grid-cols-3 @min-[46rem]/rw:grid-cols-4 @min-[56rem]/rw:grid-cols-6">
              {shown.map((i) => <Tile key={i.id} item={i} ctx={tile} />)}
            </ul>
            {items.length > SHELF && (
              <button type="button" onClick={() => setMore((m) => { const n = new Set(m); if (open) n.delete(kind); else n.add(kind); return n; })} className="hover-surface mx-auto mt-3 flex h-10 items-center gap-1 rounded-full px-4 text-[14px] font-semibold text-accent">
                {open ? "Show fewer" : `Show all ${items.length}`}
              </button>
            )}
          </section>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------ Browse */

/** A shop category page (`group`), or everything with category chips. */
function Browse({ group = undefined, listed, tile, price, open, soldOut, owns, balance, level }: { group?: string; listed: (i: ShopItem) => boolean; tile: TileCtx; price: (i: ShopItem) => number; open: TileCtx["open"]; soldOut: TileCtx["soldOut"]; owns: TileCtx["owns"]; balance: number; level: number }) {
  const [picked, setKind] = useState("all");
  const kind = group ?? picked;
  const [sort, setSort] = useState<keyof typeof SORTS>("featured");
  const [show, setShow] = useState<"all" | "afford" | "owned" | "missing">("all");
  const [q, setQ] = useState("");
  const [one, setOne] = useState<ShopItem["kind"] | null>(null);
  const kinds = one ? [one] : KINDS.find((k) => k.id === kind)!.kinds;
  const rank = (i: ShopItem) => (i.rarity ? RARITIES.indexOf(i.rarity) : rarityOf(i) === "guide" ? 2 : rarityOf(i) === "gift" ? 3 : 0);
  const items = SHOP.filter(listed)
    .filter((i) => !kinds.length || kinds.includes(i.kind))
    .filter((i) => `${i.name} ${i.desc} ${i.kind}`.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((i) => (show === "owned" ? owns(i) : show === "missing" ? !owns(i) : show === "afford" ? !owns(i) && open(i).ok && !soldOut(i) && i.price > 0 && price(i) <= balance && (i.minLevel ?? 0) <= level : true))
    .sort((a, b) =>
      sort === "rarity" ? rank(b) - rank(a) || b.price - a.price
      : sort === "low" ? price(a) - price(b)
      : sort === "high" ? price(b) - price(a)
      : Number(owns(a)) - Number(owns(b)) || Number(!open(a).ok) - Number(!open(b).ok) || rank(b) - rank(a),
    );
  const total = SHOP.filter(listed).filter((i) => !kinds.length || kinds.includes(i.kind));
  const have = total.filter(owns).length;
  return (
    <>
      <div className="reward-glass flex flex-col gap-2.5 rounded-[22px] p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="glass-field flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-2 rounded-full px-3.5">
            <Search className="size-4 shrink-0 text-foreground-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder={`Search ${SHOP.filter(listed).length} pieces`} aria-label="Search the shop" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none sm:text-[14px]" />
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} aria-label="Sort" className="glass-field min-h-11 rounded-full px-3.5 text-[14px] font-semibold text-foreground">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <SlidingSegment value={show} onChange={setShow} className="max-sm:w-full" fill={false} options={[{ value: "all", label: "All" }, { value: "afford", label: "Can buy" }, { value: "missing", label: "New to me" }, { value: "owned", label: "Owned" }]} />
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {group
            ? [null, ...KINDS.find((k) => k.id === group)!.kinds].map((k) => (
                <button key={k ?? "all"} onClick={() => setOne(k)} aria-pressed={one === k} className={cn("flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold", one === k ? "bg-accent-soft text-accent" : "hover-surface text-foreground-muted hover:text-foreground")}>{k ? KIND_NAMES[k] : "All"}</button>
              ))
            : KINDS.map((k) => (
                <button key={k.id} onClick={() => setKind(k.id)} aria-pressed={kind === k.id} className={cn("flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold", kind === k.id ? "bg-accent-soft text-accent" : "hover-surface text-foreground-muted hover:text-foreground")}>{k.label}</button>
              ))}
        </div>
        {KINDS.find((k) => k.id === kind)!.hint && <p className="px-2 pb-0.5 text-[13px] leading-snug text-foreground-muted">{KINDS.find((k) => k.id === kind)!.hint}</p>}
        <p className="px-2 pb-0.5 text-[13px] text-foreground-muted">
          <span className="font-semibold tabular-nums text-foreground">{items.length}</span> shown · you own <span className="font-semibold tabular-nums text-foreground">{have}</span> of {total.length}
        </p>
      </div>
      {items.length === 0 ? (
        <div className="reward-glass rounded-[22px] p-8 text-center">
          <p className="text-[15px] font-semibold text-foreground">Nothing matches</p>
          <button onClick={() => { setQ(""); setKind("all"); setShow("all"); }} className="mt-3 rounded-full bg-overlay-hover px-4 py-2 text-[13px] font-semibold">Clear filters</button>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
          {items.map((i) => <Tile key={i.id} item={i} ctx={tile} />)}
        </ul>
      )}
    </>
  );
}

/* -------------------------------------------------------------- Sets */

function SetsView({ r, market, owns, tile, today, level, onClaim, busy, onBundle }: { r: R; market: Market | undefined; owns: TileCtx["owns"]; tile: TileCtx; today: string; level: number; onClaim: (i: ShopItem) => void; busy: string | null; onBundle: (id: string, name: string) => Promise<void> }) {
  const featured = featuredSet(today);
  const set = featured;
  const bundle = bundlePrice(set.id, r.state!.unlocked);
  return (
    <>
      {/* This week's bundle */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[26px] p-4 sm:p-5" style={{ ["--hero" as string]: set.color }}>
        <p className="text-[12px] font-semibold" style={{ color: `color-mix(in srgb, ${set.color} 65%, var(--foreground))` }}>This week&apos;s bundle · {Math.round(BUNDLE_OFF * 100)}% off</p>
        <h2 className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.03em]">{set.name}</h2>
        <p className="text-[14px] text-foreground-muted">{set.tagline}. Own every piece and the <b>{itemById(set.reward)?.name}</b> title is free.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {bundle.pieces.length === 0 ? (
            <span className="rounded-full bg-overlay-hover-strong px-4 py-2 text-[14px] font-semibold">You own the whole set</span>
          ) : level < BUNDLE_LEVEL ? (
            <span className="rounded-full bg-overlay-hover px-4 py-2 text-[13px] font-semibold">Bundles open at level {BUNDLE_LEVEL}</span>
          ) : (
            <button
              type="button"
              disabled={busy !== null || r.balance < bundle.price}
              onClick={() => void onBundle(set.id, set.name)}
              className="flex min-h-11 items-center gap-2 rounded-full glass-tint px-5 text-[14px] font-semibold text-accent-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {r.balance < bundle.price ? `${(bundle.price - r.balance).toLocaleString()} more gems` : `Get ${bundle.pieces.length === setPieces(set.id).length ? "the set" : `the last ${bundle.pieces.length}`}`}
              <span className="flex items-center gap-1 tabular-nums"><Gem className="size-4" />{bundle.price.toLocaleString()}</span>
            </button>
          )}
          {bundle.pieces.length > 0 && <span className="text-[13px] tabular-nums text-foreground-muted line-through">{bundle.full.toLocaleString()}</span>}
        </div>
      </section>
      <div className="reward-glass rounded-[22px] p-4">
        <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em] text-foreground"><Layers className="size-5" /> Sets</h2>
        <p className="mt-1 text-[14px] leading-snug text-foreground-muted">Each set is a look across every slot. Finish one and its title is yours, free, worth {RARITY.legendary.points} collection points. One set each week sells as a bundle at {Math.round(BUNDLE_OFF * 100)}% off{level < BUNDLE_LEVEL ? ` from level ${BUNDLE_LEVEL}` : ""}.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {SETS.map((s) => {
          const pieces = setPieces(s.id);
          const have = pieces.filter(owns).length;
          const reward = itemById(s.reward)!;
          const done = have === pieces.length;
          return (
            <section key={s.id} className="reward-glass overflow-hidden rounded-[26px]">
              <div className="reward-hero relative px-5 pb-4 pt-5" style={{ ["--hero" as string]: s.color }}>
                {featured.id === s.id && <span className="absolute right-4 top-4 rounded-full bg-overlay-hover-strong px-2.5 py-1 text-[11px] font-bold">This week&apos;s bundle</span>}
                <h3 className="text-[22px] font-bold tracking-[-0.03em]">{s.name}</h3>
                <p className="text-[13px] text-foreground-muted">{s.tagline}</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <span className="block h-full rounded-full" style={{ background: s.color, width: `${(have / pieces.length) * 100}%` }} />
                  </span>
                  <span className="text-[13px] font-bold tabular-nums">{have}/{pieces.length}</span>
                </div>
              </div>
              <ul className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4">
                {pieces.map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => tile.onOpen(i)} className={cn("shop-card flex w-full flex-col", rarityClass(i), !owns(i) && "opacity-70 saturate-[0.7]")}>
                      <span className={cn("shop-card-stage relative grid h-16 place-items-center overflow-hidden", fillsStage(i) && "p-0")}>
                        {i.kind === "title" ? <span className="px-1 text-center text-[10px] font-bold leading-tight text-foreground">{i.name}</span> : <ArtFit still scale="0.75" item={i} size="md" initials={tile.initials} icon={tile.icon} />}
                        {owns(i) && <Check className="absolute right-1 top-1 size-3.5 text-[var(--rar)]" weight="bold" />}
                      </span>
                      <span className="truncate px-1.5 py-1 text-[11px] font-semibold text-foreground">{i.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-3 border-t border-border px-4 py-3">
                <Star className="size-4 shrink-0 text-amber-500" weight="bold" />
                <span className="min-w-0 flex-1 text-[13px] text-foreground">
                  Set title: <b>{reward.name}</b>
                </span>
                {owns(reward) ? (
                  <span className="rounded-full bg-success-soft px-3 py-1 text-[12px] font-semibold text-success">Yours</span>
                ) : (
                  <button type="button" disabled={!done || busy !== null} onClick={() => onClaim(reward)} className={cn("rounded-full px-3.5 py-1.5 text-[12px] font-bold", done ? "glass-tint text-accent-foreground" : "bg-overlay-hover text-foreground-muted")}>
                    {done ? "Claim it" : `${pieces.length - have} to go`}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {market && <Collectors market={market} />}
    </>
  );
}

/* --------------------------------------------------------- Item sheet */

function ItemSheet(props: {
  item: ShopItem | null;
  onClose: () => void;
  r: R;
  initials: string;
  theme: "light" | "dark";
  level: number;
  isGuide: boolean;
  canClaimGuide: (i: ShopItem) => boolean;
  owns: TileCtx["owns"];
  open: TileCtx["open"];
  left: TileCtx["left"];
  soldOut: TileCtx["soldOut"];
  price: TileCtx["price"];
  offers: { id: string; off: number; price: number }[];
  today: string;
  wearing: TileCtx["wearing"];
  wish: string[];
  editions: Record<string, number>;
  busy: string | null;
  onBuy: (i: ShopItem) => void;
  onWear: (i: ShopItem) => void;
  onWish: (i: ShopItem) => void;
  onInvite: () => void;
  onGift: (i: ShopItem, to: string, who: string) => Promise<boolean>;
}) {
  const { item, r, initials, theme, level } = props;
  const i = useLastDefined(item);
  // Effects play on their own when you open one, once the sheet has
  // settled, so you see what you'd get without hunting for a button.
  const stage = useRef<HTMLDivElement>(null);
  const preview = (it: ShopItem) => {
    if (it.kind === "sound") return playRewardSound(it.id);
    const box = stage.current?.getBoundingClientRect();
    if (box) playFx(it.id, box.left + box.width / 2, box.top + box.height / 2);
  };
  useEffect(() => {
    if (item?.kind !== "effect") return;
    const t = setTimeout(() => {
      const box = stage.current?.getBoundingClientRect();
      if (box) playFx(item.id, box.left + box.width / 2, box.top + box.height / 2);
    }, 380);
    return () => clearTimeout(t);
  }, [item]);
  if (!i) return <Dialog open={false} onOpenChange={() => props.onClose()}><DialogContent className="hidden" /></Dialog>;

  const owned = props.owns(i);
  const p = props.price(i);
  const av = props.open(i);
  const set = setById(i.set ?? i.setReward);
  const offer = props.offers.find((o) => o.id === i.id);
  const deal = dealOfDay(props.today);
  const levelLocked = !!i.minLevel && level < i.minLevel;
  const freezeFull = i.kind === "freeze" && r.state!.freezes >= r.maxFreezes;
  const eq = r.equipped;
  const label = i.kind === "theme" ? (SCENES.find((s) => `scene-${s.id}` === i.id)?.label ?? i.name) : i.name;

  let action: React.ReactNode;
  const btn = "flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold transition-transform active:scale-[0.99] disabled:opacity-60";
  if (props.busy === i.id) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled>Unlocking</button>;
  else if (owned && i.kind !== "freeze") {
    const canWear = i.kind === "theme" || i.kind === "avatar" || (Object.values(SLOT_KIND) as string[]).includes(i.kind);
    const on = props.wearing(i);
    // Putting something on gets a little celebration: the art pops and confetti bursts from it.
    const putOn = () => {
      props.onWear(i);
      const el = stage.current;
      if (!el) return;
      el.animate([{ transform: "scale(1)" }, { transform: "scale(1.045)" }, { transform: "scale(1)" }], { duration: 480, easing: "cubic-bezier(.2,1.4,.4,1)" });
      const box = el.getBoundingClientRect();
      playFx("fx-confetti", box.left + box.width / 2, box.top + box.height / 2);
    };
    action = !canWear ? (
      <button className={cn(btn, "bg-success-soft text-success")} disabled><Check className="size-4" weight="bold" /> Active</button>
    ) : on ? (
      <div className="flex gap-2">
        <span className={cn(btn, "flex-1 bg-success-soft text-success")} role="status"><Check className="size-4" weight="bold" /> {i.kind === "theme" ? "In use" : "Wearing"}</span>
        {i.kind !== "theme" && <button type="button" className={cn(btn, "w-auto bg-overlay-hover px-6 text-foreground hover:bg-overlay-hover-strong")} onClick={() => props.onWear(i)}>Take off</button>}
      </div>
    ) : (
      <button className={cn(btn, "glass-tint text-accent-foreground")} onClick={putOn}>{i.kind === "theme" ? "Use this theme" : "Wear it"}</button>
    );
  } else if (i.kind === "avatar" && i.price <= 0) {
    const have = i.subject ? r.earn.subjects[i.subject] : null;
    action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled><Lock className="size-4" /> {have !== null ? `${have} of ${i.count} finished` : i.giftOnly ? i.desc : "Earn its award to unlock"}</button>;
  } else if (i.setReward) {
    const missing = setPieces(i.setReward).filter((x) => !props.owns(x)).length;
    action = <button className={cn(btn, missing ? "bg-overlay-hover text-foreground-muted" : "glass-tint text-accent-foreground")} disabled={!!missing} onClick={() => props.onBuy(i)}>{missing ? `Own the whole set first. ${missing} to go` : "Claim it free"}</button>;
  } else if (i.guideOnly) action = props.canClaimGuide(i) ? <button className={cn(btn, "glass-tint text-accent-foreground")} onClick={() => props.onBuy(i)}>Claim free</button> : <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled><Lock className="size-4" /> {props.isGuide ? "At a higher Guide tier" : "For Docket Guides"}</button>;
  else if (i.referral) action = <button className={cn(btn, "glass-tint text-accent-foreground")} onClick={props.onInvite}><Gift className="size-4" /> Invite {i.referral} friend{i.referral === 1 ? "" : "s"}</button>;
  else if (i.giftOnly || i.badge) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled>{i.badge ? "Earn its award to unlock" : "Given by Docket"}</button>;
  else if (props.soldOut(i)) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled>Sold out</button>;
  else if (!av.ok) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled><Clock className="size-4" /> {(av as { reason: string }).reason}</button>;
  else if (levelLocked) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled><Lock className="size-4" /> Unlocks at level {i.minLevel}</button>;
  else if (freezeFull) action = <button className={cn(btn, "bg-overlay-hover text-foreground-muted")} disabled>{r.state!.freezes}/{r.maxFreezes} freezes held</button>;
  else action = (
    <button className={cn(btn, r.balance >= p ? "glass-tint text-accent-foreground" : "bg-overlay-hover text-foreground-muted")} disabled={r.balance < p || props.busy !== null} onClick={() => props.onBuy(i)}>
      {r.balance >= p ? (i.kind === "mystery" ? "Open a box" : i.kind === "pet" ? "Adopt" : i.kind === "boost" ? "Start it now" : "Unlock") : `${(p - r.balance).toLocaleString()} more gems`}
      <span className="flex items-center gap-1 tabular-nums"><Gem className="size-4" />{p.toLocaleString()}</span>
    </button>
  );

  const showsOnYou = ["icon", "frame", "title", "flame", "banner", "namestyle"].includes(i.kind);
  const giftable = i.price > 0 && !i.drop && !i.supply && !i.pass && !i.guideOnly && !i.giftOnly && !i.referral && !i.badge && !["freeze", "perk", "mystery", "boost"].includes(i.kind) && av.ok;
  return (
    <Dialog open={!!item} onOpenChange={(v) => !v && props.onClose()}>
      <DialogContent className="max-w-lg overflow-hidden p-0">
        <div ref={stage} className={cn("shop-sheet-stage relative grid h-64 place-items-center overflow-hidden", rarityClass(i), fillsStage(i) && "p-0")}>
          {i.kind === "avatar" ? (
            <span className="block size-52 overflow-hidden rounded-[32px] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.55)]"><AvatarArt config={{ ...(r.avatar ?? {}), [i.part ?? "hat"]: i.id }} className="size-full" /></span>
          ) : (
            <ItemArt still={i.kind === "effect" || i.kind === "sound"} item={i} size="lg" initials={initials} icon={eq.icon} theme={theme} />
          )}
          {(i.kind === "effect" || i.kind === "sound") && (
            <button type="button" onClick={() => preview(i)} className="absolute bottom-4 left-1/2 flex h-10 -translate-x-1/2 items-center gap-2 rounded-full bg-surface/90 px-4 text-[14px] font-semibold text-foreground shadow-md">
              <Play className="size-4" weight="bold" /> {i.kind === "effect" ? "Play it again" : "Play the sound"}
            </button>
          )}
          {i.supply && owned && <span className="absolute left-4 top-4 rounded-full bg-foreground px-3 py-1 text-[13px] font-semibold text-background">#{props.editions[i.id] ?? "?"} of {i.supply}</span>}
          {!owned && i.price > 0 && !i.giftOnly && !i.guideOnly && (
            <button type="button" onClick={() => props.onWish(i)} aria-pressed={props.wish.includes(i.id)} aria-label={props.wish.includes(i.id) ? "Remove from saving for" : "Save for this"} className={cn("absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-surface/90 shadow-md transition-transform active:scale-90", props.wish.includes(i.id) ? "text-rose-500" : "text-foreground-muted")}>
              <Heart className="size-5" weight={props.wish.includes(i.id) ? "bold" : "linear"} />
            </button>
          )}
        </div>
        <div className="px-6 pb-6 pt-5">
          <p className="flex flex-wrap items-center gap-2 text-[12px] font-bold">
            <span className={cn("rounded-full px-2.5 py-0.5 text-white", rarityClass(i))} style={{ background: "var(--rar)" }}>{rarityName(i)}</span>
            <span className="text-foreground-muted">{KINDS.find((k) => k.kinds.includes(i.kind))?.label.replace(/s$/, "") ?? i.kind}</span>
            {i.drop && <span className="text-rose-500">Limited drop</span>}
          </p>
          <DialogTitle className="mt-2 text-[26px] font-bold tracking-[-0.03em]">{label}</DialogTitle>
          <DialogDescription className="mt-1 text-[15px]">{i.desc}</DialogDescription>

          <ul className="mt-4 flex flex-col gap-1.5 text-[13px] text-foreground-muted">
            {i.supply && !owned && <li className="flex items-center gap-2"><Zap className="size-4 text-rose-500" /> Only {i.supply} will ever exist. {props.left(i)} left. Each one is numbered.</li>}
            {i.drop && <li className="flex items-center gap-2"><Clock className="size-4" /> Leaves for good when the drop ends.</li>}
            {!i.drop && rotates(i) && !owned && <li className="flex items-center gap-2"><Clock className="size-4" /> {av.ok ? "In the shop this week. Gone Monday, back some other week." : "Not in the shop this week. Check back next Monday."}</li>}
            {offer && !owned && <li className="flex items-center gap-2"><Sparkles className="size-4 text-rose-500" /> In your daily shop: {Math.round(offer.off * 100)}% off until midnight.</li>}
            {deal?.id === i.id && !owned && <li className="flex items-center gap-2"><Sparkles className="size-4 text-rose-500" /> Today&apos;s deal: 40% off until midnight.</li>}
            {set && <li className="flex items-center gap-2"><Layers className="size-4" /> {i.setReward ? "The reward for" : "Part of"} the {set.name} set: {setPieces(set.id).filter(props.owns).length} of {setPieces(set.id).length} owned.</li>}
            {i.kind === "mystery" && (
              <li className="mt-1 grid grid-cols-4 gap-1.5 text-center">
                {Object.entries(MYSTERY_ODDS).map(([k, v]) => (
                  <span key={k} className="rounded-[12px] bg-overlay-hover px-1 py-2">
                    <span className="block text-[15px] font-bold tabular-nums" style={{ color: RARITY[k as Rarity].color }}>{v}%</span>
                    <span className="block text-[11px]">{RARITY[k as Rarity].label}</span>
                  </span>
                ))}
              </li>
            )}
            {i.rarity && <li className="flex items-center gap-2"><Crown className="size-4" /> Worth {RARITY[i.rarity].points} collection points.</li>}
          </ul>

          {i.kind === "pet" && <PerkBox id={i.id} current={owned && eq.pet === i.id ? r.companion : null} />}

          {showsOnYou && (
            <div className="relative mt-4 flex items-center gap-3 overflow-hidden rounded-[18px] bg-overlay-hover p-3" style={i.kind === "banner" || eq.banner ? { background: BANNERS[i.kind === "banner" ? i.id : eq.banner!] } : undefined}>
              <RewardAvatar initials={initials} icon={i.kind === "icon" ? i.id : eq.icon} frame={i.kind === "frame" ? i.id : eq.frame} className="size-12" />
              <div className="min-w-0 flex-1 rounded-[12px] bg-surface/85 px-2.5 py-1">
                <p className="text-[12px] font-semibold text-foreground-muted">On the league board</p>
                <p className="truncate text-[15px] font-bold text-foreground" style={nameStyle(i.kind === "namestyle" ? i.id : eq.namestyle)}>{initials}</p>
                <p className="truncate text-[12px] font-semibold text-foreground-muted">{i.kind === "title" ? i.name : eq.title ? itemById(eq.title)?.name : "No title"}</p>
              </div>
              <span style={flameVars(i.kind === "flame" ? i.id : (eq.flame ?? ""))}><Flame className="h-10 w-8" /></span>
            </div>
          )}

          <div className="mt-5">{action}</div>
          {giftable && <GiftBox item={i} canAfford={r.balance >= i.price} busy={props.busy !== null} onGift={props.onGift} />}
          <p className="mt-2 text-center text-[12px] tabular-nums text-foreground-muted">
            {p < i.price && !owned ? <><span className="line-through">{i.price.toLocaleString()}</span> · </> : null}
            Your balance: {r.balance.toLocaleString()} gems
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}


/** A companion's perk, stage by stage, with the stage it's at now. */
function PerkBox({ id, current }: { id: string; current: R["companion"] }) {
  const perk = perkFor(id);
  if (!perk) return null;
  const names = ["Hatchling", "Growing", "Grown"];
  return (
    <div className="mt-4 rounded-[18px] bg-overlay-hover p-3.5">
      <p className="flex items-center gap-2 text-[14px] font-bold text-foreground">
        <Sparkles className="size-4 text-accent" /> Perk: {perk.name}
        {current && current.level > 0 && <span className="ml-auto text-[12px] font-semibold tabular-nums text-foreground-muted">{current.gems.week} gems this week</span>}
      </p>
      <ul className="mt-2 flex flex-col gap-1 text-[13px]">
        {perk.lines.map((l, n) => (
          <li key={n} className={cn("flex gap-2", current && current.level === n + 1 ? "font-semibold text-foreground" : "text-foreground-muted")}>
            <span className="w-[74px] shrink-0">{names[n]}</span>
            <span className="min-w-0">{l}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12px] text-foreground-muted">Starts as an egg and hatches after 100 XP. Pays only while it&apos;s out with you, up to {perk.cap} gems a day. Extra gems never change your level or league.</p>
    </div>
  );
}

/** Send this piece to someone: search, pick, pay full price. */
function GiftBox({ item, canAfford, busy, onGift }: { item: ShopItem; canAfford: boolean; busy: boolean; onGift: (i: ShopItem, to: string, who: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);
  const { data } = useSWR<{ people: { userId: string; name: string }[] }>(open && term.length >= 2 ? `/api/rewards/people?q=${encodeURIComponent(term)}` : null, fetcher, { keepPreviousData: true });
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-overlay-hover text-[14px] font-semibold text-foreground hover:bg-overlay-hover-strong">
        <Gift className="size-4" /> Send as a gift
      </button>
    );
  }
  return (
    <div className="mt-3 rounded-[18px] bg-overlay-hover p-3">
      <p className="mb-2 text-[13px] font-semibold text-foreground">Who&apos;s it for? <span className="font-normal text-foreground-muted">You pay {item.price.toLocaleString()} gems, they get it right away.</span></p>
      <label className="glass-field flex h-10 items-center gap-2 rounded-full px-3.5">
        <Search className="size-4 text-foreground-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anyone on Docket" aria-label="Search for who to send a gift to" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none sm:text-[14px]" />
      </label>
      <ul className="mt-2 flex max-h-44 flex-col gap-1 overflow-y-auto">
        {(data?.people ?? []).map((p) => (
          <li key={p.userId} className="flex items-center gap-3 rounded-[12px] bg-surface/70 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{p.name}</span>
            <button type="button" disabled={busy || !canAfford} onClick={async () => { if (await onGift(item, p.userId, p.name)) setOpen(false); }} className="h-8 rounded-full bg-foreground px-3 text-[13px] font-semibold text-background disabled:opacity-50">
              {canAfford ? "Send" : "Not enough gems"}
            </button>
          </li>
        ))}
        {term.length >= 2 && data && data.people.length === 0 && <li className="px-1 py-2 text-[13px] text-foreground-muted">Nobody by that name.</li>}
      </ul>
    </div>
  );
}
