"use client";

import { toast } from "sonner";
import { useRewards } from "@/lib/use-rewards";

/** One tap turns Rewards off everywhere, with an Undo right there. Nothing
 * is lost: XP, gems and streaks are kept for if you turn them back on. */
export function useTurnOffRewards() {
  const r = useRewards();
  return () => {
    void r.setPrefs({ enabled: false });
    toast("Rewards are off", {
      description: "XP, streaks and the shop are hidden. Turn them back on any time in Settings, Rewards.",
      action: { label: "Undo", onClick: () => void r.setPrefs({ enabled: true }) },
      duration: 8000,
    });
  };
}
