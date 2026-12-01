"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Pencil } from "@/components/icons";
import { ThemeTab } from "@/components/dashboard/customize-dialog";
import { Flame } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { flameVars, nameStyle } from "@/components/rewards/item-art";
import { ItemCard, rarityOfItem, useItemState, type R } from "@/components/rewards/item-card";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { BANNERS, RARITIES, RARITY, SHOP, collectionScore, itemById, type Rarity, type ShopItem } from "@/lib/rewards/catalog";
import { DEPARTMENTS, RARITY_RANK, SHELVES, allCollections, collectionItems, shelfOf, shopVisible, type Department } from "@/lib/rewards/shop";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Your collection: everything you own, in one place, to look through and
 * wear. The top shows you the way friends see you; below, every piece you
 * have by department (Docket's own department starts with Themes, the same
 * picker as Customize), and how far along each collection you are.
 */

type Dept = Department | "all";

export function CollectionView({ r, name, initials, onOpen, onEdit, onCollection, startDept }: { r: R; name: string; initials: string; onOpen: (i: ShopItem) => void; onEdit: () => void; onCollection: (id: string) => void; startDept?: Department }) {
  const s = useItemState(r);
  const [dept, setDept] = useState<Dept>(startDept ?? "all");
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const mine = useMemo(() => SHOP.filter((i) => s.owns(i) && i.kind !== "theme" && i.kind !== "freeze" && i.kind !== "boost" && i.kind !== "mystery" && i.kind !== "perk" && !!shelfOf(i)), [r.state, s.earnedBadges, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = useMemo(() => SHOP.filter((i) => (shopVisible(i) || s.owns(i)) && !!shelfOf(i)).length, [r.state, r.shopVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = mine
    .filter((i) => dept === "all" || shelfOf(i)?.dept === dept)
    .filter((i) => !rarity || rarityOfItem(i) === rarity)
    .sort((a, b) => Number(s.wearing(b)) - Number(s.wearing(a)) || SHELVES.indexOf(shelfOf(a)!) - SHELVES.indexOf(shelfOf(b)!) || RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)]);
  const byRarity = RARITIES.map((x) => ({ x, n: mine.filter((i) => rarityOfItem(i) === x).length }));
  const cols = allCollections()
    .map((c) => ({ c, items: collectionItems(c.id) }))
    .filter(({ items }) => items.length > 0)
    .map(({ c, items }) => ({ c, items, have: items.filter(s.owns).length }))
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.items.length - a.have / a.items.length);

  const p = r.progress!;
  const eq = r.equipped;
  const title = eq.title ? itemById(eq.title)?.name : p.levelTitle;

  return (
    <div className="flex flex-col gap-6">
      {/* You, the way friends and your league see you. */}
      <section className="glass rw-card relative isolate grid overflow-hidden @min-[44rem]/rw:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative flex flex-col items-center pb-5 text-center">
          <span aria-hidden className="block h-[88px] w-full" style={{ background: eq.banner ? BANNERS[eq.banner] : "color-mix(in srgb, var(--accent) 22%, transparent)", maskImage: "linear-gradient(to bottom, #000 35%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 35%, transparent)" }} />
          <RewardAvatar initials={initials} icon={eq.icon} frame={eq.frame} avatar={r.avatarPic ? s.avatar : null} className="-mt-12 size-[104px] text-[32px] shadow-[var(--lg-shadow-2)]" />
          <p className="mt-3 max-w-[90%] truncate text-[24px] font-bold tracking-[-0.03em] text-foreground" style={nameStyle(eq.namestyle)}>{name.split(" ")[0] || "You"}</p>
          <p className="text-[13px] text-foreground-muted">{title} · Level {p.level}</p>
          <span className="mt-2.5 flex items-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] px-3 py-1 text-[14px] font-semibold tabular-nums text-foreground" style={eq.flame ? flameVars(eq.flame) : undefined}>
            <Flame state={p.streak ? "lit" : "out"} className="h-4 w-3" /> {p.streak} day streak
          </span>
          <button type="button" onClick={onEdit} className="rw-btn rw-btn-ghost mt-4 h-10 px-4 text-[14px]"><Pencil className="size-4" /> Edit character</button>
        </div>
        <div className="flex flex-col justify-center gap-4 border-t border-[var(--lg-hairline)] p-5 @min-[44rem]/rw:border-l @min-[44rem]/rw:border-t-0">
          <div>
            <p className="text-[13px] font-semibold text-foreground-muted">Collected</p>
            <p className="text-[36px] font-bold leading-none tracking-[-0.04em] tabular-nums text-foreground">{mine.length}<span className="text-[18px] text-foreground-muted"> of {total}</span></p>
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
      </section>

      {cols.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="px-1 text-[20px] font-bold tracking-[-0.025em] text-foreground">Collections</h2>
          <ul className="sx-strip -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&_.sx-col-row]:glass">
            {cols.map(({ c, items, have }) => (
              <li key={c.id} className="w-[220px] shrink-0 snap-start">
                <button type="button" onClick={() => onCollection(c.id)} className="sx-col-row flex w-full flex-col gap-2 rounded-[20px] p-3 text-left" style={{ "--c1": c.color, "--c2": c.color2 } as React.CSSProperties}>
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-[20px] font-bold tracking-[-0.025em] text-foreground">Yours</h2>
          <div className="flex gap-1">
            {RARITIES.map((x) => (
              <button key={x} type="button" aria-pressed={rarity === x} aria-label={`Only ${RARITY[x].label}`} title={RARITY[x].label} onClick={() => setRarity((v) => (v === x ? null : x))} className={cn("sx-rarity-filter grid size-8 place-items-center rounded-full", `rarity-${x}`, rarity === x && "sx-on")}>
                <span className="sx-rarity-gem" />
              </button>
            ))}
          </div>
        </div>
        <SlidingSegment fill label="Show" value={dept} onChange={setDept} className="glass w-full p-1 @min-[44rem]/rw:max-w-[640px]" itemClassName="px-2 py-2 text-[14px] whitespace-nowrap" options={[{ value: "all" as Dept, label: "All" }, ...DEPARTMENTS.map((d) => ({ value: d.id as Dept, label: d.id === "companion" ? "Pets" : d.label }))]} />
        {dept === "docket" && (
          <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.snappy} className="glass rw-card p-4">
            <p className="mb-1 text-[17px] font-semibold text-foreground">Theme</p>
            <p className="mb-4 text-[13px] text-foreground-muted">Wallpaper, light or dark, and accent. It&apos;s the same setting as in Customize Docket.</p>
            <ThemeTab />
          </motion.section>
        )}
        {shown.length ? (
          <ul className="glass rw-card grid grid-cols-2 gap-2.5 p-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[60rem]/rw:grid-cols-5 @min-[76rem]/rw:grid-cols-6">
            {shown.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}
          </ul>
        ) : (
          <div className="glass rw-card flex flex-col items-center gap-2 px-6 py-10 text-center">
            <p className="text-[17px] font-semibold text-foreground">{rarity ? `No ${RARITY[rarity].label} pieces here yet` : "Nothing here yet"}</p>
            <p className="max-w-[36ch] text-[14px] text-foreground-muted">Pieces you get in the Shop, earn with awards or unlock with classwork show up here, ready to wear.</p>
          </div>
        )}
      </section>
    </div>
  );
}
