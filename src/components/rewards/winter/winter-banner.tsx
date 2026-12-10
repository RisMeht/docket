"use client";

import { useRouter } from "next/navigation";
import useSWR from "swr";
import { X } from "@/components/icons";
import { CaneIcon } from "@/components/rewards/winter/cane";
import { fetcher } from "@/lib/types";
import type { RewardsState } from "@/lib/use-rewards";
import { winterOn } from "@/lib/rewards/winter";
import "./winter.css";

/** The small festive way in, on Today and Rewards. Dismissible (saved). */
export function WinterBanner({ balance, onOpen, onHide }: { balance?: number; onOpen: () => void; onHide: () => void }) {
  return (
    <div className="wb-banner">
      <CaneIcon className="size-8" />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block text-[14px] font-semibold">Winter Break is on</span>
        <span className="block truncate text-[12px] text-white/75">{balance != null ? `${balance.toLocaleString()} candy canes · ` : ""}Gift Rush, event quests and a limited shop</span>
      </button>
      <button type="button" onClick={onOpen} className="hidden h-8 shrink-0 items-center rounded-full bg-white px-3 text-[13px] font-semibold text-[#13285a] transition-transform active:scale-95 sm:inline-flex">Open</button>
      <button type="button" onClick={onHide} aria-label="Hide the Winter Break banner" className="grid size-8 shrink-0 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white">
        <X className="size-4" weight="bold" />
      </button>
    </div>
  );
}

type Payload = { state: RewardsState | null; shared: boolean; winter?: boolean };

/** Today's copy: reads the cached rewards payload only (no XP math on
 * Today), so it costs nothing when the event is off. */
export function TodayWinterBanner() {
  const router = useRouter();
  const { data, mutate } = useSWR<Payload>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const w = data?.state?.prefs.winter;
  const today = new Date().toLocaleDateString("en-CA");
  if (!data?.winter || data.shared || !w || w.bannerHidden || data.state?.prefs.enabled === false || !winterOn(today)) return null;
  const hide = () => {
    void mutate((cur) => (cur?.state?.prefs.winter ? { ...cur, state: { ...cur.state, prefs: { ...cur.state.prefs, winter: { ...cur.state.prefs.winter, bannerHidden: true } } } } : cur), { revalidate: false });
    void fetch("/api/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "winter-seen", banner: true }) });
  };
  return (
    <div className="mb-4">
      <WinterBanner onOpen={() => router.push("/rewards?tab=winter")} onHide={hide} />
    </div>
  );
}
