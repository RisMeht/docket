"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Lock } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { HolidayGlyph } from "@/components/rewards/holiday-art";
import { ItemArt } from "@/components/rewards/item-art";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useLastDefined } from "@/lib/use-last-defined";
import { itemById } from "@/lib/rewards/catalog";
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

// One currency: a door's canes are shown as the gems they're worth.
const doorGems = (r: AdventReward) => (r.canes ?? 0) * HOLIDAY.rate + (r.gems ?? 0);
const rewardText = (r: AdventReward) => [r.item ? itemById(r.item)?.name : null, doorGems(r) ? `${doorGems(r)} gems` : null].filter(Boolean).join(" + ");

/** The season at a glance: the extra gems it paid, how you get them, and Let it snow. */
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
            Every day you finish something pays {HOLIDAY.perDay * HOLIDAY.rate} extra gems, plus more for bigger days, up to {HOLIDAY.dayCap * HOLIDAY.rate}. They land in your balance right away, and a door opens here every day until the 24th.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-[20px] bg-overlay-hover px-4 py-3">
          <Gem className="size-9" />
          <div>
            <p className="text-[28px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground">+{h.gems.toLocaleString()}</p>
            <p className="text-[12px] font-semibold text-foreground-muted">{h.gemsToday ? `extra gems · +${h.gemsToday} today` : "extra gems so far"}</p>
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
                <span className="mt-1 text-[11px] font-semibold">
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
                {ADVENT[shown].item ? <ItemArt item={itemById(ADVENT[shown].item!)!} size="md" /> : <Gem className="size-14" />}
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
