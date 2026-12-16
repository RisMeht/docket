"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { preload } from "react-dom";
import useSWR from "swr";
import { X } from "@/components/icons";
import { Fluent } from "@/components/rewards/fluent";
import { dropScene, timeLeft, useNow } from "@/components/rewards/holiday-event/event-time";
import { liveHolidayDrop } from "@/lib/rewards/catalog";
import { eventOn } from "@/lib/rewards/holiday-event";
import { fetcher } from "@/lib/types";
import type { RewardsState } from "@/lib/use-rewards";
import "./holiday.css";
import { useBannerTurn } from "@/lib/today-banners";

const noop = () => () => {};

/** The small festive way in, on Today and Rewards. Dismissible (saved). */
export function EventBanner({ earned, onOpen, onHide }: { earned?: number; onOpen: () => void; onHide: () => void }) {
  const now = useNow();
  const drop = liveHolidayDrop(now);
  // The art is the largest thing on Today: fetch it with the page, not after the CSS.
  preload(dropScene(drop), { as: "image", fetchPriority: "high" });
  return (
    <div className="wb-banner" style={{ backgroundImage: `url(${dropScene(drop)})` }}>
      <span aria-hidden className="wb-banner-shade" />
      <Fluent name="christmas-tree" className="size-9 shrink-0" />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block text-[14px] font-semibold">The Holiday event is on</span>
        {/* A countdown: the hour can tick over between the server render and
            hydration; accept that one-step difference instead of repainting
            the whole page (it updates on the next tick). */}
        <span className="block truncate text-[12px] text-white/80" suppressHydrationWarning>
          {drop ? `${drop.name} drop · leaves in ${timeLeft(new Date(`${drop.ends}T08:00:00Z`).getTime() - now)}` : "Gift Rush, event quests and the holiday collection"}
          {earned ? ` · ${earned.toLocaleString()} gems earned` : ""}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="hidden h-8 shrink-0 items-center rounded-full bg-white px-3 text-[13px] font-semibold text-[#13285a] transition-transform active:scale-95 sm:inline-flex">Open</button>
      <button type="button" onClick={onHide} aria-label="Hide the Holiday event banner" className="grid size-8 shrink-0 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white">
        <X className="size-4" weight="bold" />
      </button>
    </div>
  );
}

type Payload = { state: RewardsState | null; shared: boolean; event?: boolean };

/** Today's copy: reads the cached rewards payload only (no XP math on
 * Today), so it costs nothing when the event is off. */
export function TodayEventBanner() {
  const router = useRouter();
  const { data, mutate } = useSWR<Payload>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const w = data?.state?.prefs.winter;
  const today = new Date().toLocaleDateString("en-CA");
  // Not during hydration: the server never has the rewards payload, and
  // claiming a banner place there would put a "1 more" row in the first
  // client render that the server's HTML doesn't have (hydration error).
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const on = hydrated && !!data?.event && !data.shared && !!w && !w.bannerHidden && data.state?.prefs.enabled !== false && eventOn(today);
  const turn = useBannerTurn("holiday", on);
  if (!on || !turn) return null;
  const hide = () => {
    void mutate((cur) => (cur?.state?.prefs.winter ? { ...cur, state: { ...cur.state, prefs: { ...cur.state.prefs, winter: { ...cur.state.prefs.winter, bannerHidden: true } } } } : cur), { revalidate: false });
    void fetch("/api/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "event-seen", banner: true }) });
  };
  return (
    <div className="mt-3">
      <EventBanner onOpen={() => router.push("/rewards?tab=event")} onHide={hide} />
    </div>
  );
}
