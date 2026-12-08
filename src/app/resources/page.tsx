import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight } from "@/components/icons";
import { GUIDES } from "@/components/marketing/guide-page";
import { Reveal } from "@/components/public/motion";
import { PublicCta, PublicHero, PublicShell } from "@/components/public/public-page";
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
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHero eyebrow="Guides" title="Get on top of school, one guide at a time." accent="one guide" intro="Short, practical guides for students whose classes run on Canvas. They work whether or not you use Docket." actions={false} />
      <div className="v2-wrap">
        <Reveal as="ul" className="pub-grid is-3">
          {ARTICLES.map((a, i) => (
              <li key={a.slug} style={{ "--r": Math.min(i, 8) } as CSSProperties}>
                <Link href={`/resources/${a.slug}`} className="pub-tile glass">
                  <small>{a.eyebrow} · {a.minutes} min read</small>
                  <b>{a.title}</b>
                  <span>{a.description}</span>
                  <em className="pub-tile-go not-italic" style={{ fontFamily: "inherit" }}>Read the guide <ArrowRight className="size-3.5" /></em>
                </Link>
              </li>
          ))}
        </Reveal>
        <h2 className="pub-h2 mt-6">What Docket does</h2>
        <ul className="pub-chips mt-4 pb-6">
          {GUIDES.map((g) => (
            <li key={g.href}><Link href={g.href} className="glass-lite">{g.label}</Link></li>
          ))}
        </ul>
      </div>
      <PublicCta title="Every Canvas class in one calm planner." text="Free for students, with no ads. Connect your school's Canvas in about a minute." placement="resources_close" track="resource_cta_clicked" />
    </PublicShell>
  );
}
