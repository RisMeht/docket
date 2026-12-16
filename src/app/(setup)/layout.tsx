import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminEmail, isCurrentUserAdmin } from "@/lib/admin";
import { getSiteSettings } from "@/lib/site-settings";
import { PRIVATE_PREVIEW, canSeePreview } from "@/lib/preview";
import { PrivatePreview } from "@/components/private-preview";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { SwrProvider } from "@/components/swr-provider";
import { AppearanceSync } from "@/components/appearance-sync";
import { LookSync } from "@/components/look-sync";
import { TestSiteBadge } from "@/components/test-site-badge";
import { SetupTermsProvider } from "@/components/onboarding/v2/setup-terms";
import { needsTermsAcceptance } from "@/lib/legal";

export const dynamic = "force-dynamic";

/** Setup shares the root layout and account protections, with a focused
 * scroll area instead of mounting the whole planner before Canvas is ready. */
export default async function SetupLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    const session = await getSession();
    const row = session ? await prisma.user.findUnique({ where: { id: session.userId }, select: { isActive: true } }) : null;
    redirect(`/api/auth/logout?reason=${row && !row.isActive ? "deactivated" : "expired"}`);
  }
  if (PRIVATE_PREVIEW && !isAdminEmail(user.email) && !canSeePreview(user.email)) {
    const host = (await headers()).get("host") ?? "";
    if (host === "test.docketplanner.me" || (host.endsWith(".vercel.app") && !host.startsWith("docket-self"))) return <PrivatePreview />;
  }
  const settings = await getSiteSettings();
  if (settings.maintenanceMode && !(await isCurrentUserAdmin())) return <MaintenanceScreen message={settings.maintenanceMessage} />;
  const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (connection) redirect("/today");

  return (
    <SwrProvider>
      {/* The page draws its own logo, progress and split screen. Terms are
          accepted on its Welcome step (no window over setup). */}
      <div className="setup-frame ob-theme flex h-dvh min-h-0 w-full flex-col overflow-hidden pt-[env(safe-area-inset-top)]">
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <SetupTermsProvider needsTerms={needsTermsAcceptance(user.workspaceEmoji)}>{children}</SetupTermsProvider>
        </main>
      </div>
      <AppearanceSync />
      {/* A shared browser: the last person's look doesn't carry into setup. */}
      <LookSync />
      <TestSiteBadge />
    </SwrProvider>
  );
}
