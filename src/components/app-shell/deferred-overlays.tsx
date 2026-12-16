"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useState } from "react";
import { useUiEvent } from "@/lib/ui-bus";
import { useMe } from "@/lib/hooks";
import { useFun } from "@/lib/use-fun";

/*
 * Pop-ups that are closed on almost every visit: the tours, tips, recaps,
 * ceremonies, broadcasts and the assignment window. Their code loads right
 * after the page is up instead of before it, so the first screen draws and
 * responds sooner. Each still mounts on every page (they listen for their
 * open events), just a beat later. Ones whose helpers other code imports
 * (focus room, file viewer) stay in the main bundle, since deferring them
 * wouldn't drop any code.
 */
const SpotlightTour = dynamic(() => import("@/components/onboarding/spotlight-tour").then((m) => m.SpotlightTour), { ssr: false });
const MissingWorkTip = dynamic(() => import("@/components/onboarding/missing-work-tip").then((m) => m.MissingWorkTip), { ssr: false });
const WeekRecap = dynamic(() => import("@/components/share/week-recap").then((m) => m.WeekRecap), { ssr: false });
const GuideCeremony = dynamic(() => import("@/components/rewards/guide-ceremony").then((m) => m.GuideCeremony), { ssr: false });
const RewardsTour = dynamic(() => import("@/components/rewards/tour").then((m) => m.RewardsTour), { ssr: false });
const HolidayWelcome = dynamic(() => import("@/components/rewards/holiday-welcome").then((m) => m.HolidayWelcome), { ssr: false });
const AnnouncementPopup = dynamic(() => import("@/components/announcement-popup").then((m) => m.AnnouncementPopup), { ssr: false });
const Broadcasts = dynamic(() => import("@/components/broadcasts").then((m) => m.Broadcasts), { ssr: false });
const ModeSheet = dynamic(() => import("@/components/settings/mode-sheet").then((m) => m.ModeSheet), { ssr: false });
const AdminMessageSheet = dynamic(() => import("@/components/admin-message-sheet").then((m) => m.AdminMessageSheet), { ssr: false });

/** The Rewards tour (and the avatar art it draws) loads when it's asked for. */
function RewardsTourGate() {
  const [asked, setAsked] = useState(false);
  useUiEvent("rewards-tour", () => setAsked(true));
  return asked ? <RewardsTour startOpen /> : null;
}

/** The guide ceremony only loads for the one visit that celebrates. */
function GuideCeremonyGate() {
  const { data: me } = useMe();
  return me?.user?.guideCelebrate ? <GuideCeremony /> : null;
}

/** Mount once the first screen is up and the phone is idle, so launch pop-ups
 * never compete with it (they show a moment later instead). */
function useIdle() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const go = () => setReady(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(go, { timeout: 1800 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(go, 600);
    return () => clearTimeout(t);
  }, []);
  return ready;
}

export function DeferredOverlays() {
  const ready = useIdle();
  const { fun, ask } = useFun();
  return (
    <>
      {fun && <RewardsTourGate />}
      {ready && <>
      <SpotlightTour />
      {ask && <ModeSheet />}
      <MissingWorkTip />
      <WeekRecap />
      <GuideCeremonyGate />
      {fun && <HolidayWelcome />}
      <AnnouncementPopup />
      <Broadcasts />
      <Suspense>
        <AdminMessageSheet />
      </Suspense>
      </>}
    </>
  );
}
