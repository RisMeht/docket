"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Lock } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { PieceArt, RarityPill, useItemState, type R } from "@/components/rewards/item-card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { HOLIDAY_DROPS, HOLIDAY_EVENT_ITEMS, holidayDropOf, itemById, liveHolidayDrop, nextHolidayDrop, type HolidayDrop, type ShopItem } from "@/lib/rewards/catalog";
import { eventEndsAt } from "@/lib/rewards/holiday-event";
import { useLastDefined } from "@/lib/use-last-defined";
import { cn } from "@/lib/utils";
import "./holiday.css";

const at = (day: string) => new Date(`${day}T08:00:00Z`).getTime();

/** Ticks once a minute. */
export function useNow(every = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

export function timeLeft(ms: number) {
  ms = Math.max(0, ms);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Time left in the event (the end of Jan 4 where you are). */
export function useEventClock() {
  const now = useNow();
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  return `${timeLeft(eventEndsAt(tz) - now)} left`;
}

const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const live = (i: ShopItem) => itemById(i.id) ?? i;
const dropItems = (d: HolidayDrop) => HOLIDAY_EVENT_ITEMS.filter((i) => i.week === d.week).map(live);
const CORE = () => HOLIDAY_EVENT_ITEMS.filter((i) => !i.week && !i.hidden).map(live);
const SCENE: Record<string, string> = { "first-snow": "/shop-art/first-snow.svg", fireside: "/shop-art/fireside.svg", "holiday-eve": "/shop-art/holiday-eve.svg", midnight: "/shop-art/midnight.svg" };
// The banner leads, full width, with the smaller pieces in a row under it.
const bannerFirst = (l: ShopItem[]) => [...l].sort((a, b) => Number(b.kind === "banner") - Number(a.kind === "banner"));
export const dropScene = (d: HolidayDrop | null) => (d ? SCENE[d.id] : "/shop-art/winter-night.svg");

/**
 * The Holiday event shop, in gems like the rest of the Shop: a limited drop
 * of 4 new pieces every Monday (gone the next Monday), a peek at the next
 * one, and the collection that stays all event. Everything you get is yours
 * to keep.
 */
export function EventShop({ r, compact = false }: { r: R; compact?: boolean }) {
  const s = useItemState(r);
  const now = useNow();
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = useLastDefined(open);
  if (!r.event) return null;
  const drop = liveHolidayDrop(now);
  const next = nextHolidayDrop(now);
  const past = HOLIDAY_DROPS.filter((d) => now >= at(d.ends));
  const core = CORE();
  const all = HOLIDAY_EVENT_ITEMS.filter((i) => !i.hidden);
  const owned = all.filter((i) => s.owns(i)).length;
  const balance = r.balance;

  async function buy(i: ShopItem) {
    setBusy(true);
    await r.buy(i.id, i.name);
    setBusy(false);
  }

  const tile = (i: ShopItem, opts: { limited?: boolean; gone?: boolean } = {}) => {
    const mine = s.owns(i);
    const wide = i.kind === "banner";
    return (
      <li key={i.id} className={cn(wide && "col-span-full")}>
        <button type="button" onClick={() => setOpen(i)} className={cn("wb-tile h-full w-full", `rarity-${i.rarity ?? "common"}`, opts.gone && !mine && "opacity-55")}>
          <span className={cn("wb-stage", wide && "aspect-[2/1] @min-[40rem]/rw:aspect-[3/1]")}>
            {wide ? <span className="absolute inset-0 grid [&>*]:size-full"><PieceArt item={i} avatar={s.avatar} /></span> : <PieceArt item={i} avatar={s.avatar} />}
            {opts.limited && <span className="wb-ribbon">Limited</span>}
            {mine && <span className="wb-owned"><Check className="size-3" weight="bold" /></span>}
          </span>
          <span className="flex items-center justify-between gap-2 px-1">
            <span className="min-w-0 truncate text-[14px] font-semibold text-foreground">{i.name}</span>
            <RarityPill item={i} compact />
          </span>
          <span className="flex items-center justify-between gap-2 px-1 pb-0.5">
            {mine ? (
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">Yours</span>
            ) : opts.gone ? (
              <span className="text-[12px] font-semibold text-foreground-muted">Gone for good</span>
            ) : (
              <span className={cn("wb-price", balance < i.price && "opacity-60")}><Gem className="size-4" />{i.price.toLocaleString()}</span>
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <section className="flex flex-col gap-4">
      {/* This week's drop */}
      {drop && (
        <div className="wb-drop" style={{ ["--drop-a" as string]: drop.color, ["--drop-b" as string]: drop.color2 }}>
          <div className="wb-drop-head" style={{ backgroundImage: `url(${dropScene(drop)})` }}>
            <span aria-hidden className="wb-drop-shade" />
            <div className="relative flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <span className="wb-chip"><span className="wb-live" />Week {drop.week} of 4 · Limited drop</span>
                <h3 className="mt-2 text-[28px] font-bold leading-none tracking-[-0.035em] sm:text-[32px]">{drop.name}</h3>
                <p className="mt-1.5 max-w-[42ch] text-[14px] leading-snug text-white/85">{drop.tagline}</p>
              </div>
              <span className="wb-chip"><Clock className="size-3.5" />Leaves in {timeLeft(at(drop.ends) - now)}</span>
            </div>
          </div>
          <ul className="grid grid-cols-3 gap-2 p-2">
            {bannerFirst(dropItems(drop)).map((i) => tile(i, { limited: true }))}
          </ul>
        </div>
      )}

      {/* The next drop, under wraps */}
      {next && (
        <div className="wb-next">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Next drop · {shortDay(next.starts)}</p>
            <p className="mt-0.5 text-[17px] font-semibold tracking-[-0.02em] text-foreground">{next.name}</p>
            <p className="text-[13px] text-foreground-muted">4 new pieces, out in {timeLeft(at(next.starts) - now)}</p>
          </div>
          <ul className="flex gap-1.5">
            {dropItems(next).map((i) => (
              <li key={i.id} className="wb-mystery"><span className="wb-mystery-art"><PieceArt item={i} avatar={s.avatar} /></span><Lock className="relative size-4 text-white" /></li>
            ))}
          </ul>
        </div>
      )}

      {/* The collection, all event long */}
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h3 className="text-[18px] font-bold tracking-[-0.03em] text-foreground">The holiday collection</h3>
          <span className="text-[12px] font-semibold text-foreground-muted">{owned} of {all.length} yours</span>
        </div>
        {!compact && <p className="-mt-1 px-1 text-[13px] text-foreground-muted">Sold until January 4. Fixed prices, no random rolls, and every piece stays yours.</p>}
        <div className="wb-progress" role="meter" aria-label="Holiday pieces collected" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={owned}>
          <span style={{ width: `${(owned / all.length) * 100}%` }} />
        </div>
        <ul className="mt-1 grid grid-cols-2 gap-2 @min-[34rem]/rw:grid-cols-3 @min-[52rem]/rw:grid-cols-4">
          {bannerFirst(core).map((i) => tile(i))}
        </ul>
      </div>

      {past.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="px-1 text-[16px] font-semibold tracking-[-0.02em] text-foreground">Past drops</h3>
          {past.map((d) => (
            <div key={d.id}>
              <p className="mb-1.5 px-1 text-[12px] font-semibold text-foreground-muted">{d.name}</p>
              <ul className="grid grid-cols-3 gap-2">{bannerFirst(dropItems(d)).map((i) => tile(i, { gone: true }))}</ul>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-sm">
          {shown && <PieceSheet item={shown} r={r} s={s} busy={busy} now={now} onBuy={() => void buy(shown)} onDone={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function PieceSheet({ item, r, s, busy, now, onBuy, onDone }: { item: ShopItem; r: R; s: ReturnType<typeof useItemState>; busy: boolean; now: number; onBuy: () => void; onDone: () => void }) {
  const d = holidayDropOf(item.week);
  const mine = s.owns(item);
  const ended = !!item.ends && now >= at(item.ends);
  const soon = !!item.starts && now < at(item.starts);
  const short = item.price - r.balance;
  const when = d ? (ended ? `From the ${d.name} drop. It won't be sold again.` : soon ? `Comes out with the ${d.name} drop.` : `${d.name} drop. Leaves in ${timeLeft(at(item.ends!) - now)} and won't come back.`) : "Holiday event 2026. Sold until January 4.";
  return (
    <div className="flex flex-col items-center gap-3 pt-1 text-center">
      <span className={cn("wb-stage w-full", item.kind === "banner" ? "aspect-[2/1]" : "max-w-[220px]")}>{item.kind === "banner" ? <span className="absolute inset-0 grid [&>*]:size-full"><PieceArt item={item} avatar={s.avatar} size="lg" /></span> : <PieceArt item={item} avatar={s.avatar} size="lg" />}</span>
      <RarityPill item={item} />
      <DialogTitle className="text-[22px]">{item.name}</DialogTitle>
      <DialogDescription>{item.desc}. {when}</DialogDescription>
      {mine ? (
        <button type="button" onClick={() => void s.wear(item, !s.wearing(item)).then(onDone)} className="rw-btn w-full">{s.wearing(item) ? "Take it off" : item.kind === "icon" ? "Use as my picture" : "Wear it"}</button>
      ) : ended || soon ? null : (
        <button type="button" disabled={busy || short > 0} onClick={onBuy} className="rw-btn inline-flex w-full items-center justify-center gap-1.5 disabled:opacity-50">
          {short > 0 ? <>{short.toLocaleString()} more <Gem className="size-4" /> to go</> : <>Get it for {item.price.toLocaleString()} <Gem className="size-4" /></>}
        </button>
      )}
      {mine && item.kind === "icon" && <p className="-mt-1 text-[12px] text-foreground-muted">Shows instead of your character. Switch back any time in Edit look, Picture.</p>}
    </div>
  );
}
