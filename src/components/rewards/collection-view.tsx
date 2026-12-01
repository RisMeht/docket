"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, LayoutGrid, Pencil, Sunrise } from "@/components/icons";
import { Catalog, Grid, type Sec } from "@/components/rewards/catalog-shell";
import { GROUP, SHELF_ICON } from "@/components/rewards/shop-view";
import { ItemCard, rarityOfItem, useItemState, type R } from "@/components/rewards/item-card";
import { RARITIES, RARITY, SHOP, collectionScore, type Rarity, type ShopItem } from "@/lib/rewards/catalog";
import { RARITY_RANK, SHELVES, allCollections, collectionItems, shelfOf, shopVisible, type Department } from "@/lib/rewards/shop";
import { cn } from "@/lib/utils";

/*
 * The Locker (Gimkit's name for it): everything you own, and nothing you
 * don't. Filter by department, shelf and rarity, see what's new since you
 * last looked, and tap any piece to preview and equip it. Collection
 * progress sits on top. Putting looks together happens in Customize.
 */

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
  const [q, setQ] = useState("");
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const mine = useMemo(() => SHOP.filter((i) => s.owns(i) && !!shelfOf(i)), [r.state, s.earnedBadges, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = useMemo(() => SHOP.filter((i) => (shopVisible(i) || s.owns(i)) && !!shelfOf(i)).length, [r.state, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = useFresh(mine.map((i) => i.id), !!r.state);
  const byRarity = RARITIES.map((x) => ({ x, n: mine.filter((i) => rarityOfItem(i) === x).length }));
  const cols = allCollections()
    .map((c) => ({ c, items: collectionItems(c.id) }))
    .filter(({ items }) => items.length > 0)
    .map(({ c, items }) => ({ c, items, have: items.filter(s.owns).length }))
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.items.length - a.have / a.items.length);
  const needle = q.trim().toLowerCase();
  const shown = mine.filter((i) => (!rarity || rarityOfItem(i) === rarity) && (!needle || i.name.toLowerCase().includes(needle)));
  const byNewest = (a: ShopItem, b: ShopItem) => RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)] || a.name.localeCompare(b.name);
  const grid = (items: ShopItem[]) => <Grid>{items.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} fresh={fresh.has(i.id)} />)}</Grid>;

  const sections: Sec[] = [];
  if (!needle) {
    sections.push({
      id: "overview", label: "Overview", icon: LayoutGrid, group: "Yours", count: 0,
      body: (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 @min-[44rem]/rw:flex-row @min-[44rem]/rw:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <p className="text-[36px] font-bold leading-none tracking-[-0.04em] tabular-nums text-foreground">{mine.length}<span className="text-[18px] text-foreground-muted"> of {total} pieces</span></p>
                {fresh.size > 0 && <span className="sx-tag sx-tag-new">{fresh.size} new</span>}
              </div>
              <span className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--lg-fill-well)]">
                {byRarity.map(({ x, n }) => n > 0 && <span key={x} className={cn("block h-full", `rarity-${x}`)} style={{ width: `${(n / total) * 100}%`, background: "var(--rar)" }} />)}
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show one rarity">
                {byRarity.map(({ x, n }) => (
                  <button key={x} type="button" aria-pressed={rarity === x} onClick={() => setRarity((v) => (v === x ? null : x))} className={cn("sx-chip flex items-center gap-1.5 tabular-nums", `rarity-${x}`, rarity === x && "sx-on")}><span className="sx-rarity-gem" />{RARITY[x].label} <b className="font-semibold">{n}</b></button>
                ))}
              </div>
              <p className="text-[12px] text-foreground-subtle">Collection score {collectionScore(r.state?.unlocked ?? []).toLocaleString()}. Rarer pieces count for more.</p>
            </div>
            <button type="button" onClick={onCustomize} className="rw-btn h-11 shrink-0 px-5 text-[15px]"><Pencil className="size-4" /> Edit your look</button>
          </div>
          {cols.length > 0 && (
            <ul className="sx-strip -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
              {cols.map(({ c, items, have }) => (
                <li key={c.id} className="w-[210px] shrink-0 snap-start">
                  <button type="button" onClick={() => onCollection(c.id)} className="sx-col-row flex w-full flex-col gap-2 rounded-[18px] p-3 text-left">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold text-foreground">{c.name}</span>
                      <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                    </span>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--lg-fill-well)]"><span className="block h-full rounded-full" style={{ width: `${(have / items.length) * 100}%`, background: `linear-gradient(90deg, ${c.color}, ${c.color2})` }} /></span>
                    <span className="text-[12px] font-semibold tabular-nums text-foreground-muted">{have === items.length ? "Complete" : `${have} of ${items.length} collected`}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    });
    const on = shown.filter((i) => s.wearing(i));
    if (on.length) sections.push({ id: "wearing", label: "Equipped now", icon: Check, group: "Yours", line: "What everyone sees right now", count: on.length, unit: "on", body: grid(on) });
    const nu = shown.filter((i) => fresh.has(i.id));
    if (nu.length) sections.push({ id: "fresh", label: "New to you", icon: Sunrise, group: "Yours", count: nu.length, unit: "new", body: grid(nu) });
  }
  for (const shelf of SHELVES) {
    const items = shown.filter((i) => shelf.match(i)).sort(byNewest);
    if (!items.length) continue;
    sections.push({ id: shelf.id, label: shelf.label, icon: SHELF_ICON[shelf.id] ?? LayoutGrid, group: GROUP[shelf.dept], count: items.length, unit: "owned", body: grid(items) });
  }
  const start = startDept ? SHELVES.find((x) => x.dept === startDept && sections.some((y) => y.id === x.id))?.id : null;

  return (
    <Catalog
      label="Collection"
      sections={sections}
      q={q}
      setQ={setQ}
      browse={start}
      empty={
        <div className="glass rw-card flex flex-col items-center gap-2 px-6 py-10 text-center">
          <p className="text-[17px] font-semibold text-foreground">{needle ? `Nothing you own matches “${q}”` : "Nothing here yet"}</p>
          <p className="max-w-[36ch] text-[14px] text-foreground-muted">What you get in the Shop, earn with awards or unlock with classwork lands here, ready to equip.</p>
          <button type="button" onClick={onShop} className="rw-btn rw-btn-ghost mt-2 h-10 px-4 text-[14px]">Go to the Shop</button>
        </div>
      }
      footer={mine.length > 0 && !needle ? <button type="button" onClick={onShop} className="glass rw-card flex items-center justify-center gap-1.5 px-4 py-3 text-[14px] font-semibold text-accent">Find more in the Shop <ChevronRight className="size-4" /></button> : null}
    />
  );
}
