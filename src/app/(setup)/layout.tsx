import Link from "next/link";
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
import { DocketWordmark } from "@/components/logo";
import { SwrProvider } from "@/components/swr-provider";
import { AppearanceSync } from "@/components/appearance-sync";
import { TestSiteBadge } from "@/components/test-site-badge";
import { TermsGate } from "@/components/legal/terms-gate";
import { isReturning, needsTermsAcceptance } from "@/lib/legal";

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
      <div className="setup-frame ob-theme flex h-dvh min-h-0 w-full flex-col overflow-hidden">
        <header className="flex shrink-0 items-center justify-center px-5 pb-2 pt-[max(0.875rem,env(safe-area-inset-top))] sm:py-4">
          <Link href="/today" aria-label="Docket home" className="glass-lite rounded-full px-3.5 py-1.5"><DocketWordmark size={26} /></Link>
        </header>
        <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 sm:pt-2">
          {children}
        </main>
      </div>
      <AppearanceSync />
      <TestSiteBadge />
      {needsTermsAcceptance(user.workspaceEmoji) && <TermsGate returning={isReturning(user.createdAt)} />}
    </SwrProvider>
  );
}
