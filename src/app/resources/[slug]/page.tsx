import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Reveal } from "@/components/public/motion";
import { GlassSections, PublicCta, PublicHero, PublicShell } from "@/components/public/public-page";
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
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHero compact actions={false} title={a.title}
        crumb={<nav aria-label="Breadcrumb"><Link href="/resources">Guides</Link> <span aria-hidden>›</span> {a.eyebrow}</nav>}>
        <p className="pub-meta v2-in" style={{ "--r": 2 } as CSSProperties}>{a.minutes} min read · Updated {date(a.updated ?? a.published)}</p>
      </PublicHero>
      <article><GlassSections>{a.body}</GlassSections></article>
      <div className="v2-wrap pub-sections pt-0">
        <Reveal as="aside" className="pub-card glass">
          <p className="pub-h2 text-[20px]" style={{ "--r": 0 } as CSSProperties}>Related</p>
          <ul className="pub-prose mt-3 !gap-2 !pl-0 [&_li]:!list-none" style={{ "--r": 1 } as CSSProperties}>
            {a.related.map((r) => <li key={r.href}><Link href={r.href}>{r.label}</Link></li>)}
            {more.map((m) => <li key={m.slug}><Link href={`/resources/${m.slug}`}>{m.title}</Link></li>)}
          </ul>
        </Reveal>
      </div>
      <PublicCta title="Every Canvas class in one calm planner." text="Free for students, with no ads. Connect your school's Canvas in about a minute." placement="article_close" track="resource_cta_clicked" />
    </PublicShell>
  );
}
