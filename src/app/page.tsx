import type { Metadata } from "next";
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

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FAQ = [
  {
    q: "Is Docket free?",
    a: "Yes. Docket is completely free for students, with no credit card and no trial.",
  },
  {
    q: "Does Docket work with my school's Canvas?",
    a: "If your school uses Canvas LMS, Docket works with it. You connect using your school's Canvas address and a personal access token you create in Canvas in about 20 seconds.",
  },
  {
    q: "Is it safe to connect my Canvas account?",
    a: "Your Canvas token is encrypted at rest and never sent back to the browser. Docket only reads your courses and assignments, and you can disconnect at any time from Settings.",
  },
  {
    q: "Can I submit assignments from Docket?",
    a: "Yes. You can upload files, text, or links and submit them straight to Canvas from any assignment in Docket.",
  },
  {
    q: "Is Docket made by Instructure?",
    a: "No. Docket is an independent student tool and is not affiliated with or endorsed by Instructure, the company behind Canvas.",
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Docket",
      url: "https://docketplanner.me",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, iOS, Android, macOS, Windows",
      description:
        "A free planner for Canvas LMS that syncs every assignment, due date and grade into one calm to-do list.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default async function LandingPage() {
  const settings = await getSiteSettings();
  if (settings.maintenanceMode && !(await isCurrentUserAdmin())) {
    return <MaintenanceScreen message={settings.maintenanceMessage} />;
  }

  return (
    <div className="landing-root relative isolate flex min-h-dvh flex-col bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NeutralThemeScope />
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 px-5 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <DocketWordmark size={24} />
          <nav className="hidden items-center gap-7 text-[14px] font-medium text-foreground-muted md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
            <a href="#faq" className="transition-colors hover:text-foreground">FAQ</a>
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
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pb-28 sm:px-6">
          <div className="mb-10 text-center">
            <p className="text-[13px] font-semibold text-accent">FAQ</p>
            <h2 className="mt-2 text-balance text-[32px] font-bold leading-tight tracking-[-0.03em] text-foreground md:text-[44px]">
              Questions, answered.
            </h2>
          </div>
          <div className="flex flex-col gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="glass group rounded-[var(--radius-lg)] px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-foreground">
                  {f.q}
                  <span className="text-[20px] leading-none text-foreground-subtle transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[15px] leading-relaxed text-foreground-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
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
