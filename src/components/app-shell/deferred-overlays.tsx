"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";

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
const AdminMessageSheet = dynamic(() => import("@/components/admin-message-sheet").then((m) => m.AdminMessageSheet), { ssr: false });
const AssignmentDeepLink = dynamic(() => import("@/components/assignment/assignment-deep-link").then((m) => m.AssignmentDeepLink), { ssr: false });

export function DeferredOverlays() {
  return (
    <>
      <SpotlightTour />
      <MissingWorkTip />
      <WeekRecap />
      <GuideCeremony />
      <RewardsTour />
      <HolidayWelcome />
      <AnnouncementPopup />
      <Broadcasts />
      <Suspense>
        <AdminMessageSheet />
      </Suspense>
      <AssignmentDeepLink />
    </>
  );
}
