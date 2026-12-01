"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { Customize, type Group } from "@/components/rewards/customize";
import { CollectionView } from "@/components/rewards/collection-view";
import { ItemCard, ItemSheet, useItemState, type R } from "@/components/rewards/item-card";
import { CollectionPage, ShopView } from "@/components/rewards/shop-view";
import { ArtWearerProvider } from "@/components/rewards/item-art";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ContentTransition } from "@/components/motion/content-transition";
import { SHOP, type ShopItem } from "@/lib/rewards/catalog";
import type { Department } from "@/lib/rewards/shop";

/*
 * Style: everything about how you look on Docket, as three places with one
 * job each (Gimkit's Shop and Locker, Wayground's Qbit editor):
 *  - Shop: find and get pieces. Every cosmetic is sold here and only here.
 *  - Locker: everything you own, and nothing you don't. Tap to equip.
 *  - Customize: put a look together from what you own (character, profile
 *    and Docket itself), see it live, save it.
 * One inventory underneath: buy in the Shop, it's in your Locker and in
 * Customize at once; equip anywhere, it shows everywhere.
 */

export type StyleSection = "shop" | "locker" | "customize";
/** Older links (?s=avatar, ?s=collection and so on) land in the right place. */
export const STYLE_LEGACY: Record<string, { section: StyleSection; dept?: Department; group?: Group }> = {
  avatar: { section: "customize", group: "character" },
  collection: { section: "locker" },
  profile: { section: "customize", group: "profile" },
  docket: { section: "customize", group: "docket" },
  companion: { section: "locker", dept: "companion" },
};

export function Style({ r, name, initials, section, onSection, embedded = false, dept, group }: { r: R; name: string; initials: string; section: StyleSection; onSection: (s: StyleSection) => void; embedded?: boolean; dept?: Department; group?: Group }) {
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [page, setPage] = useState<string | null>(null);
  const [browse, setBrowse] = useState<string | null>(null);
  const [studio, setStudio] = useState<{ group: Group } | undefined>(group ? { group } : undefined);
  const wearer = useMemo(() => ({ name, avatar: r.avatar, streak: r.progress?.streak ?? 0 }), [name, r.avatar, r.progress?.streak]);
  const toShop = useCallback(
    (shelf?: string) => {
      setPage(null);
      setBrowse(shelf ?? null);
      onSection("shop");
    },
    [onSection]
  );

  if (embedded) return <DocketShelf r={r} />;

  const go = (s: StyleSection) => {
    setPage(null);
    setBrowse(null);
    onSection(s);
  };
  const openCollection = (id: string) => {
    setOpen(null);
    setPage(id);
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  };

  return (
    <ArtWearerProvider value={wearer}>
      <div className="flex flex-col gap-5">
        <SlidingSegment
          fill
          label="Style"
          value={section}
          onChange={go}
          className="glass w-full p-1 @min-[44rem]/rw:max-w-[460px]"
          itemClassName="px-2 py-2 text-[14px]"
          options={[{ value: "shop", label: "Shop" }, { value: "locker", label: "Collection" }, { value: "customize", label: "Edit look" }]}
        />
        <ContentTransition id={page ? `page-${page}` : `${section}-${browse ?? ""}`}>
          {page ? (
            <CollectionPage r={r} id={page} onBack={() => setPage(null)} onOpen={setOpen} />
          ) : section === "shop" ? (
            <ShopView r={r} onOpen={setOpen} onCollection={openCollection} browse={browse} />
          ) : section === "customize" ? (
            <Customize key={studio?.group ?? "c"} r={r} name={name} initials={initials} start={studio} onShop={toShop} onOpen={setOpen} />
          ) : (
            <CollectionView r={r} onOpen={setOpen} onCustomize={() => go("customize")} onCollection={openCollection} onShop={() => go("shop")} startDept={dept} />
          )}
        </ContentTransition>
        <ItemSheet
          r={r}
          item={open}
          onClose={() => setOpen(null)}
          onCollection={openCollection}
          onCustomize={() => {
            setOpen(null);
            setStudio({ group: "character" });
            go("customize");
          }}
        />
      </div>
    </ArtWearerProvider>
  );
}

/** Inside Customize Docket: your glows, check-off effects and sounds, to
 * equip right there, with a way to the Shop for more. */
function DocketShelf({ r }: { r: R }) {
  const s = useItemState(r);
  const [open, setOpen] = useState<ShopItem | null>(null);
  const mine = SHOP.filter((i) => (i.kind === "glow" || i.kind === "effect" || i.kind === "sound") && s.owns(i));
  return (
    <div className="flex flex-col gap-3">
      {mine.length ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {mine.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={setOpen} dense />)}
        </ul>
      ) : (
        <p className="rounded-[16px] bg-[var(--lg-fill-platter)] px-4 py-3 text-[14px] text-foreground-muted">Glows, check-off effects and sounds you get show up here.</p>
      )}
      <Link href="/rewards?tab=style&s=shop" className="flex items-center justify-between rounded-[16px] bg-[var(--lg-fill-platter)] px-4 py-3 text-[14px] font-semibold text-accent">
        Find more in the Shop <ChevronRight className="size-4" />
      </Link>
      <ItemSheet r={r} item={open} onClose={() => setOpen(null)} />
    </div>
  );
}
