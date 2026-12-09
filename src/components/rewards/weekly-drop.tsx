"use client";

/**
 * This week's drop at the top of the Shop: three pieces at a drop price
 * until Monday midnight Pacific, with a live countdown that turns into
 * "Last chance" on the final day (lib/rewards/catalog.ts weeklyDrop).
 */
import { useEffect, useState } from "react";
import { Clock } from "@/components/icons";
import { Grid } from "@/components/rewards/catalog-shell";
import { ItemCard, today, type R } from "@/components/rewards/item-card";
import { WEEKLY_DROP_OFF, weeklyDrop, type ShopItem } from "@/lib/rewards/catalog";
import { cn } from "@/lib/utils";
import "./weekly-drop.css";

/** "2d 4h", "5h 12m", "12m": how long until `at`. */
export function countdown(at: number, now: number): string {
  const ms = Math.max(0, at - now);
  const m = Math.floor(ms / 60_000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function WeeklyDrop({ r, onOpen }: { r: R; onOpen: (i: ShopItem) => void }) {
  const now = useNow();
  const drop = weeklyDrop(today(), now);
  if (!drop.items.length) return null;
  const left = countdown(drop.endsAt, now);
  return (
    <section className={cn("rw-drop", drop.lastChance && "is-last")} aria-labelledby="rw-drop-h">
      <div className="rw-drop-head">
        <div className="min-w-0">
          <p className="rw-drop-eyebrow">{drop.lastChance ? "Last chance" : "Weekly drop"}</p>
          <h3 id="rw-drop-h" className="rw-drop-title">{Math.round(WEEKLY_DROP_OFF * 100)}% off these three, this week only</h3>
        </div>
        <p className="rw-drop-clock" aria-live="off">
          <Clock className="size-4" />
          <span className="tabular-nums">{drop.lastChance ? `Ends in ${left}` : `${left} left`}</span>
        </p>
      </div>
      <Grid>{drop.items.map((i) => <ItemCard key={i.id} r={r} item={i} onOpen={onOpen} />)}</Grid>
    </section>
  );
}
