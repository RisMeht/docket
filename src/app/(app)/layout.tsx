import { ChristmasMode } from "@/components/christmas-mode";
import { CanvasTokenBar } from "@/components/canvas-token-bar";
import { ConnectCanvasBanner } from "@/components/connect-canvas-banner";
import { CanvasConnectHost } from "@/components/canvas/canvas-connect-dialog";
import { FocusRoom } from "@/components/focus/focus-room";
import type { ReactNode } from "react";
import { AppRuntime } from "@/components/app-runtime";
import { PushNudge } from "@/components/push/push-nudge";
import { IdleExtras } from "@/components/app-shell/idle-extras";
import { DeferredOverlays } from "@/components/app-shell/deferred-overlays";
import { RootFlag } from "@/components/app-shell/root-flag";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/app-shell/sidebar";
import { TopBar } from "@/components/app-shell/topbar";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { EdgeSwipeBack } from "@/components/app-shell/edge-swipe-back";
import { PageTransition } from "@/components/motion/page-transition";
import { TourProvider } from "@/components/onboarding/tour-context";
import { LazyAgentLauncher } from "@/components/agent/lazy-agent-launcher";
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
import { preloadShell } from "@/lib/app-preload";
import { readBoot } from "@/lib/boot-server";
import { BootProvider } from "@/components/boot-provider";
import { SwrFallback } from "@/components/swr-fallback";
import { DocketViewer } from "@/components/docket-viewer";
import { ImageViewer } from "@/components/image-viewer";
import { DeepLinks } from "@/components/deep-links";
import { PrivatePreview } from "@/components/private-preview";
import { PRIVATE_PREVIEW, canSeePreview } from "@/lib/preview";
import { isAdminEmail } from "@/lib/admin";
import { headers } from "next/headers";
import { needsSetup } from "@/lib/setup-state";
import { TermsGate } from "@/components/legal/terms-gate";
import { isReturning, needsTermsAcceptance } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // The edge proxy only checks that the session JWT is valid — it can't
  // reach the database — so a deactivated account's still-valid token gets
  // this far. getCurrentUser() treats deactivated as signed-out, which is
  // exactly the signal to bounce them out. (Cookies can't be cleared from
  // a layout render — only from a Server Action or Route Handler — so the
  // stale cookie just sits there; every request re-derives null from it
  // until a fresh login or reactivation replaces it.)
  // The first paint's data (lib/app-preload.ts) is read alongside the
  // checks below, not after them.
  const early = Promise.all([preloadShell(), readBoot()]);
  early.catch(() => {});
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

  // The shell's first data, read here so the first paint is the finished
  // page (lib/app-preload.ts).
  // And the browser-side choices it depends on (lib/boot.ts).
  const [fallback, boot] = await early;

  return (
    <BootProvider boot={boot}>
    <SwrProvider>
    <SwrFallback fallback={fallback}>
    <TourProvider>
      {/* Hold the first paint until the whole shell (page included) has
          been parsed: a big page otherwise paints half-parsed, then its
          lower half pops in a beat later (Chrome; other browsers ignore it). */}
      <link rel="expect" href="#app-shell-end" blocking="render" />
      <div className="app-frame app-veil flex h-dvh w-full overflow-hidden">
      <RootFlag name="app" />
      <ChristmasMode />
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          {/* Above the scrolling page, so it never scrolls away. */}
          <CanvasTokenBar />
          <ConnectCanvasBanner />
          <CanvasConnectHost />
          <main className="app-main flex-1 overflow-x-hidden overflow-y-auto pb-[calc(var(--tabbar-clear)+5rem)] lg:pb-0">
            <SharedWorkspaceBar />
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
        <MobileNav />
        <EdgeSwipeBack />
      </div>
      <div id="app-shell-end" hidden />
      <LazyAgentLauncher />
      {/* Until the current Terms are accepted, their window is the only
          pop-up: launch tours and announcements wait behind it. */}
      {needsTermsAcceptance(user.workspaceEmoji) ? <TermsGate returning={isReturning(user.createdAt)} /> : <DeferredOverlays />}
      <FocusRoom />
      <DocketViewer />
      <ImageViewer />
      <DeepLinks />
      <TestSiteBadge />
      <AppearanceSync />
      <LookSync />
      <WorkspaceThemeSync />
      <AppRuntime />
      <PushNudge />
      <IdleExtras />
    </TourProvider>
    </SwrFallback>
    </SwrProvider>
    </BootProvider>
  );
}
