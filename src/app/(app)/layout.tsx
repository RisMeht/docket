import { ChristmasMode } from "@/components/christmas-mode";
import { HolidayWelcome } from "@/components/rewards/holiday-welcome";
import { SnowLayer } from "@/components/rewards/snow-layer";
import { CanvasTokenBar } from "@/components/canvas-token-bar";
import { FocusRoom } from "@/components/focus/focus-room";
import { WeekRecap } from "@/components/share/week-recap";
import { Suspense, type ReactNode } from "react";
import { GuideCeremony } from "@/components/rewards/guide-ceremony";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { AppRuntime } from "@/components/app-runtime";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/app-shell/sidebar";
import { TopBar } from "@/components/app-shell/topbar";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { PageTransition } from "@/components/motion/page-transition";
import { TourProvider } from "@/components/onboarding/tour-context";
import { SpotlightTour } from "@/components/onboarding/spotlight-tour";
import { MissingWorkTip } from "@/components/onboarding/missing-work-tip";
import { AgentLauncher } from "@/components/agent/agent-drawer";
import { XpWatcher } from "@/components/rewards/xp-watcher";
import { RewardsTour } from "@/components/rewards/tour";
import { AnnouncementPopup } from "@/components/announcement-popup";
import { Broadcasts } from "@/components/broadcasts";
import { AdminMessageSheet } from "@/components/admin-message-sheet";
import { ActivityPing } from "@/components/activity-ping";
import { ReferralClaim } from "@/components/referral-claim";
import { FxLayer } from "@/components/rewards/fx-layer";
import { AssignmentDeepLink } from "@/components/assignment/assignment-deep-link";
import { IcsWarmup } from "@/components/calendar/ics-warmup";
import { SubmissionsWarmup } from "@/components/assignment/submissions-warmup";
import { TestSiteBadge } from "@/components/test-site-badge";
import { AppearanceSync } from "@/components/appearance-sync";
import { LookSync } from "@/components/look-sync";
import { SharedWorkspaceBar, WorkspaceThemeSync } from "@/components/workspace/workspace-sync";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { isCurrentUserAdmin } from "@/lib/admin";
import { getCurrentUser, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SwrProvider } from "@/components/swr-provider";
import { DocketViewer } from "@/components/docket-viewer";
import { TaskDeepLink } from "@/components/task/task-detail";
import { PrivatePreview } from "@/components/private-preview";
import { PRIVATE_PREVIEW, canSeePreview } from "@/lib/preview";
import { isAdminEmail } from "@/lib/admin";
import { headers } from "next/headers";
import { needsSetup } from "@/lib/setup-state";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // The edge proxy only checks that the session JWT is valid — it can't
  // reach the database — so a deactivated account's still-valid token gets
  // this far. getCurrentUser() treats deactivated as signed-out, which is
  // exactly the signal to bounce them out. (Cookies can't be cleared from
  // a layout render — only from a Server Action or Route Handler — so the
  // stale cookie just sits there; every request re-derives null from it
  // until a fresh login or reactivation replaces it.)
  const user = await getCurrentUser();
  if (!user) {
    const session = await getSession();
    const row = session ? await prisma.user.findUnique({ where: { id: session.userId }, select: { isActive: true } }) : null;
    redirect(`/api/auth/logout?reason=${row && !row.isActive ? "deactivated" : "expired"}`);
  }

  // Only on the test site: the live site (docketplanner.me) is never locked,
  // even if this build gets promoted to production.
  if (PRIVATE_PREVIEW && !isAdminEmail(user.email) && !canSeePreview(user.email)) {
    const host = (await headers()).get("host") ?? "";
    if (host === "test.docketplanner.me" || (host.endsWith(".vercel.app") && !host.startsWith("docket-self"))) return <PrivatePreview />;
  }

  // A new account that left onboarding part way comes back to it, instead of
  // landing on an empty planner. (Continuing without Canvas counts as done.)
  if (needsSetup(user, !!(await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { id: true } })))) redirect("/onboarding");

  const settings = await getSiteSettings();
  if (settings.maintenanceMode && !(await isCurrentUserAdmin())) {
    return <MaintenanceScreen message={settings.maintenanceMessage} />;
  }

  return (
    <SwrProvider>
    <TourProvider>
      <div className="app-frame app-veil flex h-dvh w-full overflow-hidden">
      <ActivityPing />
      <ReferralClaim />
      <FxLayer />
      <SnowLayer />
      <ChristmasMode />
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          {/* Above the scrolling page, so it never scrolls away. */}
          <CanvasTokenBar />
          <main className="flex-1 overflow-x-hidden overflow-y-auto pb-[calc(var(--tabbar-clear)+5rem)] lg:pb-0">
            <SharedWorkspaceBar />
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
        <MobileNav />
      </div>
      <SpotlightTour />
      <MissingWorkTip />
      <AgentLauncher />
      <FocusRoom />
      <WeekRecap />
      <XpWatcher />
      <GuideCeremony />
      <RewardsTour />
      <HolidayWelcome />
      <AnnouncementPopup />
      <Broadcasts />
      <Suspense>
        <AdminMessageSheet />
      </Suspense>
      <AssignmentDeepLink />
      <DocketViewer />
      <TaskDeepLink />
      <IcsWarmup />
      <SubmissionsWarmup />
      <TestSiteBadge />
      <AppearanceSync />
      <LookSync />
      <WorkspaceThemeSync />
      <AppRuntime />
      <PullToRefresh />
    </TourProvider>
    </SwrProvider>
  );
}
