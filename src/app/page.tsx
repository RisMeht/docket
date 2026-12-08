import type { Metadata } from "next";
import Link from "next/link";
import { DocketWordmark } from "@/components/logo";
import { NeutralThemeScope } from "@/components/theme-provider";
import { LandingMotionProvider, LandingMotionControl } from "@/components/landing/landing-motion";
import { V2Canvas, V2Close, V2Features, V2Hero, V2Nav, V2Questions, V2Search, V2Steps } from "@/components/landing/v2/sections";
import { FilmPlayer } from "@/components/landing/film-player";
import "@/components/landing/v2/landing-v2.css";
import { MaintenanceScreen } from "@/components/maintenance-screen";
import { getSiteSettings } from "@/lib/site-settings";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { CHROME_EXTENSION_URL, SITE } from "@/lib/seo";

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

const FAQ = [
  {
    q: "Is Docket free?",
    a: "Yes. There's nothing to pay for.",
  },
  {
    q: "Does Docket work with my school's Canvas?",
    a: "Almost certainly. Sign up, confirm your school and paste the Calendar Feed link from your Canvas Calendar. For grades and turning in work, you can also connect with one click on Canvas, the Chrome extension or a Canvas token.",
  },
  {
    q: "Is it safe to connect my Canvas account?",
    a: "Yes. The Calendar Feed link only lets Docket read your due dates, and it's encrypted on the server. If you connect with a Canvas token, that's encrypted too and never sent back to your browser. You can disconnect any time in Settings.",
  },
  {
    q: "Can I submit assignments from Docket?",
    a: "Yes, for assignments that accept files, text or a web link. Docket sends your work to Canvas and confirms when it arrives. Some quizzes and external tools still need Canvas.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Docket works in any browser, and you can add it to your home screen so it opens like an app.",
  },
  {
    q: "Will my teachers see anything different?",
    a: "No. Docket reads your Canvas the way you do. Work you turn in through Docket arrives in Canvas exactly as if you'd used Canvas.",
  },
  {
    q: "What else can Docket do?",
    a: "Plan tonight helps you pick tonight's work and see when you'll finish, a Focus timer tracks your work blocks, and Today shows about how many hours of homework the week holds. Grades has what-if scores and an estimate of where each grade is heading. If you like, there are streaks, a weekly league with friends and an avatar you can dress up.",
  },
  {
    q: "Is there a Chrome extension?",
    a: "Yes. Docket for Canvas on the Chrome Web Store connects Docket using your Canvas sign-in, so there's no token to make. You don't need it to use Docket.",
  },
  {
    q: "What does Docket do with my data?",
    a: "It only uses it to run Docket for you. Docket has no ads, never sells your data and never shares it for marketing. You can disconnect Canvas or delete your account any time.",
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
        <footer className="v2-footer">
          <div className="v2-wrap">
            <div className="v2-footer-top">
              <div>
                <DocketWordmark size={24} />
                <p className="mt-3 max-w-[18rem] text-[14.5px] leading-relaxed text-[#485264]">A planner for Canvas, made by a student. Free.</p>
              </div>
              <nav aria-label="Footer">
                <a href="#features">Features</a>
                <a href="#how">How it works</a>
                <a href="#faq">FAQ</a>
                <Link href="/signup">Sign up</Link>
                <Link href="/login">Log in</Link>
                <Link href="/privacy">Privacy Policy</Link>
                <Link href="/terms">Terms of Service</Link>
                <Link href="/canvas-planner">Canvas planner</Link>
                <Link href="/canvas-google-calendar">Canvas + Google Calendar</Link>
                <Link href="/canvas-grade-calculator">Grade calculator</Link>
                <Link href="/canvas-reminders">Canvas reminders</Link>
                <Link href="/canvas-themes">Canvas themes</Link>
                <Link href="/canvas-to-do-list">Canvas to-do list</Link>
                <Link href="/canvas-calendar">Canvas calendar</Link>
                <Link href="/canvas-connect">Connect Canvas</Link>
                <Link href="/homework-planner">Homework planner</Link>
                <Link href="/mystudylife-alternative">MyStudyLife alternative</Link>
                <Link href="/canvas-student-app-alternative">Canvas Student app alternative</Link>
                <Link href="/canvas-alternative">Canvas alternative</Link>
                <Link href="/student-planner-for-canvas">Student planner for Canvas</Link>
                <Link href="/assignment-tracker">Assignment tracker</Link>
                <Link href="/canvas-due-dates">Canvas due dates</Link>
                <Link href="/resources">Guides for students</Link>
                <Link href="/creators">For creators</Link>
                <a href={CHROME_EXTENSION_URL} data-track="extension_install_clicked" data-track-placement="footer">Chrome extension</a>
              </nav>
            </div>
            <div className="v2-footer-fine">
              <span>Docket isn&apos;t affiliated with or endorsed by Instructure, Inc.</span>
              <span>Featured on <a href="https://startupfa.me">Startup Fame</a> · <a href="https://twelve.tools">Twelve Tools</a> · <a href="https://www.uneed.best">Uneed</a></span>
              <span>Sky photos by <a href="https://unsplash.com/photos/white-clouds-during-daytime-FIKD9t5_5zQ">Dominik Schröder</a> and <a href="https://unsplash.com/photos/white-clouds-and-blue-sky-during-daytime-EBXt5Y6o3bE">Rivan Riyadi</a> on Unsplash</span>
              <LandingMotionControl />
            </div>
            <span className="v2-wordmark" aria-hidden>docket</span>
          </div>
        </footer>
      </div>
    </LandingMotionProvider>
  );
}
