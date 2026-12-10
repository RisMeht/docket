"use client";

import { useEffect, useState } from "react";
import { Check, Clock } from "@/components/icons";
import { CaneIcon } from "@/components/rewards/winter/cane";
import { PieceArt, RarityPill, useItemState, type R } from "@/components/rewards/item-card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WINTER_ITEMS, type ShopItem } from "@/lib/rewards/catalog";
import { WINTER_TIERS, tierOf, winterEndsAt } from "@/lib/rewards/winter";
import { useLastDefined } from "@/lib/use-last-defined";
import { cn } from "@/lib/utils";
import "./winter.css";

/** Time left until the end of Jan 4 here, ticking each minute. */
export function useWinterClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const ms = Math.max(0, winterEndsAt(tz) - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d}d ${h}h left` : h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

const TIER_LINE: Record<keyof typeof WINTER_TIERS, string> = { treat: "Treats", gift: "Gifts", goal: "The big one" };

/**
 * The Winter Break shop: its own tab in the Shop and part of the event
 * page. Priced only in candy canes, fixed prices, no random rolls. Every
 * piece stays yours after Jan 4.
 */
export function WinterShop({ r, compact = false }: { r: R; compact?: boolean }) {
  const w = r.winter;
  const s = useItemState(r);
  const clock = useWinterClock();
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = useLastDefined(open);
  if (!w) return null;
  const tiers = (["treat", "gift", "goal"] as const).map((t) => ({ t, items: WINTER_ITEMS.filter((i) => tierOf(i.wb ?? 0) === t) }));
  const owned = WINTER_ITEMS.filter((i) => s.owns(i)).length;

  async function buy(i: ShopItem) {
    setBusy(true);
    const ok = await r.winterBuy(i.id, i.name);
    setBusy(false);
    if (ok) setOpen(null);
  }

  return (
    <section className="flex flex-col gap-3">
      <header className="wb-snowglass px-5 pb-6 pt-5 sm:px-6">
        <span aria-hidden className="wb-hill" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-sky-200">Winter Break shop</p>
            <h2 className="mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.03em] [text-wrap:balance] sm:text-[30px]">Spend your candy canes</h2>
            {!compact && <p className="mt-1 max-w-[44ch] text-[14px] leading-snug text-white/80">Fixed prices, no surprises. Every piece stays yours after the break.</p>}
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="wb-chip"><Clock className="size-3.5" />{clock}</span>
            <span className="wb-chip text-[15px]"><CaneIcon className="size-[18px]" />{w.balance.toLocaleString()}</span>
          </div>
        </div>
        <p className="mt-3 text-[12px] font-semibold text-white/75">{owned} of {WINTER_ITEMS.length} yours</p>
      </header>

      {tiers.map(({ t, items }) => (
        <div key={t} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-foreground">{TIER_LINE[t]}</h3>
            <span className="text-[12px] text-foreground-muted">{WINTER_TIERS[t]} of work</span>
          </div>
          <ul className={cn("grid gap-2", t === "goal" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 @min-[34rem]/rw:grid-cols-3 @min-[52rem]/rw:grid-cols-4")}>
            {items.map((i) => {
              const mine = s.owns(i);
              const can = !mine && w.balance >= (i.wb ?? 0);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => setOpen(i)} className="wb-tile w-full">
                    <span className={cn("wb-stage", t === "goal" && "aspect-[16/9]")}>
                      <PieceArt item={i} avatar={s.avatar} />
                    </span>
                    <span className="flex items-center justify-between gap-2 px-1">
                      <span className="min-w-0 truncate text-[14px] font-semibold text-foreground">{i.name}</span>
                      <RarityPill item={i} compact />
                    </span>
                    <span className="flex items-center justify-between gap-2 px-1 pb-0.5">
                      {mine ? (
                        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400"><Check className="size-3.5" weight="bold" />Yours</span>
                      ) : (
                        <span className={cn("wb-price", !can && "opacity-60")}><CaneIcon />{(i.wb ?? 0).toLocaleString()}</span>
                      )}
                      {!mine && !can && <span className="text-[11px] text-foreground-muted">{((i.wb ?? 0) - w.balance).toLocaleString()} to go</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-sm">
          {shown && (
            <div className="flex flex-col items-center gap-3 pt-1 text-center">
              <span className="wb-stage w-full max-w-[220px]"><PieceArt item={shown} avatar={s.avatar} size="lg" /></span>
              <RarityPill item={shown} />
              <DialogTitle className="text-[22px]">{shown.name}</DialogTitle>
              <DialogDescription>{shown.desc}. Winter Break 2026, yours to keep.</DialogDescription>
              {s.owns(shown) ? (
                <button type="button" onClick={() => void s.wear(shown, !s.wearing(shown)).then(() => setOpen(null))} className="rw-btn w-full">{s.wearing(shown) ? "Take it off" : "Wear it"}</button>
              ) : (
                <button type="button" disabled={busy || w.balance < (shown.wb ?? 0)} onClick={() => void buy(shown)} className="rw-btn inline-flex w-full items-center justify-center gap-1.5 disabled:opacity-50">
                  {w.balance < (shown.wb ?? 0) ? <>Need {((shown.wb ?? 0) - w.balance).toLocaleString()} more <CaneIcon /></> : <>Buy for {(shown.wb ?? 0).toLocaleString()} <CaneIcon /></>}
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
