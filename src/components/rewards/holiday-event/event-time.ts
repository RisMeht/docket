import { useEffect, useState } from "react";
import type { HolidayDrop } from "@/lib/rewards/catalog";

/*
 * The small, shared pieces of the Holiday event (clock, countdown, drop
 * art). Kept apart from the event shop so the Today banner doesn't pull
 * the whole shop (and the avatar drawing behind it) into every page load.
 */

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

const SCENE: Record<string, string> = { "first-snow": "/shop-art/first-snow.svg", fireside: "/shop-art/fireside.svg", "holiday-eve": "/shop-art/holiday-eve.svg", midnight: "/shop-art/midnight.svg" };
export const dropScene = (d: HolidayDrop | null) => (d ? SCENE[d.id] : "/shop-art/winter-night.svg");
