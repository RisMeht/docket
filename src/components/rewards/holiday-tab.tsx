"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Lock } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { HolidayGlyph } from "@/components/rewards/holiday-art";
import { ItemArt, fillsStage, rarityClass, rarityName } from "@/components/rewards/item-art";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useLastDefined } from "@/lib/use-last-defined";
import { WINTER_MARKET, itemById, type ShopItem } from "@/lib/rewards/catalog";
import { ADVENT, HOLIDAY, type AdventReward } from "@/lib/rewards/holiday";
import { playFx } from "@/lib/rewards/fx";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;

/** The candy cane, at text size, for prices and the wallet. */
export function Cane({ className }: { className?: string }) {
  return <HolidayGlyph art="candycane" className={cn("inline-block size-[1.1em] shrink-0 align-[-0.15em]", className)} />;
}

const rewardText = (r: AdventReward) =>
  [r.item ? itemById(r.item)?.name : null, r.canes ? `${r.canes} canes` : null, r.gems ? `${r.gems} gems` : null].filter(Boolean).join(" + ");

/** The season's wallet: canes, how you get them, and Let it snow. */
export function HolidayHero({ r, initials }: { r: R; initials: string }) {
  const h = r.holiday!;
  void initials;
  return (
    <section className="reward-glass reward-hero relative overflow-hidden rounded-[28px] p-5 sm:p-6" style={{ ["--hero" as string]: "#dc2626" }}>
      <div className="relative flex flex-wrap items-center gap-5">
        <div className="min-w-[220px] flex-1">
          <p className="text-[13px] font-semibold text-foreground-muted">{h.preview ? "Preview. Starts Dec 1 for everyone" : `${h.daysLeft} ${h.daysLeft === 1 ? "day" : "days"} left`}</p>
          <h2 className="mt-1 text-[30px] font-bold leading-none tracking-[-0.04em] text-foreground sm:text-[36px]">Happy holidays</h2>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-snug text-foreground-muted">
            Finish work to earn candy canes: {HOLIDAY.perDay} for any day you get something done, plus more for bigger days. Spend them in the Winter Market. Any left on Jan 5 turn into gems.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-[20px] bg-overlay-hover px-4 py-3">
          <Cane className="size-9" />
          <div>
            <p className="text-[28px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground">{h.balance.toLocaleString()}</p>
            <p className="text-[12px] font-semibold text-foreground-muted">{h.today ? `+${h.today} today` : "candy canes"}</p>
          </div>
        </div>
      </div>
      <label className="relative mt-4 flex items-center justify-between gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-2.5">
        <span>
          <span className="block text-[14px] font-semibold text-foreground">Let it snow</span>
          <span className="block text-[12px] text-foreground-muted">Gentle snow over your background. Off in calm mode.</span>
        </span>
        <Switch checked={r.prefs.snow ?? r.prefs.xmas !== false} onCheckedChange={(v) => void r.setSnow(v)} aria-label="Let it snow" />
      </label>
      <label className="relative mt-2 flex items-center justify-between gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-2.5">
        <span>
          <span className="block text-[14px] font-semibold text-foreground">Christmas mode</span>
          <span className="block text-[12px] text-foreground-muted">String lights, festive colors and holiday touches across Docket.</span>
        </span>
        <Switch checked={r.prefs.xmas !== false} onCheckedChange={(v) => void r.setPrefs({ xmas: v })} aria-label="Christmas mode" />
      </label>
    </section>
  );
}

/** 24 doors. A weekday door opens if you finished something that day;
 * weekend doors are always free. */
