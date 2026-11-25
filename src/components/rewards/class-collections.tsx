"use client";

import { motion } from "framer-motion";
import { Check, Lock } from "@/components/icons";
import { AvatarArt, bustFor } from "@/components/rewards/avatar-art";
import { collectionPieces, SUBJECT_ORDER } from "@/components/rewards/shop-home";
import { AVATAR_ITEMS, type ShopItem } from "@/lib/rewards/catalog";
import { SUBJECTS } from "@/lib/rewards/avatar";
import { cn } from "@/lib/utils";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;

function Piece({ item, earned, r, label, onOpen }: { item: ShopItem; earned: boolean; r: R; label: string; onOpen: (i: ShopItem) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(item)} className={cn("flex w-full flex-col overflow-hidden rounded-[18px] text-left ring-1 ring-[var(--hairline)] transition-transform active:scale-[0.98]", earned ? "bg-surface/80" : "bg-overlay-hover")}>
        <span className="relative block aspect-square">
          <AvatarArt config={{ ...(r.avatar ?? {}), [item.part ?? "hat"]: item.id }} bust={bustFor(item.part ?? "hat", item.id)} className={cn("size-full", !earned && "opacity-45 grayscale")} />
          <span className={cn("absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full text-white", earned ? "bg-success" : "bg-black/55")}>{earned ? <Check className="size-3.5" weight="bold" /> : <Lock className="size-3.5" />}</span>
        </span>
        <span className="px-2.5 pb-2.5 pt-2">
          <span className="block truncate text-[13px] font-semibold text-foreground">{item.name}</span>
          <span className="block truncate text-[12px] text-foreground-muted">{label}</span>
        </span>
      </button>
    </li>
  );
}

/**
 * Pieces you can only earn: one collection per kind of class (finish
 * assignments in your math classes for the Mathletes pieces, and so on) and
 * award pieces from your awards. Counts start when you started Rewards.
 */
export function ClassCollections({ r, onOpen }: { r: R; onOpen: (i: ShopItem) => void }) {
  const awards = AVATAR_ITEMS.filter((i) => i.price <= 0 && i.badge);
  const badges = r.progress!.badges;
  return (
    <>
      <section className="glass rw-card p-4 sm:p-5">
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-foreground">Class collections</h2>
        <p className="mt-1 max-w-[60ch] text-[14px] leading-snug text-foreground-muted">Every kind of class has its own avatar pieces. They can&apos;t be bought or gifted: finish assignments in that kind of class and they&apos;re yours. Counting started when you opened Rewards.</p>
        <div className="mt-4 flex flex-col gap-5">
          {SUBJECT_ORDER.map((s) => {
            const pieces = collectionPieces(s);
            const have = r.earn.subjects[s];
            const max = pieces.at(-1)?.count ?? 1;
            return (
              <div key={s}>
                <div className="mb-2 flex items-center gap-3">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: SUBJECTS[s].color }} />
                  <h3 className="text-[16px] font-semibold text-foreground">{SUBJECTS[s].name}</h3>
                  <span className="text-[13px] tabular-nums text-foreground-muted">{have} finished</span>
                  <span className="ml-auto hidden h-1.5 w-40 overflow-hidden rounded-full bg-overlay-hover-strong sm:block">
                    <motion.span className="block h-full origin-left rounded-full" style={{ background: SUBJECTS[s].color }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, have / max) }} transition={{ duration: 0.6 }} />
                  </span>
                </div>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2.5">
                  {pieces.map((i) => <Piece key={i.id} item={i} r={r} earned={have >= (i.count ?? 0)} label={have >= (i.count ?? 0) ? "Earned" : `${have}/${i.count} finished`} onOpen={onOpen} />)}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="glass rw-card p-4 sm:p-5">
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-foreground">Award pieces</h2>
        <p className="mt-1 text-[14px] text-foreground-muted">Earn the award, wear the piece.</p>
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2.5">
          {awards.map((i) => {
            const b = badges.find((x) => x.id === i.badge);
            const earned = !!b?.earned;
            return <Piece key={i.id} item={i} r={r} earned={earned} label={earned ? "Earned" : b ? `${b.value}/${b.goal} · ${b.name}` : i.desc} onOpen={onOpen} />;
          })}
        </ul>
      </section>
    </>
  );
}
