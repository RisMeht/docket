import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { CHROME_EXTENSION_URL } from "@/lib/seo";

/*
 * Plain pages for what students search for ("Canvas planner", "Canvas
 * assignments in Google Calendar", "Canvas themes"), so Docket shows up
 * when someone looks. Real screenshots, honest copy, one way in.
 */
export const GUIDES = [
  { href: "/canvas-planner", label: "Canvas planner" },
  { href: "/canvas-google-calendar", label: "Canvas + Google Calendar" },
  { href: "/canvas-grade-calculator", label: "Canvas grade calculator" },
  { href: "/canvas-reminders", label: "Canvas reminders" },
  { href: "/canvas-themes", label: "Canvas themes" },
  { href: "/canvas-to-do-list", label: "Canvas to-do list" },
  { href: "/canvas-calendar", label: "Canvas calendar" },
  { href: "/homework-planner", label: "Homework planner" },
  { href: "/mystudylife-alternative", label: "MyStudyLife alternative" },
  { href: "/canvas-student-app-alternative", label: "Canvas Student app alternative" },
  { href: "/canvas-alternative", label: "Canvas alternative" },
  { href: "/student-planner-for-canvas", label: "Student planner for Canvas" },
  { href: "/assignment-tracker", label: "Assignment tracker" },
  { href: "/canvas-due-dates", label: "Canvas due dates" },
];

/** The shared top bar for every public page outside the landing. */
export function MarketingHeader() {
  return (
    <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6">
      <Link href="/" className="text-[18px] font-semibold tracking-tight">Docket</Link>
      <nav aria-label="Main" className="flex items-center gap-5 text-[13px] font-medium text-[#1d1d1f]/60">
        <Link href="/resources" className="hover:text-[#1d1d1f] max-sm:hidden">Guides for students</Link>
        <Link href="/" className="hover:text-[#1d1d1f] max-sm:hidden">How it works</Link>
        <Link href="/signup" data-track="get_docket_clicked" data-track-placement="header" className="rounded-full bg-[#1d1d1f] px-4 py-2 text-white hover:bg-black">Get Docket free</Link>
      </nav>
    </header>
  );
}

/** Links to every other public page, so none is an orphan. */
export function MarketingFooter({ path }: { path?: string }) {
  return (
    <>
      <nav aria-label="Guides" className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 border-t border-black/5 px-5 pb-4 pt-8 text-[14px] text-[#1d1d1f]/70">
        {[...GUIDES, { href: "/resources", label: "Guides for students" }].filter((g) => g.href !== path).map((g) => (
          <Link key={g.href} href={g.href} className="hover:text-[#1d1d1f]">{g.label}</Link>
        ))}
      </nav>
      <footer className="mx-auto flex max-w-5xl flex-wrap gap-5 px-5 pb-10 text-[13px] text-[#1d1d1f]/50">
        <Link href="/privacy" className="hover:text-[#1d1d1f]">Privacy Policy</Link>
        <Link href="/terms" className="hover:text-[#1d1d1f]">Terms of Service</Link>
        <a href={CHROME_EXTENSION_URL} data-track="extension_install_clicked" data-track-placement="guide_footer" className="hover:text-[#1d1d1f]">Chrome extension</a>
        <Link href="/creators" className="hover:text-[#1d1d1f]">For creators</Link>
        <span>Docket isn&apos;t made by or affiliated with Instructure, the maker of Canvas.</span>
      </footer>
    </>
  );
}

export type Faq = { q: string; a: string };

export function GuidePage({ path, eyebrow, title, intro, image, imageAlt, faq = [], children }: { path: string; eyebrow: string; title: string; intro: string; image: string; imageAlt: string; faq?: Faq[]; children: ReactNode }) {
  // What Google reads: the app, where this page sits, and its questions.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", name: "Docket", url: "https://docketplanner.me", applicationCategory: "EducationalApplication", operatingSystem: "Web, iOS, Android, macOS, Windows", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Docket", item: "https://docketplanner.me" }, { "@type": "ListItem", position: 2, name: eyebrow, item: `https://docketplanner.me${path}` }] },
      ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    ],
  };
  return (
    <div className="min-h-dvh bg-[#fbfbfd] text-[#1d1d1f]">
      <MarketingAnalytics view="landing_page_view" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MarketingHeader />
      <main className="mx-auto max-w-5xl px-5 pb-24">
        <p className="text-[14px] font-semibold text-[#0066cc]">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-[40px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[52px]">{title}</h1>
        <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-[#1d1d1f]/70">{intro}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/signup" data-track="get_docket_clicked" data-track-placement="guide_hero" className="rounded-full bg-[#0071e3] px-6 py-3 text-[16px] font-semibold text-white hover:bg-[#0077ed]">Get Docket free</Link>
          <Link href="/" className="rounded-full px-6 py-3 text-[16px] font-semibold text-[#0066cc] hover:underline">See how it works</Link>
        </div>
        <div className="relative mt-12 aspect-[16/10] overflow-hidden rounded-[24px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]">
          <Image src={image} alt={imageAlt} fill sizes="(max-width: 1024px) 100vw, 1000px" className="object-cover" priority />
        </div>
        <div className="guide-body mx-auto mt-14 flex max-w-2xl flex-col gap-4 text-[17px] leading-[1.7] text-[#1d1d1f]/85 [&_h2]:mt-8 [&_h2]:text-[26px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-[-0.02em] [&_h2]:text-[#1d1d1f] [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_a]:text-[#0066cc] [&_a]:underline">
          {children}
        </div>
        {faq.length > 0 && (
          <div className="mx-auto mt-14 flex max-w-2xl flex-col gap-3">
            <h2 className="text-[26px] font-semibold tracking-[-0.02em]">Questions</h2>
            {faq.map((f) => (
              <details key={f.q} className="rounded-[16px] bg-white px-5 py-4 shadow-[0_4px_20px_-14px_rgba(0,0,0,0.3)]">
                <summary className="cursor-pointer text-[16px] font-semibold">{f.q}</summary>
                <p className="mt-2 text-[15px] leading-relaxed text-[#1d1d1f]/75">{f.a}</p>
              </details>
            ))}
          </div>
        )}
        <div className="mx-auto mt-16 max-w-2xl rounded-[24px] bg-white p-8 text-center shadow-[0_10px_40px_-20px_rgba(0,0,0,0.25)]">
          <p className="text-[24px] font-semibold tracking-tight">Free for every student on Canvas.</p>
          <p className="mt-2 text-[15px] text-[#1d1d1f]/65">Connect your school&apos;s Canvas in about a minute. No ads, and your data is never sold.</p>
          <Link href="/signup" data-track="get_docket_clicked" data-track-placement="guide_close" className="mt-5 inline-block rounded-full bg-[#0071e3] px-6 py-3 text-[16px] font-semibold text-white hover:bg-[#0077ed]">Get Docket free</Link>
        </div>
      </main>
      <MarketingFooter path={path} />
    </div>
  );
}
