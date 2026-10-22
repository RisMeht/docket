import type { Metadata } from "next";
import Link from "next/link";
import { DocketWordmark } from "@/components/logo";
import { NeutralThemeScope } from "@/components/theme-provider";
import { LandingHero } from "@/components/landing/hero";
import { LandingFeatures } from "@/components/landing/features";
import { LandingIntegrations, LandingSteps, LandingCta, LandingStatement, LandingThemes, LandingFaq } from "@/components/landing/sections";
import { LandingNav } from "@/components/landing/nav";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { isCurrentUserAdmin } from "@/lib/admin";
import { isEditions } from "@/lib/design";
import { EditionsLanding } from "@/components/editions/landing";

// Maintenance-mode and admin-bypass checks hit the database on every
// request — without this, Next tries to prerender this page statically at
// build time (when maintenanceMode's short-circuit never reaches the
// cookies() call that would otherwise signal dynamic rendering) and fails.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FAQ = [
  {
    q: "Is Docket free?",
    a: "Yes. There's nothing to pay for.",
  },
  {
    q: "Does Docket work with my school's Canvas?",
    a: "If your school uses Canvas, yes. You connect with your school's Canvas address and an access token you make in Canvas settings. Docket walks you through it.",
  },
  {
    q: "Is it safe to connect my Canvas account?",
    a: "Your Canvas token is encrypted on the server and never sent back to your browser. You can disconnect any time in Settings.",
  },
  {
    q: "Can I submit assignments from Docket?",
    a: "Yes. Open an assignment and upload files, paste text or add a link. It goes straight to Canvas.",
  },
  {
    q: "Is Docket made by Instructure?",
    a: "No. A student made it. It isn't affiliated with Instructure, the company behind Canvas.",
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
        "A free planner for Canvas LMS. It pulls in your assignments, due dates and grades so you can see what's due in one place.",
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

  if (isEditions)
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <NeutralThemeScope />
        <EditionsLanding faq={FAQ} />
      </>
    );

  return (
    <div className="landing-root relative isolate flex min-h-dvh flex-col bg-[#fbfbfd] text-[#1d1d1f]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NeutralThemeScope />
      <LandingNav />

      <main className="flex-1">
        <LandingHero />
        <LandingIntegrations />
        <LandingStatement />
        <LandingFeatures />
        <LandingThemes />
        <LandingSteps />
        <LandingFaq items={FAQ} />
        <LandingCta />
      </main>

      <footer className="px-5 py-12 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <DocketWordmark size={22} />
            <p className="mt-2 text-[13px] text-[#1d1d1f]/50">A planner for Canvas, made by a student.</p>
          </div>
          <div className="flex gap-6 text-[13px] font-medium text-[#1d1d1f]/55">
            <a href="#features" className="hover:text-[#1d1d1f]">Features</a>
            <a href="#faq" className="hover:text-[#1d1d1f]">FAQ</a>
            <Link href="/signup" className="hover:text-[#1d1d1f]">Sign up</Link>
            <Link href="/login" className="hover:text-[#1d1d1f]">Log in</Link>
            <Link href="/privacy" className="hover:text-[#1d1d1f]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#1d1d1f]">Terms</Link>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-[12px] text-[#1d1d1f]/35">
          Docket isn&apos;t affiliated with or endorsed by Instructure, Inc.
        </p>
      </footer>
    </div>
  );
}
