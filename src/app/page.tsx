import type { Metadata } from "next";
import { NeutralThemeScope } from "@/components/theme-provider";
import { LandingPage } from "@/components/landing/landing-page";
import { FAQ } from "@/components/landing/faq";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { isCurrentUserAdmin } from "@/lib/admin";

// Maintenance-mode and admin-bypass checks hit the database on every
// request — without this, Next tries to prerender this page statically at
// build time (when maintenanceMode's short-circuit never reaches the
// cookies() call that would otherwise signal dynamic rendering) and fails.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };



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

export default async function Home() {
  const settings = await getSiteSettings();
  if (settings.maintenanceMode && !(await isCurrentUserAdmin())) {
    return <MaintenanceScreen message={settings.maintenanceMessage} />;
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NeutralThemeScope />
      <LandingPage />
    </>
  );
}
