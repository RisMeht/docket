"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { AvatarStudio } from "@/components/rewards/avatar-studio";
import { CollectionView } from "@/components/rewards/collection-view";
import { ItemCard, ItemSheet, useItemState, type R } from "@/components/rewards/item-card";
import { CollectionPage, ShopView } from "@/components/rewards/shop-view";
import { ArtWearerProvider } from "@/components/rewards/item-art";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ContentTransition } from "@/components/motion/content-transition";
import { SHOP, type ShopItem } from "@/lib/rewards/catalog";
import type { Department } from "@/lib/rewards/shop";

/*
 * Style: one place for how you look on Docket. Three views, one idea each:
 *  - Shop: discover and get pieces (featured and limited collections, this
 *    week's picks, what's new, every department).
 *  - Avatar: the character editor, with saved looks.
 *  - Collection: everything you own, to wear and manage, with your profile
 *    as friends see it, collection progress, and Themes (the same picker as
 *    Customize Docket).
 * Any piece opens the same detail sheet, wherever you tap it.
 */

export type StyleSection = "shop" | "avatar" | "collection";
/** Older links (?s=profile and so on) land in the right place. */
export const STYLE_LEGACY: Record<string, { section: StyleSection; dept?: Department }> = {
  profile: { section: "collection", dept: "profile" },
  docket: { section: "collection", dept: "docket" },
  companion: { section: "collection", dept: "companion" },
};

export function Style({ r, name, initials, section, onSection, embedded = false, dept }: { r: R; name: string; initials: string; section: StyleSection; onSection: (s: StyleSection) => void; embedded?: boolean; dept?: Department }) {
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [page, setPage] = useState<string | null>(null);
  const [tryOn, setTryOn] = useState<ShopItem | null>(null);
  const cleared = useCallback(() => setTryOn(null), []);
  const wearer = useMemo(() => ({ name, avatar: r.avatar, streak: r.progress?.streak ?? 0 }), [name, r.avatar, r.progress?.streak]);

  if (embedded) return <DocketShelf r={r} />;

  const go = (s: StyleSection) => {
    setPage(null);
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
          options={[{ value: "shop", label: "Shop" }, { value: "avatar", label: "Avatar" }, { value: "collection", label: "Collection" }]}
        />
        <ContentTransition id={page ? `page-${page}` : section}>
          {page ? (
            <CollectionPage r={r} id={page} onBack={() => setPage(null)} onOpen={setOpen} />
          ) : section === "shop" ? (
            <ShopView r={r} onOpen={setOpen} onCollection={openCollection} />
          ) : section === "avatar" ? (
            <AvatarStudio r={r} name={name} tryOn={tryOn} onTried={cleared} />
          ) : (
            <CollectionView r={r} name={name} initials={initials} onOpen={setOpen} onEdit={() => go("avatar")} onCollection={openCollection} startDept={dept} />
          )}
        </ContentTransition>
        <ItemSheet
          r={r}
          item={open}
          onClose={() => setOpen(null)}
          onCollection={openCollection}
          onTryOn={(i) => {
            setOpen(null);
            setTryOn(i);
            go("avatar");
          }}
        />
      </div>
    </ArtWearerProvider>
  );
}

/** Inside Customize Docket: your glows, check-off effects and sounds, to
 * wear right there, with a way to the Shop for more. */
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
