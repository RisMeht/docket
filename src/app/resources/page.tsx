import Link from "next/link";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { GUIDES, MarketingFooter, MarketingHeader } from "@/components/marketing/guide-page";
import { ARTICLES } from "@/lib/resources";
import { pageMeta, SITE } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Guides for students on Canvas",
  description: "Free, practical guides for students whose schools use Canvas: seeing every assignment, never missing work, planning your week and working out the grade you need.",
  path: "/resources",
});

export default function ResourcesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Guides for students on Canvas",
    url: `${SITE}/resources`,
    hasPart: ARTICLES.map((a) => ({ "@type": "Article", headline: a.title, url: `${SITE}/resources/${a.slug}` })),
  };
  return (
    <div className="min-h-dvh bg-[#fbfbfd] text-[#1d1d1f]">
      <MarketingAnalytics view="landing_page_view" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MarketingHeader />
      <main className="mx-auto max-w-5xl px-5 pb-24">
        <p className="text-[14px] font-semibold text-[#0066cc]">Guides</p>
        <h1 className="mt-2 max-w-3xl text-[40px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[52px]">Get on top of school, one guide at a time.</h1>
        <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-[#1d1d1f]/70">Short, practical guides for students whose classes run on Canvas. They work whether or not you use Docket.</p>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2">
          {ARTICLES.map((a) => (
            <li key={a.slug}>
              <Link href={`/resources/${a.slug}`} className="flex h-full flex-col rounded-[20px] bg-white p-6 shadow-[0_6px_28px_-18px_rgba(0,0,0,0.35)] transition-shadow duration-200 hover:shadow-[0_14px_40px_-18px_rgba(0,0,0,0.4)]">
                <span className="text-[13px] font-semibold text-[#0066cc]">{a.eyebrow} · {a.minutes} min read</span>
                <span className="mt-2 text-[20px] font-semibold leading-snug tracking-[-0.015em]">{a.title}</span>
                <span className="mt-2 text-[15px] leading-relaxed text-[#1d1d1f]/65">{a.description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="mt-16 text-[22px] font-semibold tracking-[-0.02em]">What Docket does</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {GUIDES.map((g) => (
            <li key={g.href}><Link href={g.href} className="inline-block rounded-full bg-white px-4 py-2 text-[14px] font-medium shadow-[0_4px_16px_-12px_rgba(0,0,0,0.35)] hover:text-[#0066cc]">{g.label}</Link></li>
          ))}
        </ul>
      </main>
      <MarketingFooter path="/resources" />
    </div>
  );
}
