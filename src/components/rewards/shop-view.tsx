"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Bookmark, ChevronRight, Circle, Clock, Crown, Eye, Flag, Flame, Footprints, Heart, Layers, LayoutGrid, Mic, Palette, PartyPopper, PenLine, ScrollText, Search, Star, Sun, Sunrise, TrendingUp, UserRound, Waves, X } from "@/components/icons";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { ItemCard, PieceArt, rarityOfItem, useItemState, isEarned, today, type R } from "@/components/rewards/item-card";
import { SHOP, availability, itemById, type ShopItem } from "@/lib/rewards/catalog";
import { CUSTOM_COLLECTIONS, DEPARTMENTS, RARITY_RANK, SHELVES, collectionById, collectionItems, collectionStatus, featuredCollections, itemAvailability, newArrivals, shopVisible, weeklyPicks, type Collection, type Department } from "@/lib/rewards/shop";
import { upgradeAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
import { SPRING } from "@/lib/motion";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

/*
 * The Shop: somewhere to discover things. The front page leads with what's
 * live (a limited drop, the season, the newest line), then this week's
 * picks and what's new, then every department. Collections open as their
 * own page with Back. Nothing here is on a timer except pieces that really
 * leave, and those say exactly when.
 */

/** Your character wearing a collection's avatar pieces (one per part). */
export function mannequin(base: AvatarConfig, items: ShopItem[]): AvatarConfig | null {
  const parts = items.filter((i) => i.kind === "avatar" && i.part);
  if (!parts.length) return null;
  // The line's best pieces on you: one per slot, rarest first.
  const look: AvatarConfig = { ...upgradeAvatar(base) };
  const ranked = [...parts].sort((x, y) => RARITY_RANK[rarityOfItem(y)] - RARITY_RANK[rarityOfItem(x)]);
  for (const p of ["outfit", "hair", "hat", "glasses", "bg"] as const) {
    const pick = ranked.find((i) => i.part === p);
    if (pick) (look as Record<string, unknown>)[p] = pick.id;
  }
  return look;
}

function StatusChip({ c, light = false }: { c: Collection; light?: boolean }) {
  const st = collectionStatus(c);
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold", light ? "bg-white/20 text-white backdrop-blur-[2px]" : "bg-[var(--lg-fill-platter)] text-foreground-muted")}>
      {(c.kind === "limited" || c.kind === "seasonal") && <Clock className="size-3.5" />}
      {c.kind === "limited" ? `Limited · ${st.label}` : c.kind === "seasonal" ? `Seasonal · ${st.label}` : st.label}
    </span>
  );
}

