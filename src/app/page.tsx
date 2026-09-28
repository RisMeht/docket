import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocketWordmark } from "@/components/logo";
import { LandingHero } from "@/components/landing/hero";
import { LandingFeatures } from "@/components/landing/features";
import { LandingIntegrations, LandingSteps, LandingCta } from "@/components/landing/sections";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { isCurrentUserAdmin } from "@/lib/admin";

// Maintenance-mode and admin-bypass checks hit the database on every
// request — without this, Next tries to prerender this page statically at
// build time (when maintenanceMode's short-circuit never reaches the
// cookies() call that would otherwise signal dynamic rendering) and fails.
export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const settings = await getSiteSettings();
  if (settings.maintenanceMode && !(await isCurrentUserAdmin())) {
    return <MaintenanceScreen message={settings.maintenanceMessage} />;
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-background">
      <header className="glass glass-edge-b sticky top-0 z-30 px-5 py-3.5 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <DocketWordmark size={26} />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <LandingHero />
        <LandingIntegrations />
        <LandingFeatures />
        <LandingSteps />
        <LandingCta />
      </main>

      <footer className="glass-edge-t px-6 py-8 text-center text-[12px] text-foreground-subtle">
        Docket is an independent student productivity tool and is not affiliated with or endorsed by Instructure, Inc.
      </footer>
    </div>
  );
}
