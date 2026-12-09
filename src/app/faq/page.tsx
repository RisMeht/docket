import Link from "next/link";
import { FaqAccordion } from "@/components/public/motion";
import { PublicCta, PublicHero, PublicShell } from "@/components/public/public-page";
import { LANDING_FAQ } from "@/lib/landing-faq";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Questions about Docket, the free Canvas planner",
  description: "Is Docket free, does it work with your school's Canvas, is it safe, and can you turn in work from it? Straight answers about Docket, the student planner for Canvas.",
  path: "/faq",
});

export default function FaqPage() {
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: LANDING_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHero eyebrow="FAQ" title="Questions, answered." accent="answered" intro={<>Everything students ask before they connect Canvas. Still curious? The <Link href="/resources" className="v2-link">student guides</Link> go deeper.</>} actions={false} />
      <section className="v2-wrap pub-faq pt-6" aria-label="Questions">
        <FaqAccordion items={LANDING_FAQ} first={0} level={2} />
      </section>
      <PublicCta placement="faq_close" />
    </PublicShell>
  );
}
