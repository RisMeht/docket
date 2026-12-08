import type { Metadata } from "next";
import { NeutralThemeScope } from "@/components/theme-provider";
import { LandingMotionProvider } from "@/components/landing/landing-motion";
import { V2Canvas, V2Close, V2Features, V2Hero, V2Nav, V2Questions, V2Search, V2Steps } from "@/components/landing/v2/sections";
import { FilmPlayer } from "@/components/landing/film-player";
import "@/components/landing/v2/landing-v2.css";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { CHROME_EXTENSION_URL, SITE } from "@/lib/seo";
import { LANDING_FAQ as FAQ } from "@/lib/landing-faq";
import { SiteFooter } from "@/components/public/public-page";
import { TestSiteBadge } from "@/components/test-site-badge";

// Built once and refreshed every 10 minutes (the site-settings cache),
// instead of rendering the whole landing page on every visit and crawler
// hit, which was a large share of Vercel's CPU budget. Maintenance mode
// shows here within 10 minutes (the admin switch expires the cache at once);
// admins skip it inside the app, not on this page.
export const revalidate = 600;

const TITLE = "Docket: free Canvas planner and homework tracker";
const DESCRIPTION = "Docket is a free student planner app for Canvas. See every assignment, due date and grade in one calm place, with reminders, a calendar and a homework tracker.";
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Docket, a free planner for Canvas" };

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE, siteName: "Docket", title: TITLE, description: DESCRIPTION, locale: "en_US", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};


const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE}/#org`,
      name: "Docket",
      url: SITE,
      logo: `${SITE}/pwa-icon-512`,
      sameAs: [CHROME_EXTENSION_URL, "https://www.instagram.com/docketplanner.me/", "https://www.tiktok.com/@docketplanner", "https://www.producthunt.com/products/docket-9"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Docket",
      url: SITE,
      publisher: { "@id": `${SITE}/#org` },
      inLanguage: "en-US",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE}/#app`,
      name: "Docket",
      alternateName: "Docket Planner",
      url: SITE,
      applicationCategory: "EducationalApplication",
      applicationSubCategory: "Student planner",
      operatingSystem: "Web, iOS, Android, macOS, Windows, ChromeOS",
      browserRequirements: "Works in any modern browser",
      description:
        "A free student planner and homework tracker for Canvas LMS. It pulls in your assignments, due dates and grades so you can see what's due, what's missing and what to do tonight in one place.",
      featureList: [
        "Syncs Canvas assignments, due dates, grades and announcements",
        "Today view with what's due and what's missing",
        "Calendar with Google Calendar sync",
        "Homework tracker with tasks, reminders and a focus timer",
        "Grade calculator with what-if scores",
        "Turn in Canvas assignments from Docket",
        "Flashcards and AI study help",
      ],
      screenshot: `${SITE}/landing/v2-today.webp`,
      image: `${SITE}/opengraph-image`,
      isAccessibleForFree: true,
      audience: { "@type": "EducationalAudience", educationalRole: "student" },
      publisher: { "@id": `${SITE}/#org` },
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
  if (settings.maintenanceMode) {
    return <MaintenanceScreen message={settings.maintenanceMessage} />;
  }

  return (
    <LandingMotionProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <NeutralThemeScope />
      <TestSiteBadge />
      <MarketingAnalytics view="landing_page_view" />
      <div className="lv2">
        <FilmPlayer />
        <V2Nav />
        <main>
          <V2Hero />
          <V2Canvas />
          <V2Steps />
          <V2Features />
          <V2Search />
          <V2Questions items={FAQ} />
          <V2Close />
        </main>
        <SiteFooter hashLinks />
      </div>
    </LandingMotionProvider>
  );
}
