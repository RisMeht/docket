"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight, Clock, Heart, Palette } from "@/components/icons";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { ItemCard, PieceArt, rarityOfItem, useItemState, isEarned, today, type R } from "@/components/rewards/item-card";
import { SlidingSegment } from "@/components/ui/sliding-segment";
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

function Row({ title, line, children, action }: { title: string; line?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-[20px] font-bold tracking-[-0.025em] text-foreground">{title}</h2>
          {line && <p className="text-[13px] text-foreground-muted">{line}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
const Strip = ({ children }: { children: React.ReactNode }) => (
  <div className="glass rw-card overflow-hidden p-2.5">
    <ul className="sx-strip -m-2.5 flex snap-x scroll-px-2.5 gap-2.5 overflow-x-auto p-2.5 [scrollbar-width:none] [&>li]:w-[148px] [&>li]:shrink-0 [&>li]:snap-start">{children}</ul>
  </div>
);

export function ShopView({ r, onOpen, onCollection, browse }: { r: R; onOpen: (i: ShopItem) => void; onCollection: (id: string) => void; browse?: string | null }) {
  const day = today();
  const s = useItemState(r);
  const featured = useMemo(() => featuredCollections(day), [day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const picks = useMemo(() => weeklyPicks(day), [day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = useMemo(() => newArrivals(day).filter((i) => !s.owns(i)).slice(0, 12), [day, r.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const wished = r.wishlist.map(itemById).filter((i): i is ShopItem => !!i && !s.owns(i));
  // Customize's "Get more" opens a shelf here.
  const asked = browse ? SHELVES.find((x) => x.id === browse) : undefined;
  const [dept, setDept] = useState<Department>(asked?.dept ?? "avatar");
  const browseRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asked) browseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [asked]);
  const popular = useMemo(() => r.popular.map(itemById).filter((i): i is ShopItem => !!i && shopVisible(i) && i.price > 0 && availability(i, day).ok).slice(0, 10), [r.popular, day, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const shelves = SHELVES.filter((x) => x.dept === dept && SHOP.some((i) => x.match(i) && shopVisible(i)));
  const [shelfPick, setShelf] = useState<Record<string, string>>(asked ? { [asked.dept]: asked.id } : {});
  const shelf = shelves.find((x) => x.id === shelfPick[dept]) ?? shelves[0];
  const pieces = useMemo(() => {
    if (!shelf) return [];
    return SHOP.filter((i) => shelf.match(i) && shopVisible(i) && (s.owns(i) || itemAvailability(i, day).tag !== "gone"))
      .sort((a, b) => Number(isEarned(a)) - Number(isEarned(b)) || RARITY_RANK[rarityOfItem(a)] - RARITY_RANK[rarityOfItem(b)] || a.price - b.price || a.name.localeCompare(b.name));
  }, [shelf, day, r.state, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = [...CUSTOM_COLLECTIONS.filter((c) => c.kind === "core" && c.items.length), ...["campus", "nightowl", "daydream", "main"].map(collectionById).filter((c): c is Collection => !!c)];

  return (
    <div className="flex flex-col gap-7">
      {featured.length > 0 && (
        <div className="grid gap-3 @min-[52rem]/rw:grid-cols-[1.6fr_1fr]">
          <Poster r={r} c={featured[0]} big onOpen={() => onCollection(featured[0].id)} />
          {featured.length > 1 && (
            <div className="grid gap-3 @min-[36rem]/rw:grid-cols-2 @min-[52rem]/rw:grid-cols-1">
              {featured.slice(1, 3).map((c) => <Poster key={c.id} r={r} c={c} onOpen={() => onCollection(c.id)} />)}
            </div>
          )}
        </div>
      )}

      <Row title="This week" line="Picked for everyone, new every Monday. Same prices as always.">
        <Strip>{picks.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Strip>
      </Row>

      {popular.length >= 4 && (
        <Row title="Popular" line="What students are getting most">
          <Strip>{popular.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Strip>
        </Row>
      )}

      {fresh.length > 0 && (
        <Row title="Just in" line="New this month">
          <Strip>{fresh.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Strip>
        </Row>
      )}

      {wished.length > 0 && (
        <Row title="Saved for later" line="Pieces you're saving up for">
          <Strip>{wished.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Strip>
        </Row>
      )}

      <Row title="Collections" line="Themed lines that look good together">
        <div className="grid gap-3 @min-[36rem]/rw:grid-cols-2 @min-[64rem]/rw:grid-cols-4">
          {lines.map((c) => <Poster key={c.id} r={r} c={c} onOpen={() => onCollection(c.id)} />)}
        </div>
      </Row>

      <Row title="Browse everything">
        <div ref={browseRef} className="flex scroll-mt-4 flex-col gap-3">
          <SlidingSegment fill label="Department" value={dept} onChange={setDept} className="glass w-full p-1 @min-[44rem]/rw:max-w-[560px]" itemClassName="px-2 py-2 text-[14px]" options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.label }))} />
          {shelves.length > 1 && (
            <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
              {shelves.map((x) => (
                <button key={x.id} type="button" aria-pressed={x === shelf} onClick={() => setShelf((m) => ({ ...m, [dept]: x.id }))} className={cn("relative isolate flex h-9 shrink-0 items-center rounded-full px-3.5 text-[14px] font-semibold transition-colors duration-200", x === shelf ? "text-accent" : "text-foreground-muted hover:text-foreground")}>
                  {x === shelf && <motion.span layoutId="sx-shelf" transition={SPRING.snappy} className="absolute inset-0 -z-10 rounded-full bg-accent-soft" />}
                  {x.label}
                </button>
              ))}
            </div>
          )}
          {dept === "docket" && (
            <button type="button" onClick={() => openUi("themes")} className="sx-theme-link flex items-center gap-3 rounded-[20px] p-3 text-left">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-soft text-accent"><Palette className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-foreground">Themes are free</span>
                <span className="block text-[13px] text-foreground-muted">Wallpaper, light or dark, and accent. The same setting as Customize Docket.</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
            </button>
          )}
          <ul className="glass rw-card grid grid-cols-2 gap-2.5 p-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[60rem]/rw:grid-cols-5 @min-[76rem]/rw:grid-cols-6">
            {pieces.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}
          </ul>
        </div>
      </Row>
      <p className="flex items-center justify-center gap-1.5 px-4 pb-2 text-center text-[12px] text-foreground-subtle"><Heart className="size-3.5" /> Everything here is cosmetic. Gems come from doing your work, and nothing is random.</p>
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
