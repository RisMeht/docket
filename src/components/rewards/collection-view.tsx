"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Pencil } from "@/components/icons";
import { ItemCard, rarityOfItem, useItemState, type R } from "@/components/rewards/item-card";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { RARITIES, RARITY, SHOP, collectionScore, type Rarity, type ShopItem } from "@/lib/rewards/catalog";
import { DEPARTMENTS, RARITY_RANK, SHELVES, allCollections, collectionItems, shelfOf, shopVisible, type Department } from "@/lib/rewards/shop";
import { cn } from "@/lib/utils";

/*
 * The Locker (Gimkit's name for it): everything you own, and nothing you
 * don't. Filter by department, shelf and rarity, see what's new since you
 * last looked, and tap any piece to preview and equip it. Collection
 * progress sits on top. Putting looks together happens in Customize.
 */

type Dept = Department | "all";
const SEEN_KEY = "docket-locker-seen";

/** Pieces you got since you last opened the Locker (this device). */
function useFresh(ids: string[], ready: boolean): Set<string> {
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const key = ids.join(",");
  useEffect(() => {
    if (!ready) return;
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      const seen = new Set<string>(raw ? JSON.parse(raw) : ids);
      const next = ids.filter((id) => !seen.has(id));
      // Only marks while this visit lasts: next time they're simply yours.
      if (next.length) setFresh((f) => new Set([...f, ...next])); // eslint-disable-line react-hooks/set-state-in-effect
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    } catch {
      // Storage off: nothing is marked new.
    }
  }, [key, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return fresh;
}

export function CollectionView({ r, onOpen, onCustomize, onCollection, onShop, startDept }: { r: R; onOpen: (i: ShopItem) => void; onCustomize: () => void; onCollection: (id: string) => void; onShop: () => void; startDept?: Department }) {
  const s = useItemState(r);
  const [dept, setDept] = useState<Dept>(startDept ?? "all");
  const [shelf, setShelf] = useState<string | null>(null);
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const mine = useMemo(() => SHOP.filter((i) => s.owns(i) && !!shelfOf(i)), [r.state, s.earnedBadges, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = useMemo(() => SHOP.filter((i) => (shopVisible(i) || s.owns(i)) && !!shelfOf(i)).length, [r.state, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = useFresh(mine.map((i) => i.id), !!r.state);
  const inDept = mine.filter((i) => dept === "all" || shelfOf(i)?.dept === dept);
  const shelves = SHELVES.filter((x) => (dept === "all" || x.dept === dept) && inDept.some(x.match));
  const shown = inDept
    .filter((i) => !shelf || shelfOf(i)?.id === shelf)
    .filter((i) => !rarity || rarityOfItem(i) === rarity)
    .sort((a, b) => Number(fresh.has(b.id)) - Number(fresh.has(a.id)) || Number(s.wearing(b)) - Number(s.wearing(a)) || SHELVES.indexOf(shelfOf(a)!) - SHELVES.indexOf(shelfOf(b)!) || RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)]);
  const byRarity = RARITIES.map((x) => ({ x, n: mine.filter((i) => rarityOfItem(i) === x).length }));
  const cols = allCollections()
    .map((c) => ({ c, items: collectionItems(c.id) }))
    .filter(({ items }) => items.length > 0)
    .map(({ c, items }) => ({ c, items, have: items.filter(s.owns).length }))
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.items.length - a.have / a.items.length);

  return (
    <div className="flex flex-col gap-6">
      <section className="glass rw-card flex flex-col gap-4 p-5 @min-[44rem]/rw:flex-row @min-[44rem]/rw:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-foreground-muted">In your Locker</p>
              <p className="text-[36px] font-bold leading-none tracking-[-0.04em] tabular-nums text-foreground">{mine.length}<span className="text-[18px] text-foreground-muted"> of {total}</span></p>
            </div>
            {fresh.size > 0 && <span className="sx-tag sx-tag-new">{fresh.size} new</span>}
          </div>
          <span className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--lg-fill-well)]">
            {byRarity.map(({ x, n }) => n > 0 && <span key={x} className={cn("block h-full", `rarity-${x}`)} style={{ width: `${(n / total) * 100}%`, background: "var(--rar)" }} />)}
          </span>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {byRarity.map(({ x, n }) => (
              <li key={x} className={cn("flex items-center gap-1.5 text-[13px] tabular-nums text-foreground-muted", `rarity-${x}`)}><span className="sx-rarity-gem" /> {RARITY[x].label} <b className="font-semibold text-foreground">{n}</b></li>
            ))}
          </ul>
          <p className="text-[12px] text-foreground-subtle">Collection score {collectionScore(r.state?.unlocked ?? []).toLocaleString()}. Rarer pieces count for more.</p>
        </div>
        <button type="button" onClick={onCustomize} className="rw-btn h-11 shrink-0 px-5 text-[15px]"><Pencil className="size-4" /> Customize your look</button>
      </section>

      {cols.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="px-1 text-[20px] font-bold tracking-[-0.025em] text-foreground">Collections</h2>
          <ul className="sx-strip -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {cols.map(({ c, items, have }) => (
              <li key={c.id} className="w-[220px] shrink-0 snap-start">
                <button type="button" onClick={() => onCollection(c.id)} className="sx-col-row glass flex w-full flex-col gap-2 rounded-[20px] p-3 text-left" style={{ "--c1": c.color, "--c2": c.color2 } as React.CSSProperties}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-semibold text-foreground">{c.name}</span>
                    <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                  </span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--lg-fill-well)]"><span className="block h-full rounded-full" style={{ width: `${(have / items.length) * 100}%`, background: `linear-gradient(90deg, ${c.color}, ${c.color2})` }} /></span>
                  <span className="text-[12px] font-semibold tabular-nums text-foreground-muted">{have === items.length ? "Complete" : `${have} of ${items.length}`}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <SlidingSegment fill label="Show" value={dept} onChange={(d) => { setDept(d); setShelf(null); }} className="glass w-full p-1 @min-[44rem]/rw:max-w-[600px]" itemClassName="px-2 py-2 text-[14px] whitespace-nowrap" options={[{ value: "all" as Dept, label: "All" }, ...DEPARTMENTS.map((d) => ({ value: d.id as Dept, label: d.id === "companion" ? "Pets" : d.label }))]} />
        <div className="flex flex-wrap items-center gap-2 px-1">
          <div className="-mx-1 flex min-w-0 flex-1 basis-[16rem] gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {shelves.length > 1 && [{ id: null, label: "Everything" }, ...shelves].map((x) => (
              <button key={x.id ?? "all"} type="button" aria-pressed={shelf === x.id} onClick={() => setShelf(x.id)} className={cn("sx-chip shrink-0", shelf === x.id && "sx-on")}>{x.label}</button>
            ))}
          </div>
          <div className="flex gap-1" role="group" aria-label="Rarity">
            {RARITIES.map((x) => (
              <button key={x} type="button" aria-pressed={rarity === x} aria-label={`Only ${RARITY[x].label}`} title={RARITY[x].label} onClick={() => setRarity((v) => (v === x ? null : x))} className={cn("sx-rarity-filter grid size-8 place-items-center rounded-full", `rarity-${x}`, rarity === x && "sx-on")}>
                <span className="sx-rarity-gem" />
              </button>
            ))}
          </div>
        </div>
        {shown.length ? (
          <ul className="glass rw-card grid grid-cols-2 gap-2.5 p-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[60rem]/rw:grid-cols-5 @min-[76rem]/rw:grid-cols-6">
            {shown.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} fresh={fresh.has(i.id)} />)}
          </ul>
        ) : (
          <div className="glass rw-card flex flex-col items-center gap-2 px-6 py-10 text-center">
            <p className="text-[17px] font-semibold text-foreground">{rarity ? `No ${RARITY[rarity].label} pieces here yet` : "Nothing here yet"}</p>
            <p className="max-w-[36ch] text-[14px] text-foreground-muted">What you get in the Shop, earn with awards or unlock with classwork lands here, ready to equip.</p>
            <button type="button" onClick={onShop} className="rw-btn rw-btn-ghost mt-2 h-10 px-4 text-[14px]">Go to the Shop</button>
          </div>
        )}
      </section>
    </div>
  );
}
