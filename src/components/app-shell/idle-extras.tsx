"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useFun } from "@/lib/use-fun";

// Nothing here is needed for the first paint: snow, reward effects, the XP
// watcher, background warmups, pull to refresh. They load once the page is
// idle, so a phone spends its first second drawing the page instead.
const FxLayer = dynamic(() => import("@/components/rewards/fx-layer").then((m) => m.FxLayer), { ssr: false });
const SnowLayer = dynamic(() => import("@/components/rewards/snow-layer").then((m) => m.SnowLayer), { ssr: false });
const XpWatcher = dynamic(() => import("@/components/rewards/xp-watcher").then((m) => m.XpWatcher), { ssr: false });
const ActivityPing = dynamic(() => import("@/components/activity-ping").then((m) => m.ActivityPing), { ssr: false });
const ReferralClaim = dynamic(() => import("@/components/referral-claim").then((m) => m.ReferralClaim), { ssr: false });
const IcsWarmup = dynamic(() => import("@/components/calendar/ics-warmup").then((m) => m.IcsWarmup), { ssr: false });
const SubmissionsWarmup = dynamic(() => import("@/components/assignment/submissions-warmup").then((m) => m.SubmissionsWarmup), { ssr: false });
const GoogleTasksWarmup = dynamic(() => import("@/components/settings/google-tasks-warmup").then((m) => m.GoogleTasksWarmup), { ssr: false });
const PullToRefresh = dynamic(() => import("@/components/pull-to-refresh").then((m) => m.PullToRefresh), { ssr: false });

export function IdleExtras() {
  const [ready, setReady] = useState(false);
  // Reward effects, snow and XP toasts are Fun only: in Simple their code
  // never loads (lib/fun-mode.ts).
  const { fun } = useFun();
  useEffect(() => {
    const go = () => setReady(true);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const t = setTimeout(go, 1200);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  return (
    <>
      <ActivityPing />
      <ReferralClaim />
      {fun && <><FxLayer /><SnowLayer /><XpWatcher /></>}
      <IcsWarmup />
      <SubmissionsWarmup />
      <GoogleTasksWarmup />
      <PullToRefresh />
    </>
  );
}
