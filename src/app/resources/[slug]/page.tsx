import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/guide-page";
import { ARTICLES, articleBySlug } from "@/lib/resources";
import { pageMeta, SITE } from "@/lib/seo";

export const dynamicParams = false;
export const generateStaticParams = () => ARTICLES.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: PageProps<"/resources/[slug]">) {
  const a = articleBySlug((await params).slug);
  if (!a) return {};
  return pageMeta({ title: a.title, description: a.description, path: `/resources/${a.slug}`, type: "article", published: a.published, modified: a.updated });
}

const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default async function ArticlePage({ params }: PageProps<"/resources/[slug]">) {
  const a = articleBySlug((await params).slug);
  if (!a) notFound();
  const url = `${SITE}/resources/${a.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", headline: a.title, description: a.description, url, mainEntityOfPage: url, datePublished: a.published, dateModified: a.updated ?? a.published, author: { "@type": "Organization", name: "Docket", url: SITE }, publisher: { "@type": "Organization", name: "Docket", url: SITE } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Docket", item: SITE }, { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/resources` }, { "@type": "ListItem", position: 3, name: a.title, item: url }] },
    ],
  };
  const more = ARTICLES.filter((x) => x.slug !== a.slug).slice(0, 3);
  return (
    <div className="min-h-dvh bg-[#fbfbfd] text-[#1d1d1f]">
      <MarketingAnalytics view="landing_page_view" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MarketingHeader />
      <main className="mx-auto max-w-2xl px-5 pb-24">
        <nav aria-label="Breadcrumb" className="text-[14px] text-[#1d1d1f]/55"><Link href="/resources" className="hover:text-[#1d1d1f]">Guides</Link> <span aria-hidden>›</span> {a.eyebrow}</nav>
        <h1 className="mt-3 text-[36px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[46px]">{a.title}</h1>
        <p className="mt-4 text-[14px] text-[#1d1d1f]/55">{a.minutes} min read · Updated {date(a.updated ?? a.published)}</p>
        <article className="mt-10 flex flex-col gap-4 text-[17px] leading-[1.7] text-[#1d1d1f]/85 [&_h2]:mt-8 [&_h2]:text-[26px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-[-0.02em] [&_h2]:text-[#1d1d1f] [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_a]:font-medium [&_a]:text-[#0066cc] [&_a]:underline">
          {a.body}
        </article>
        <aside className="mt-12 rounded-[20px] bg-white p-6 shadow-[0_6px_28px_-18px_rgba(0,0,0,0.35)]">
          <p className="text-[15px] font-semibold">Related</p>
          <ul className="mt-3 flex flex-col gap-2 text-[15px]">
            {a.related.map((r) => <li key={r.href}><Link href={r.href} className="text-[#0066cc] hover:underline">{r.label}</Link></li>)}
            {more.map((m) => <li key={m.slug}><Link href={`/resources/${m.slug}`} className="text-[#0066cc] hover:underline">{m.title}</Link></li>)}
          </ul>
        </aside>
        <div className="mt-10 rounded-[24px] bg-white p-8 text-center shadow-[0_10px_40px_-20px_rgba(0,0,0,0.25)]">
          <p className="text-[22px] font-semibold tracking-tight">Every Canvas class in one calm planner.</p>
          <p className="mt-2 text-[15px] text-[#1d1d1f]/65">Free for students, with no ads. Connect your school&apos;s Canvas in about a minute.</p>
          <Link href="/signup" data-track="resource_cta_clicked" data-track-placement="article_close" className="mt-5 inline-block rounded-full bg-[#0071e3] px-6 py-3 text-[16px] font-semibold text-white hover:bg-[#0077ed]">Get Docket free</Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