/** A collection's poster: its colors, its name, and you wearing it. */
function Poster({ r, c, big, onOpen }: { r: R; c: Collection; big?: boolean; onOpen: () => void }) {
  const s = useItemState(r);
  const items = collectionItems(c.id);
  const look = mannequin(s.avatar, items);
  const owned = items.filter(s.owns).length;
  const tiles = items.filter((i) => i.kind !== "avatar").sort((a, b) => RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)]).slice(0, look ? 2 : 3);
  return (
    <button type="button" onClick={onOpen} className={cn("sx-poster group relative isolate flex w-full overflow-hidden text-left text-white", big ? "min-h-[248px] rounded-[28px] p-5 sm:p-6" : "min-h-[164px] rounded-[24px] p-4")} style={{ "--c1": c.color, "--c2": c.color2 } as React.CSSProperties}>
      <span aria-hidden className="sx-poster-bg absolute inset-0 -z-10" />
      <span className="relative z-[1] flex min-w-0 flex-1 flex-col items-start gap-2">
        <StatusChip c={c} light />
        <span className={cn("font-bold leading-[1.05] tracking-[-0.035em] [text-wrap:balance]", big ? "text-[30px] sm:text-[36px]" : "text-[20px]")}>{c.name}</span>
        <span className={cn("max-w-[30ch] text-white/85", big ? "text-[15px]" : "text-[13px]")}>{c.tagline}</span>
        <span className="mt-auto flex items-center gap-1 pt-2 text-[13px] font-semibold text-white/90">
          {owned ? `${owned} of ${items.length} yours` : `${items.length} pieces`} <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
      <span aria-hidden className={cn("relative flex shrink-0 items-end", big ? "-mb-5 -mr-2 sm:-mb-6 sm:mr-2" : "-mb-4 -mr-1")}>
        {look ? (
          <span className={cn("sx-poster-figure block overflow-hidden", big ? "size-[180px] rounded-[40px] sm:size-[208px]" : "size-[112px] rounded-[28px]")}>
            <AvatarArt config={look} className="size-full" />
          </span>
        ) : null}
        {tiles.length > 0 && (
          <span className={cn("flex flex-col gap-2", look ? "absolute -left-10 bottom-6" : "mb-1")}>
            {tiles.map((t, k) => (
              <span key={t.id} className={cn("sx-poster-tile grid place-items-center overflow-hidden", big ? "size-[64px] rounded-[18px]" : "size-[48px] rounded-[14px]", !look && k === 0 && big && "size-[88px]")} style={{ rotate: `${k % 2 ? 4 : -5}deg` }}>
                <span className="grid size-full scale-[.82] place-items-center"><PieceArt item={t} avatar={s.avatar} /></span>
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

type Sec = { id: string; label: string; icon: React.ComponentType<{ className?: string }>; group: string; line?: string; count: number; body: React.ReactNode };

const SHELF_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  outfit: UserRound, hair: Waves, hat: Crown, glasses: Eye, face: Heart, bg: Layers,
  frame: Circle, banner: Flag, namestyle: PenLine, flame: Flame, title: ScrollText,
  glow: Sun, effect: PartyPopper, sound: Mic, pet: Footprints,
};
const GROUP: Record<Department, string> = { avatar: "Character", profile: "Profile", docket: "Docket", companion: "Companions" };
const sortPieces = (a: ShopItem, b: ShopItem) => Number(isEarned(a)) - Number(isEarned(b)) || RARITY_RANK[rarityOfItem(a)] - RARITY_RANK[rarityOfItem(b)] || a.price - b.price || a.name.localeCompare(b.name);
const Grid = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-2 gap-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[68rem]/rw:grid-cols-5 @min-[82rem]/rw:grid-cols-6">{children}</ul>;

/*
 * The Shop is one catalog you scroll, with a sidebar that always knows where
 * you are (like a game store's: Featured and New at the top, then every
 * kind of piece). Tap a category to jump to it; the sidebar follows as you
 * scroll. On a phone the sidebar becomes a bar that sticks under the top.
 */
export function ShopView({ r, onOpen, onCollection, browse }: { r: R; onOpen: (i: ShopItem) => void; onCollection: (id: string) => void; browse?: string | null }) {
  const day = today();
  const s = useItemState(r);
  const [q, setQ] = useState("");
  const featured = useMemo(() => featuredCollections(day), [day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const picks = useMemo(() => weeklyPicks(day), [day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const popular = useMemo(() => r.popular.map(itemById).filter((i): i is ShopItem => !!i && shopVisible(i) && i.price > 0 && availability(i, day).ok).slice(0, 12), [r.popular, day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase();
  const match = (i: ShopItem) => !needle || i.name.toLowerCase().includes(needle) || (i.desc ?? "").toLowerCase().includes(needle);

  const sections = useMemo<Sec[]>(() => {
    const out: Sec[] = [];
    const grid = (items: ShopItem[]) => <Grid>{items.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Grid>;
    if (!needle) {
      out.push({
        id: "featured", label: "Featured", icon: Star, group: "Discover", line: "What's live now, and this week's picks", count: featured.length,
        body: (
          <div className="flex flex-col gap-4">
            {featured.length > 0 && (
              <div className="grid gap-3 @min-[52rem]/rw:grid-cols-[1.5fr_1fr]">
                <Poster r={r} c={featured[0]} big onOpen={() => onCollection(featured[0].id)} />
                {featured.length > 1 && <div className="grid gap-3 @min-[36rem]/rw:grid-cols-2 @min-[52rem]/rw:grid-cols-1">{featured.slice(1, 3).map((c) => <Poster key={c.id} r={r} c={c} onOpen={() => onCollection(c.id)} />)}</div>}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <p className="px-0.5 text-[13px] font-semibold text-foreground-muted">This week. New picks every Monday, same prices as always.</p>
              {grid(picks)}
            </div>
          </div>
        ),
      });
      const fresh = newArrivals(day).sort(sortPieces);
      if (fresh.length) out.push({ id: "new", label: "New arrivals", icon: Sunrise, group: "Discover", line: "Added in the last three weeks", count: fresh.length, body: grid(fresh) });
      const timed = SHOP.filter((i) => shopVisible(i) && (s.owns(i) || itemAvailability(i, day).tag === "limited" || itemAvailability(i, day).tag === "seasonal")).filter((i) => ["limited", "seasonal"].includes(itemAvailability(i, day).tag ?? "")).sort(sortPieces);
      if (timed.length) out.push({ id: "limited", label: "Limited time", icon: Clock, group: "Discover", line: "Here for a while. Each one says when it leaves", count: timed.length, body: grid(timed) });
      if (popular.length >= 4) out.push({ id: "popular", label: "Popular", icon: TrendingUp, group: "Discover", line: "What students are getting most", count: popular.length, body: grid(popular) });
      const wished = r.wishlist.map(itemById).filter((i): i is ShopItem => !!i && !s.owns(i));
      if (wished.length) out.push({ id: "saved", label: "Saved for later", icon: Bookmark, group: "Discover", line: "Pieces you're saving up for", count: wished.length, body: grid(wished) });
    }
    for (const shelf of SHELVES) {
      const items = SHOP.filter((i) => shelf.match(i) && shopVisible(i) && match(i) && (s.owns(i) || itemAvailability(i, day).tag !== "gone")).sort(sortPieces);
      if (!items.length) continue;
      const dept = DEPARTMENTS.find((d) => d.id === shelf.dept)!;
      out.push({ id: shelf.id, label: shelf.label, icon: SHELF_ICON[shelf.id] ?? LayoutGrid, group: GROUP[shelf.dept], line: shelf.dept === "companion" ? dept.line : undefined, count: items.length, body: grid(items) });
      if (shelf.id === "sound" && !needle) {
        out.push({
          id: "themes", label: "Themes", icon: Palette, group: "Docket", count: 0,
          body: (
            <button type="button" onClick={() => openUi("themes")} className="sx-theme-link flex w-full items-center gap-3 rounded-[20px] p-3 text-left">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-soft text-accent"><Palette className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-foreground">Themes are free</span>
                <span className="block text-[13px] text-foreground-muted">Wallpaper, light or dark, and accent. The same setting as Customize Docket.</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
            </button>
          ),
        });
      }
    }
    if (!needle) {
      const lines = [...CUSTOM_COLLECTIONS.filter((c) => c.kind === "core" && c.items.length), ...["campus", "nightowl", "daydream", "main"].map(collectionById).filter((c): c is Collection => !!c)];
      out.push({ id: "collections", label: "Collections", icon: LayoutGrid, group: "Collections", line: "Themed lines that look good together", count: lines.length, body: <div className="grid gap-3 @min-[36rem]/rw:grid-cols-2 @min-[76rem]/rw:grid-cols-3">{lines.map((c) => <Poster key={c.id} r={r} c={c} onOpen={() => onCollection(c.id)} />)}</div> });
    }
    return out;
  }, [needle, featured, picks, popular, day, r.state, r.shopVersion, r.wishlist]); // eslint-disable-line react-hooks/exhaustive-deps

  const [active, setActive] = useState(sections[0]?.id ?? "");
  const lock = useRef(0);
  useEffect(() => {
    let raf = 0;
    const spy = () => {
      raf = 0;
      if (Date.now() < lock.current) return;
      const line = window.innerWidth < 900 ? 190 : 140;
      let cur = sections[0]?.id;
      for (const x of sections) {
        const el = document.getElementById(`shop-${x.id}`);
        if (el && el.getBoundingClientRect().top <= line) cur = x.id;
      }
      if (cur) setActive(cur);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(spy); };
    window.addEventListener("scroll", on, { passive: true, capture: true });
    return () => { window.removeEventListener("scroll", on, { capture: true }); if (raf) cancelAnimationFrame(raf); };
  }, [sections]);
  const jump = (id: string) => {
    setActive(id);
    lock.current = Date.now() + 2500;
    const done = () => { lock.current = 0; };
    window.addEventListener("scrollend", done, { once: true, capture: true });
    document.getElementById(`shop-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Customize's "Get more" lands on a shelf.
  useEffect(() => {
    if (browse) requestAnimationFrame(() => jump(browse));
  }, [browse]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the phone bar's chip in view.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = barRef.current?.querySelector<HTMLElement>(`[data-sec="${active}"]`);
    if (el && barRef.current) barRef.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  }, [active]);

  const groups = sections.reduce<{ name: string; items: Sec[] }[]>((acc, x) => {
    const g = acc.find((a) => a.name === x.group);
    if (g) g.items.push(x);
    else acc.push({ name: x.group, items: [x] });
    return acc;
  }, []);

  const search = (
    <label className="sx-search flex h-10 items-center gap-2 rounded-[14px] px-3">
      <Search className="size-4 shrink-0 text-foreground-subtle" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the Shop" aria-label="Search the Shop" className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-[14px] shadow-none ring-0 focus:ring-0 focus-visible:outline-none text-foreground outline-none placeholder:text-foreground-subtle" />
      {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-foreground-subtle hover:text-foreground"><X className="size-4" /></button>}
    </label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[52rem]/rw:grid-cols-[232px_minmax(0,1fr)] @min-[52rem]/rw:gap-5">
      <nav aria-label="Shop categories" className="glass rw-card sx-side sticky top-4 hidden max-h-[calc(100dvh-120px)] flex-col gap-3 overflow-y-auto p-2.5 [scrollbar-width:thin] @min-[52rem]/rw:flex">
        {search}
        {groups.map((g) => (
          <div key={g.name} className="flex flex-col gap-0.5">
            <p className="px-2.5 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-subtle">{g.name}</p>
            {g.items.map((x) => {
              const Icon = x.icon;
              const on = x.id === active;
              return (
                <button key={x.id} type="button" onClick={() => jump(x.id)} aria-current={on ? "true" : undefined} className={cn("relative isolate flex h-9 items-center gap-2.5 rounded-[12px] px-2.5 text-left text-[14px] font-medium transition-colors duration-150", on ? "font-semibold text-accent" : "text-foreground-muted hover:bg-[var(--lg-fill-platter)] hover:text-foreground")}>
                  {on && <motion.span layoutId="sx-side-on" transition={SPRING.snappy} className="sx-side-on absolute inset-0 -z-10 rounded-[12px]" />}
                  <Icon className="size-[17px] shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{x.label}</span>
                  {x.count > 0 && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-subtle">{x.count}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="glass rw-card sticky top-2 z-20 flex flex-col gap-2 p-2 @min-[52rem]/rw:hidden">
        {search}
        <div ref={barRef} className="relative -mx-2 flex gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
          {sections.map((x) => (
            <button key={x.id} data-sec={x.id} type="button" onClick={() => jump(x.id)} className={cn("relative isolate flex h-8 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold transition-colors", x.id === active ? "text-accent" : "text-foreground-muted")}>
              {x.id === active && <motion.span layoutId="sx-bar-on" transition={SPRING.snappy} className="sx-side-on absolute inset-0 -z-10 rounded-full" />}
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {sections.length === 0 && <div className="glass rw-card p-8 text-center text-[15px] text-foreground-muted">Nothing matches “{q}”.</div>}
        {sections.map((x) => (
          <section key={x.id} id={`shop-${x.id}`} aria-labelledby={`shop-h-${x.id}`} className="glass rw-card flex scroll-mt-[120px] flex-col gap-3 p-3 @min-[52rem]/rw:scroll-mt-4 @min-[52rem]/rw:p-4">
            <header className="flex items-baseline justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 id={`shop-h-${x.id}`} className="text-[20px] font-bold tracking-[-0.025em] text-foreground">{x.label}</h2>
                {x.line && <p className="text-[13px] text-foreground-muted">{x.line}</p>}
              </div>
              {x.count > 0 && x.id !== "featured" && x.id !== "collections" && <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-subtle">{x.count} {x.count === 1 ? "piece" : "pieces"}</span>}
            </header>
            {x.body}
          </section>
        ))}
        <p className="glass rw-card flex items-center justify-center gap-1.5 px-4 py-3 text-center text-[12px] text-foreground-muted"><Heart className="size-3.5" /> Everything here is cosmetic. Gems come from doing your work, and nothing is random.</p>
      </div>
    </div>
  );
}

/** One collection: its poster, where it stands, and every piece. */
export function CollectionPage({ r, id, onBack, onOpen }: { r: R; id: string; onBack: () => void; onOpen: (i: ShopItem) => void }) {
  const c = collectionById(id);
  const s = useItemState(r);
  if (!c) return null;
  const items = collectionItems(c.id).sort((a, b) => RARITY_RANK[rarityOfItem(a)] - RARITY_RANK[rarityOfItem(b)] || a.price - b.price);
  const owned = items.filter(s.owns).length;
  const st = collectionStatus(c);
  const reward = c.reward ? itemById(c.reward) : null;
  const look = mannequin(s.avatar, items);
  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="glass-control flex h-10 w-fit items-center gap-1 rounded-full pl-2.5 pr-4 text-[14px] font-semibold text-accent transition-transform active:scale-[0.97]"><ArrowLeft className="size-4" /> Shop</button>
      <section className="sx-poster relative isolate flex min-h-[220px] overflow-hidden rounded-[28px] p-5 text-white sm:p-6" style={{ "--c1": c.color, "--c2": c.color2 } as React.CSSProperties}>
        <span aria-hidden className="sx-poster-bg absolute inset-0 -z-10" />
        <div className="relative z-[1] flex min-w-0 flex-1 flex-col items-start gap-2">
          <StatusChip c={c} light />
          <h2 className="text-[32px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[40px]">{c.name}</h2>
          <p className="max-w-[40ch] text-[15px] text-white/85">{c.tagline}</p>
          <p className="mt-auto pt-3 text-[13px] text-white/85">{st.detail}</p>
          <span className="mt-1 block h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${items.length ? (owned / items.length) * 100 : 0}%` }} /></span>
          <p className="text-[13px] font-semibold tabular-nums">{owned} of {items.length} collected</p>
        </div>
        {look && <span aria-hidden className="sx-poster-figure relative -mb-6 hidden size-[200px] shrink-0 self-end overflow-hidden rounded-[44px] min-[420px]:block"><AvatarArt config={look} className="size-full" /></span>}
      </section>
      {reward && (
        <div className="glass rw-card flex items-center gap-3 p-3.5">
          <span className="art-title-chip shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold">{reward.name}</span>
          <p className="min-w-0 flex-1 text-[13px] text-foreground-muted">{r.owns(reward.id) ? "Yours. You finished this collection." : `Collect all ${items.length} and this title is yours, free.`}</p>
          {!r.owns(reward.id) && owned === items.length && <button type="button" className="rw-btn h-10 px-4 text-[14px]" onClick={() => void r.purchase(reward.id, reward.name)}>Claim</button>}
        </div>
      )}
      <ul className="glass rw-card grid grid-cols-2 gap-2.5 p-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[60rem]/rw:grid-cols-5">
        {items.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}
      </ul>
    </div>
  );
}
