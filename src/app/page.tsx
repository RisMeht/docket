import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocketWordmark } from "@/components/logo";
import { NeutralThemeScope } from "@/components/theme-provider";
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
      <NeutralThemeScope />
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 px-5 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <DocketWordmark size={24} />
          <nav className="hidden items-center gap-7 text-[14px] font-medium text-foreground-muted md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
          </nav>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Get Docket free</Link>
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

      <footer className="border-t border-border px-5 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <DocketWordmark size={22} />
            <p className="mt-2 text-[13px] text-foreground-muted">The calm planner for Canvas.</p>
          </div>
          <div className="flex gap-6 text-[13px] font-medium text-foreground-muted">
            <Link href="/signup" className="hover:text-foreground">Sign up</Link>
            <Link href="/login" className="hover:text-foreground">Log in</Link>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-[12px] text-foreground-subtle">
          Docket is an independent student productivity tool and is not affiliated with or endorsed by Instructure, Inc.
        </p>
      </footer>
    </div>
  );
}