export function Advent({ r }: { r: R }) {
  const doors = r.holiday!.doors;
  const [opened, setOpened] = useState<number | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = doors.filter((d) => d.state === "ready").length;
  // Before Dec 1 (admins and the test site): look, don't claim.
  const peek = !!r.holiday!.preview;
  async function open(n: number, el: HTMLElement) {
    if (busy) return;
    setBusy(true);
    const ok = await r.openDoor(n);
    setBusy(false);
    if (ok) {
      const b = el.getBoundingClientRect();
      playFx("fx-snowfall", b.left + b.width / 2, b.top + b.height / 2);
      setOpened(n);
    }
  }
  const shown = useLastDefined(opened);
  return (
    <section className="reward-glass rounded-[26px] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[20px] font-bold tracking-[-0.03em] text-foreground">Advent calendar</h2>
          <p className="text-[13px] text-foreground-muted">{peek ? "A preview: doors open on December 1. Tap any door to peek at what's behind it." : "One door a day until the 24th. Get something done that day to open it. Weekends are free."}</p>
        </div>
        {ready > 0 && <span className="rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">{ready} ready to open</span>}
      </div>
      <ol className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {doors.map((d) => {
          const can = d.state === "ready";
          const look = peek && d.state === "locked";
          return (
            <li key={d.n}>
              <button
                type="button"
                disabled={!(can || look) || busy}
                onClick={(e) => {
                  if (look) {
                    setPeeking(true);
                    setOpened(d.n);
                  } else void open(d.n, e.currentTarget);
                }}
                title={d.state === "claimed" ? rewardText(d.reward) : d.state === "missed" ? "This door stayed shut" : d.state === "today" ? "Finish something today to open it" : undefined}
                className={cn(
                  "advent-door relative flex aspect-square w-full flex-col items-center justify-center rounded-[16px] text-center transition-transform",
                  can && "advent-ready active:scale-95",
                  d.state === "claimed" && "advent-open",
                  (d.state === "missed" || d.state === "locked") && "opacity-55",
                )}
              >
                <span className="text-[20px] font-bold tabular-nums leading-none">{d.n}</span>
                <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.06em]">
                  {d.state === "claimed" ? <Check className="mx-auto size-3.5" weight="bold" /> : d.state === "ready" ? "Open" : d.state === "today" ? "Today" : d.state === "locked" ? <Lock className="mx-auto size-3" /> : "Missed"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <Dialog open={opened !== null} onOpenChange={(v) => { if (!v) { setOpened(null); setPeeking(false); } }}>
        <DialogContent className="max-w-xs text-center">
          {shown != null && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: 0.4, ease: CALM_EASE }} className="grid size-28 place-items-center rounded-[28px] bg-overlay-hover">
                {ADVENT[shown].item ? <ItemArt item={itemById(ADVENT[shown].item!)!} size="md" /> : ADVENT[shown].gems ? <Gem className="size-14" /> : <Cane className="size-14" />}
              </motion.div>
              <DialogTitle className="mt-2 text-[22px]">Door {shown}</DialogTitle>
              <DialogDescription>{rewardText(ADVENT[shown])}</DialogDescription>
              {peeking && <p className="rounded-full bg-overlay-hover px-3 py-1.5 text-[12px] font-semibold text-foreground-muted">Preview. Opens December {shown}, nothing is claimed.</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Holiday pieces for candy canes. */
export function WinterMarket({ r, initials }: { r: R; initials: string }) {
  const [pick, setPick] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = useLastDefined(pick);
  const balance = r.holiday!.balance;
  const groups: { title: string; kinds: ShopItem["kind"][] }[] = [
    { title: "Your profile", kinds: ["icon", "frame", "banner", "namestyle", "title", "flame"] },
    { title: "Celebrations", kinds: ["effect", "sound"] },
    { title: "Companions", kinds: ["pet"] },
  ];
  async function buy(i: ShopItem) {
    setBusy(true);
    const ok = await r.holidayBuy(i.id, i.name);
    setBusy(false);
    if (ok) setPick(null);
  }
  return (
    <>
      {groups.map((g) => {
        const items = WINTER_MARKET.filter((i) => g.kinds.includes(i.kind));
        return (
          <section key={g.title} className="reward-glass rounded-[26px] p-3 sm:p-4">
            <h2 className="px-1 pb-3 pt-1 text-[18px] font-bold tracking-[-0.02em] text-foreground">{g.title}</h2>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {items.map((i) => {
                const owned = r.owns(i.id);
                return (
                  <li key={i.id}>
                    <button type="button" onClick={() => setPick(i)} className={cn("shop-card flex h-full w-full flex-col text-left", rarityClass(i))}>
                      <span className={cn("shop-card-stage relative grid h-28 place-items-center overflow-hidden", fillsStage(i) && "p-0")}>
                        <ItemArt still item={i} size="md" initials={initials} icon={r.equipped.icon} />
                        {owned && <Check className="absolute right-2 top-2 size-4 text-[var(--rar)]" weight="bold" />}
                      </span>
                      <span className="px-2.5 pb-2.5 pt-2">
                        <span className="block truncate text-[13px] font-semibold text-foreground">{i.name}</span>
                        <span className="flex items-center gap-1 text-[12px] font-semibold tabular-nums text-foreground-muted">
                          {owned ? "Owned" : <><Cane />{i.canes}</>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <Dialog open={!!pick} onOpenChange={(v) => !v && setPick(null)}>
        <DialogContent className="max-w-sm">
          {shown && (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className={cn("shop-card-stage grid h-40 w-full place-items-center overflow-hidden rounded-[22px]", rarityClass(shown), fillsStage(shown) && "p-0")}>
                <ItemArt item={shown} size="lg" initials={initials} icon={r.equipped.icon} />
              </div>
              <DialogTitle className="text-[22px]">{shown.name}</DialogTitle>
              <DialogDescription>{shown.desc}. {rarityName(shown)}, holiday only.</DialogDescription>
              {r.owns(shown.id) ? (
                <p className="rounded-full bg-success-soft px-4 py-2 text-[14px] font-semibold text-success">It&apos;s yours. Wear it from Shop, Yours.</p>
              ) : (
                <button type="button" disabled={busy || balance < shown.canes! || !!r.holiday?.preview} onClick={() => void buy(shown)} className="glass-tint flex min-h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-60">
                  {r.holiday?.preview ? "Opens December 1" : balance < shown.canes! ? `${shown.canes! - balance} more canes` : <>Get it for <Cane /> {shown.canes}</>}
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
